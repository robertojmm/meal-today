import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { BackButton } from '../components/back-button';
import { GithubMark, REPOSITORY_URL } from '../components/github-mark';
import { Logo } from '../components/logo';
import { PageLayout } from '../components/page-layout';

/** Who answers for the data, and how to reach them: the GDPR and the LSSI ask for it. */
export const OWNER = { name: 'Roberto Muñoz de León', email: 'robertojmunozdeleon@gmail.com' };

const PRIVACY = [
  'device',
  'account',
  'meals',
  'family',
  'cookies',
  'bots',
  'processors',
  'basis',
  'retention',
] as const;
const LINK = 'text-pen underline underline-offset-4';

export default function AboutPage() {
  const { t } = useTranslation();

  return (
    <PageLayout>
      <title>{`${t('about.title')} · Meal today`}</title>
      <header className="flex h-11 items-center">
        <BackButton fallback="/settings" />
      </header>
      <div className="mt-3 flex flex-col gap-[18px]">
        <div className="flex flex-col gap-2">
          <h1 className="text-[40px] leading-none">
            <span className="sr-only">{t('about.title')}</span>
            <span aria-hidden="true">
              <Logo />
            </span>
          </h1>
          <p className="text-[17px] text-muted leading-relaxed">{t('about.summary')}</p>
        </div>

        <Panel title={t('about.ownerTitle')}>
          <p className="text-[15px] leading-relaxed">{t('about.owner', { name: OWNER.name })}</p>
          <a
            href={`mailto:${OWNER.email}`}
            className={`inline-flex min-h-11 items-center self-start text-sm ${LINK}`}
          >
            {OWNER.email}
          </a>
        </Panel>

        <Panel title={t('about.privacyTitle')}>
          <ul className="flex list-disc flex-col gap-2.5 pl-5 text-[15px] leading-snug marker:text-muted">
            {PRIVACY.map(text => (
              <li key={text}>{t(`about.privacy.${text}`)}</li>
            ))}
          </ul>
        </Panel>

        <Panel title={t('about.rightsTitle')}>
          <p className="text-[15px] leading-relaxed">
            <Trans
              i18nKey="about.rights"
              components={{ account: <Link to="/account" className={LINK} /> }}
            />
          </p>
          <p className="text-[15px] leading-relaxed">
            <Trans
              i18nKey="about.complaint"
              components={{
                aepd: <ExternalLink href="https://www.aepd.es" />,
              }}
            />
          </p>
        </Panel>

        <Panel title={t('about.openSourceTitle')}>
          <p className="text-[15px] leading-relaxed">{t('about.openSource')}</p>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-11 items-center gap-2 self-start text-sm ${LINK}`}
          >
            <GithubMark className="size-4" />
            github.com/robertojmm/meal-today
          </a>
        </Panel>

        <Panel title={t('about.avatarsTitle')}>
          <p className="text-[15px] leading-relaxed">{t('about.avatars')}</p>
          <a
            href="https://www.dicebear.com"
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-11 items-center self-start text-sm ${LINK}`}
          >
            dicebear.com
          </a>
        </Panel>

        <p className="text-[13px] text-muted tabular-nums">
          {t('about.version', { version: __APP_VERSION__ })} · {t('about.updated')}
        </p>
      </div>
    </PageLayout>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4">
      <h2 className="font-display font-medium text-[22px]">{title}</h2>
      {children}
    </section>
  );
}

/** For Trans, which puts the words inside. */
function ExternalLink({ href, children }: { href: string; children?: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {children}
    </a>
  );
}
