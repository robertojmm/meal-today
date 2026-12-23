import { invariant, Uuid, ValueObject } from '@meal-today/domain-driven-design-domain';

const TIME_LENGTH = 15;
const COUNTER_LENGTH = 5;
const FORMAT = /^(\d{15})-(\d{5})-(.+)$/;

export const MAX_COUNTER = 10 ** COUNTER_LENGTH - 1;

/** The device id of the changes the server makes itself, such as merging dishes with the same name. */
export const SERVER_DEVICE_ID = Uuid.fromString('00000000-0000-4000-8000-000000000000');

interface HlcProps {
  time: number;
  counter: number;
  deviceId: Uuid;
}

/**
 * A hybrid logical clock: physical time in milliseconds, a counter for changes within the same
 * millisecond, and the device that made the change, to break ties. Written with fixed widths, so
 * comparing two of them as text orders them.
 */
export class Hlc extends ValueObject<HlcProps> {
  constructor(props: HlcProps) {
    super(props);

    const { time, counter } = props;

    invariant(
      `Invalid time of an HLC: ${time}`,
      Number.isInteger(time) && time >= 0 && time < 10 ** TIME_LENGTH,
    );
    invariant(
      `Invalid counter of an HLC: ${counter}`,
      Number.isInteger(counter) && counter >= 0 && counter <= MAX_COUNTER,
    );
  }

  static fromString(text: string): Hlc {
    const [, time, counter, deviceId] = FORMAT.exec(text) ?? [];

    invariant(`Invalid HLC: '${text}'`, time && counter && deviceId);

    return new Hlc({
      time: Number(time),
      counter: Number(counter),
      deviceId: Uuid.fromString(deviceId),
    });
  }

  get time(): number {
    return this.props.time;
  }

  get counter(): number {
    return this.props.counter;
  }

  isAfter(other: Hlc): boolean {
    return this.toPrimitives() > other.toPrimitives();
  }

  isAheadOf(now: number, toleranceInMs: number): boolean {
    return this.time > now + toleranceInMs;
  }

  toPrimitives(): string {
    const { time, counter, deviceId } = this.props;

    return [
      String(time).padStart(TIME_LENGTH, '0'),
      String(counter).padStart(COUNTER_LENGTH, '0'),
      deviceId.toPrimitives(),
    ].join('-');
  }
}

/**
 * Stamps the changes of one device. Each stamp is later than the previous one and than any stamp
 * received from elsewhere, even if the clock of the device goes back.
 */
export class HybridClock {
  private time: number;
  private counter: number;

  constructor(
    private readonly deviceId: Uuid,
    private readonly now: () => number,
    latest?: Hlc,
  ) {
    this.time = latest?.time ?? 0;
    this.counter = latest?.counter ?? 0;
  }

  tick(): Hlc {
    const physical = Math.floor(this.now());

    if (physical > this.time) {
      this.time = physical;
      this.counter = 0;
    } else if (this.counter < MAX_COUNTER) {
      this.counter += 1;
    } else {
      this.time += 1;
      this.counter = 0;
    }

    return new Hlc({ time: this.time, counter: this.counter, deviceId: this.deviceId });
  }

  /** Learns of a stamp made elsewhere, so that the next one comes after it. */
  receive(remote: Hlc): void {
    if (remote.time > this.time || (remote.time === this.time && remote.counter > this.counter)) {
      this.time = remote.time;
      this.counter = remote.counter;
    }
  }
}
