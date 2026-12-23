import { useSyncExternalStore } from 'react';

// The sound of the lid coming off: a puff as it lifts, and the little bell of «served». Made here
// with Web Audio, so there is no file to download, and nobody else's to license.

const KEY = 'sound';
export const SOUND_CHOICES = ['on', 'off'] as const;
export type SoundChoice = (typeof SOUND_CHOICES)[number];

const listeners = new Set<() => void>();
let context: AudioContext | undefined;

function readChoice(): SoundChoice {
  try {
    return localStorage.getItem(KEY) === 'off' ? 'off' : 'on';
  } catch {
    return 'on';
  }
}

export function chooseSound(choice: SoundChoice): void {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // Without storage, the choice lasts until the app closes.
  }
  for (const listener of listeners) listener();
}

export function useSoundChoice(): SoundChoice {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    readChoice,
    () => 'on',
  );
}

/** Plays the lid lifting, unless the sound is off. Only from a tap: browsers allow no less. */
export function playLidSound(): void {
  if (readChoice() === 'off' || typeof AudioContext === 'undefined') {
    return;
  }
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') {
      void context.resume();
    }
    const output = context.createGain();
    output.gain.value = 0.6;
    output.connect(context.destination);

    const now = context.currentTime + 0.02;
    puff(context, output, now);
    bell(context, output, now + 0.2);
  } catch {
    // No sound is no loss.
  }
}

/** Noise through a band that rises, as air pushed by the lid. */
function puff(audio: AudioContext, output: AudioNode, at: number): void {
  const length = Math.ceil(audio.sampleRate * 0.45);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index++) {
    samples[index] = Math.random() * 2 - 1;
  }

  const source = audio.createBufferSource();
  const band = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  band.type = 'bandpass';
  band.Q.value = 1.1;
  band.frequency.setValueAtTime(300, at);
  band.frequency.exponentialRampToValueAtTime(2400, at + 0.38);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.7, at + 0.16);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.44);
  source.connect(band).connect(gain).connect(output);
  source.start(at);
}

/** A service bell: a few partials of G6, each fading at its own pace. */
function bell(audio: AudioContext, output: AudioNode, at: number): void {
  const partials: [ratio: number, peak: number, decay: number][] = [
    [1, 0.5, 1.6],
    [2, 0.12, 0.9],
    [2.76, 0.22, 0.7],
    [5.4, 0.08, 0.35],
  ];

  for (const [ratio, peak, decay] of partials) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 1568 * ratio;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + decay + 0.05);
  }
}
