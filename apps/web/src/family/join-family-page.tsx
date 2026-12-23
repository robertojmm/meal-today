import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { ApiError } from '../api/client';
import { useSession } from '../auth/auth-client';
import { withNextPath } from '../auth/next-path';
import { BackButton } from '../components/back-button';
import { MAIN_BUTTON, OTHER_BUTTON } from '../components/button-styles';
import { PageLayout } from '../components/page-layout';
import { Note } from '../meals/components/note';
import { useIsOnline } from '../pwa/use-is-online';
import { useFamilyLink, useJoinFamily } from './api';
import { namesOf, People } from './components/people';

const ALERT =
  'rounded-[14px] border border-negative/35 bg-negative/8 px-4 py-3 text-sm leading-snug';

/** Where a shared link leads: who is in the family, and a button to join it. */
export default function JoinFamilyPage() {
  const { t, i18n } = useTranslation();
  const { token = '' } = useParams();
  const session = useSession();
  const isOnline = useIsOnline();
  const navigate = useNavigate();
  const user = session.data?.user;
  const link = useFamilyLink(token, Boolean(user));
  const join = useJoinFamily();

  if (!session.isPending && !user) {
    return <Navigate to={withNextPath('/sign-in', `/family/${token}`)} replace />;
  }

  const isGone = link.error instanceof ApiError && link.error.status < 500;

  return (
    <PageLayout>
      <title>{`${t('family.join.title')} · Meal today`}</title>
      <header className="flex h-11 items-center">
        <BackButton fallback="/" />
      </header>
      <h1 className="mt-3 font-display font-semibold text-[34px] leading-tight lg:text-[40px]">
        {t('family.join.title')}
      </h1>

      {isGone && <p className={`mt-5 ${ALERT}`}>{t('family.join.expired')}</p>}
      {link.isError && !isGone && <p className={`mt-5 ${ALERT}`}>{t('family.failed')}</p>}

      {link.data && (
        <div className="mt-8 flex flex-col gap-6">
          <Note paper="yellow" pin="green" tilt="rotate-[1deg]" className="flex flex-col gap-4">
            <p className="font-hand text-[24px] text-pen leading-tight">
              {t('family.join.who', { names: namesOf(link.data.members, i18n.language) })}
            </p>
            <People people={link.data.members} />
          </Note>

          {link.data.isYours ? (
            <>
              <p className="text-muted leading-relaxed">{t('family.join.yours')}</p>
              <Link to="/" className={MAIN_BUTTON}>
                {t('family.join.toHome')}
              </Link>
            </>
          ) : link.data.mustLeaveFirst ? (
            <>
              <p className="text-muted leading-relaxed">{t('family.join.leaveFirst')}</p>
              <Link to="/account" className={OTHER_BUTTON}>
                {t('family.join.toAccount')}
              </Link>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-2 text-muted leading-relaxed">
                <p>{t('family.join.what')}</p>
                <p>{t('family.join.bans')}</p>
              </div>
              {join.isError && (
                <p role="alert" className={ALERT}>
                  {t('family.failed')}
                </p>
              )}
              <button
                type="button"
                className={MAIN_BUTTON}
                disabled={!isOnline || join.isPending}
                aria-busy={join.isPending}
                onClick={() =>
                  join.mutate(token, { onSuccess: () => navigate('/', { replace: true }) })
                }
              >
                {t('family.join.button')}
              </button>
            </>
          )}
        </div>
      )}
    </PageLayout>
  );
}
