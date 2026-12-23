import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSession } from '../auth/auth-client';
import { Logo } from '../components/logo';
import { PageLayout } from '../components/page-layout';
import { LanguagePicker } from '../i18n/language-picker';
import { InstallRow } from '../pwa/install-row';

export function Home() {
  const { t } = useTranslation();
  const { data: session } = useSession();

  return (
    <PageLayout>
      <title>Meal today</title>
      <header className="flex h-11 items-center justify-between">
        <Logo className="text-[22px]" />
        <Link to={session ? '/account' : '/sign-in'} className="text-accent text-sm">
          {t(session ? 'account.title' : 'auth.signIn')}
        </Link>
      </header>
      <h1 className="mt-6 font-display font-medium text-[36px] leading-[1.08] tracking-[-0.02em] lg:text-[44px]">
        {t('home.question')}
      </h1>
      <p className="mt-3 text-muted">{t('home.soon')}</p>
      <div className="mt-auto flex flex-col gap-4 pt-10">
        <InstallRow className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3.5 text-left" />
        <LanguagePicker />
        <p className="text-center text-muted text-xs">{__APP_VERSION__}</p>
      </div>
    </PageLayout>
  );
}
