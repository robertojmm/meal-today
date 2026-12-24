import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSession } from '../auth/auth-client';
import { BackButton } from '../components/back-button';
import { Icon } from '../components/icon';
import { Logo } from '../components/logo';
import { LanguagePicker } from '../i18n/language-picker';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { InstallRow } from '../pwa/install-row';
import { SoundPicker } from '../sound/sound-picker';
import { ThemePicker } from '../theme/theme-picker';

const ROW = 'flex w-full items-center gap-3 rounded-2xl bg-raised/70 px-4 py-3.5 text-left';

export default function SettingsPage() {
  const { t } = useTranslation();
  const { data: session } = useSession();

  return (
    <FridgeLayout hasNavigation={false}>
      <title>{t('settings.title')}</title>
      <header className="flex items-center gap-2.5">
        <BackButton />
        <h1 className="font-bold text-2xl">{t('settings.title')}</h1>
      </header>
      <div className="flex flex-col gap-4 pt-6">
        <Link to={session ? '/account' : '/sign-in'} className={`${ROW} hover:bg-raised`}>
          <Icon name="key" />
          <span className="flex-1">{t(session ? 'account.title' : 'auth.signIn')}</span>
          <Icon name="chevron" className="size-[18px] text-muted" />
        </Link>
        <p className="px-1 text-muted text-sm leading-snug">{t('settings.onDevice')}</p>
        <InstallRow className={ROW} />
        <Link to="/about" className={`${ROW} hover:bg-raised`}>
          <Icon name="info" />
          <span className="flex-1">{t('settings.about')}</span>
          <Icon name="chevron" className="size-[18px] text-muted" />
        </Link>
        <div className="flex flex-wrap gap-3">
          <LanguagePicker />
          <ThemePicker />
          <SoundPicker />
        </div>
      </div>
      <footer className="mt-auto flex flex-col items-center gap-1 pt-10 text-muted text-xs">
        <Logo className="text-base" />
        <span>{__APP_VERSION__}</span>
      </footer>
    </FridgeLayout>
  );
}
