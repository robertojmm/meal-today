import { useTranslation } from 'react-i18next';

import { Segmented } from '../components/segmented';
import { chooseTheme, THEME_CHOICES, useThemeChoice } from './theme';

export function ThemePicker() {
  const { t } = useTranslation();

  return (
    <Segmented
      label={t('theme.label')}
      value={useThemeChoice()}
      options={THEME_CHOICES.map(choice => ({ value: choice, label: t(`theme.${choice}`) }))}
      onChange={chooseTheme}
    />
  );
}
