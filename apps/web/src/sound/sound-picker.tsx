import { useTranslation } from 'react-i18next';

import { Segmented } from '../components/segmented';
import { chooseSound, SOUND_CHOICES, useSoundChoice } from './lid-sound';

export function SoundPicker() {
  const { t } = useTranslation();

  return (
    <Segmented
      label={t('sound.label')}
      value={useSoundChoice()}
      options={SOUND_CHOICES.map(choice => ({ value: choice, label: t(`sound.${choice}`) }))}
      onChange={chooseSound}
    />
  );
}
