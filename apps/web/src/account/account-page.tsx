import { type FormEvent, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { queryClient } from '../api/query-client';
import { authClient, isAdmin, nameOf, useSession } from '../auth/auth-client';
import { PasswordField } from '../auth/components/password-field';
import { withNextPath } from '../auth/next-path';
import { BackButton } from '../components/back-button';
import { SMALL_MAIN_BUTTON, SMALL_OTHER_BUTTON } from '../components/button-styles';
import { Icon, type IconName } from '../components/icon';
import { PageLayout } from '../components/page-layout';
import { FamilySection } from '../family/components/family-section';
import { forgetMeals } from '../meals/meals';
import { pushBeforeLeaving, signOutOfMeals } from '../meals/sync';
import { AvatarPicker } from '../profile/components/avatar-picker';
import { useIsOnline } from '../pwa/use-is-online';
import { useCreateRecoveryCode, useRecoveryCodeStatus } from './api';
import { RecoveryCodePanel } from './components/recovery-code-panel';
import { downloadMyData } from './download-my-data';
import type { Person } from './my-data';

const DANGER_BUTTON =
  'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-negative px-5 font-semibold text-sm text-raised hover:brightness-110 disabled:cursor-default disabled:opacity-60';
const ALERT =
  'rounded-[14px] border border-negative/35 bg-negative/8 px-4 py-3 text-sm leading-snug';
const DONE =
  'rounded-[14px] border border-positive/35 bg-positive/8 px-4 py-3 text-sm leading-snug';

type AuthProblem =
  | 'wrongPassword'
  | 'invalidPassword'
  | 'adminCannotLeave'
  | 'tooManyAttempts'
  | 'unexpected';

function authProblemOf(error: { code?: string; status: number }): AuthProblem {
  if (error.code === 'INVALID_PASSWORD') {
    return 'wrongPassword';
  }
  if (error.code === 'PASSWORD_TOO_SHORT' || error.code === 'PASSWORD_TOO_LONG') {
    return 'invalidPassword';
  }
  if (error.code === 'ADMINS_CANNOT_BE_DELETED') {
    return 'adminCannotLeave';
  }

  return error.status === 429 ? 'tooManyAttempts' : 'unexpected';
}

export default function AccountPage() {
  const { t } = useTranslation();
  const session = useSession();
  const isOnline = useIsOnline();
  const [isLeaving, setIsLeaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const user = session.data?.user;

  if (!session.isPending && !user && isSigningOut) {
    return <Navigate to="/" replace />;
  }
  if (!session.isPending && !user) {
    return (
      <Navigate
        to={isLeaving ? '/sign-in' : withNextPath('/sign-in', '/account')}
        state={isLeaving ? { isAccountDeleted: true } : undefined}
        replace
      />
    );
  }

  return (
    <PageLayout>
      <title>{`${t('account.title')} · Meal today`}</title>
      <header className="flex h-11 items-center">
        <BackButton fallback="/" />
      </header>
      <h1 className="mt-3 font-display font-semibold text-[34px] leading-tight lg:text-[40px]">
        {t('account.title')}
      </h1>
      {!isOnline && <p className={`mt-4 ${ALERT}`}>{t('account.needsConnection')}</p>}
      {user && (
        <div className="mt-5 flex flex-col gap-4">
          <Section icon="user" title={t('profile.title')}>
            <AvatarPicker userId={user.id} name={nameOf(user)} isOnline={isOnline} />
          </Section>
          <Section icon="family" title={t('family.title')}>
            <FamilySection userId={user.id} isOnline={isOnline} />
          </Section>
          <SignOutSection onSigningOut={setIsSigningOut} />
          <PasswordSection isOnline={isOnline} />
          <RecoverySection userId={user.id} username={nameOf(user)} isOnline={isOnline} />
          <DataSection
            person={{ id: user.id, username: nameOf(user), createdAt: user.createdAt }}
            isOnline={isOnline}
          />
          <DeleteSection
            isAdmin={isAdmin(user)}
            isOnline={isOnline}
            onLeave={() => setIsLeaving(true)}
          />
        </div>
      )}
    </PageLayout>
  );
}

function Section({
  icon,
  title,
  isDanger = false,
  children,
}: {
  icon: IconName;
  title: string;
  isDanger?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`flex flex-col gap-3 rounded-[20px] border bg-surface p-4 ${isDanger ? 'border-negative/40' : 'border-line'}`}
    >
      <h2
        className={`flex items-center gap-2.5 font-semibold text-[17px] ${isDanger ? 'text-negative' : ''}`}
      >
        <Icon name={icon} className="size-5" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Signing out empties the device for whoever uses it next. What is waiting is pushed first; if it
 * cannot be, say for want of a connection, it would be lost, so we ask.
 */
function SignOutSection({ onSigningOut }: { onSigningOut: (isSigningOut: boolean) => void }) {
  const { t } = useTranslation();
  const [waiting, setWaiting] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const signOut = async (evenIfLost: boolean) => {
    setIsBusy(true);
    setHasFailed(false);
    try {
      const left = evenIfLost ? 0 : await pushBeforeLeaving();

      if (left > 0) {
        setWaiting(left);

        return;
      }
      onSigningOut(true);
      if (!(await signOutOfMeals())) {
        onSigningOut(false);
        setHasFailed(true);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Section icon="close" title={t('account.signOutTitle')}>
      <p className="text-muted text-sm leading-relaxed">{t('account.signOutWhat')}</p>
      {waiting > 0 && <p className={ALERT}>{t('account.signOutWaiting', { count: waiting })}</p>}
      {hasFailed && (
        <p role="alert" className={ALERT}>
          {t('account.needsConnection')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={waiting > 0 ? DANGER_BUTTON : `self-start ${SMALL_OTHER_BUTTON}`}
          disabled={isBusy}
          aria-busy={isBusy}
          onClick={() => signOut(waiting > 0)}
        >
          {t(waiting > 0 ? 'account.signOutAnyway' : 'account.signOut')}
        </button>
        {waiting > 0 && (
          <button type="button" className={SMALL_OTHER_BUTTON} onClick={() => setWaiting(0)}>
            {t('common.cancel')}
          </button>
        )}
      </div>
    </Section>
  );
}

function PasswordSection({ isOnline }: { isOnline: boolean }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<AuthProblem>();
  const [isChanged, setIsChanged] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const change = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);

    setProblem(undefined);
    setIsChanged(false);
    setIsSubmitting(true);

    try {
      const { error } = await authClient.changePassword({
        currentPassword: String(fields.get('currentPassword')),
        newPassword: String(fields.get('newPassword')),
        revokeOtherSessions: true,
      });

      if (error) {
        setProblem(authProblemOf(error));
      } else {
        form.reset();
        setIsChanged(true);
      }
    } catch {
      setProblem('unexpected');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Section icon="key" title={t('account.passwordTitle')}>
      <form className="flex flex-col gap-4" onSubmit={change}>
        <PasswordField
          label={t('account.currentPassword')}
          name="currentPassword"
          autoComplete="current-password"
        />
        <PasswordField
          label={t('account.newPassword')}
          hint={t('account.newPasswordHint')}
          name="newPassword"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
        />
        <button
          type="submit"
          className={`self-start ${SMALL_MAIN_BUTTON}`}
          disabled={!isOnline || isSubmitting}
          aria-busy={isSubmitting}
        >
          {t('account.changePassword')}
        </button>
      </form>
      {problem && (
        <p role="alert" className={ALERT}>
          {t(`account.problems.${problem}`)}
        </p>
      )}
      {isChanged && (
        <p role="status" className={DONE}>
          {t('account.passwordChanged')}
        </p>
      )}
    </Section>
  );
}

function RecoverySection({
  userId,
  username,
  isOnline,
}: {
  userId: string;
  username: string;
  isOnline: boolean;
}) {
  const { t, i18n } = useTranslation();
  const status = useRecoveryCodeStatus(userId);
  const create = useCreateRecoveryCode(userId);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const code = !isHidden ? create.data?.code : undefined;

  const makeNew = () => {
    setIsConfirming(false);
    setIsHidden(false);
    create.mutate();
  };

  return (
    <Section icon="shield" title={t('account.recoveryTitle')}>
      <p className="text-muted text-sm leading-relaxed">{t('account.recoveryWhat')}</p>
      {status.isError && <p className={ALERT}>{t('account.needsConnection')}</p>}
      {status.data && !status.data.hasCode && <p className={ALERT}>{t('account.noCodeYet')}</p>}
      {status.data?.hasCode && status.data.createdAt && !code && (
        <p className="text-sm">
          {t('account.hasCodeSince', {
            date: new Date(status.data.createdAt).toLocaleDateString(i18n.resolvedLanguage, {
              dateStyle: 'long',
            }),
          })}
        </p>
      )}
      {code && (
        <>
          <RecoveryCodePanel code={code} username={username} />
          <button
            type="button"
            className={`self-start ${SMALL_OTHER_BUTTON}`}
            onClick={() => setIsHidden(true)}
          >
            {t('account.savedItShort')}
          </button>
        </>
      )}
      {isConfirming && <p className={ALERT}>{t('account.replaceWarning')}</p>}
      {create.isError && (
        <p role="alert" className={ALERT}>
          {t('account.problems.unexpected')}
        </p>
      )}
      {status.data && !code && (
        <div className="flex flex-wrap gap-2">
          {status.data.hasCode && !isConfirming && (
            <button
              type="button"
              className={SMALL_OTHER_BUTTON}
              disabled={!isOnline}
              onClick={() => setIsConfirming(true)}
            >
              {t('account.createAnother')}
            </button>
          )}
          {(!status.data.hasCode || isConfirming) && (
            <button
              type="button"
              className={SMALL_MAIN_BUTTON}
              disabled={!isOnline || create.isPending}
              aria-busy={create.isPending}
              onClick={makeNew}
            >
              {t(isConfirming ? 'account.confirmAnother' : 'account.createCode')}
            </button>
          )}
          {isConfirming && (
            <button
              type="button"
              className={SMALL_OTHER_BUTTON}
              onClick={() => setIsConfirming(false)}
            >
              {t('common.cancel')}
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

/** The right of access, and to take it all elsewhere. */
function DataSection({ person, isOnline }: { person: Person; isOnline: boolean }) {
  const { t } = useTranslation();
  const [isBusy, setIsBusy] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const download = async () => {
    setIsBusy(true);
    setHasFailed(false);
    try {
      await downloadMyData(person);
    } catch {
      setHasFailed(true);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Section icon="download" title={t('account.dataTitle')}>
      <p className="text-muted text-sm leading-relaxed">{t('account.dataWhat')}</p>
      {hasFailed && (
        <p role="alert" className={ALERT}>
          {t('account.problems.unexpected')}
        </p>
      )}
      <button
        type="button"
        className={`self-start ${SMALL_OTHER_BUTTON}`}
        disabled={!isOnline || isBusy}
        aria-busy={isBusy}
        onClick={download}
      >
        <Icon name="download" className="size-4" />
        {t('account.downloadData')}
      </button>
    </Section>
  );
}

function DeleteSection({
  isAdmin,
  isOnline,
  onLeave,
}: {
  isAdmin: boolean;
  isOnline: boolean;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [problem, setProblem] = useState<AuthProblem>();

  const remove = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));

    setProblem(undefined);
    setIsSubmitting(true);
    onLeave();

    try {
      const { error } = await authClient.deleteUser({ password });

      if (error) {
        setProblem(authProblemOf(error));
        setIsSubmitting(false);

        return;
      }
      queryClient.clear();
      await forgetMeals();
    } catch {
      setProblem('unexpected');
      setIsSubmitting(false);
    }
  };

  return (
    <Section icon="trash" title={t('account.deleteTitle')} isDanger>
      {isAdmin ? (
        <p className="text-muted text-sm leading-relaxed">{t('account.adminStays')}</p>
      ) : (
        <>
          <p className="text-muted text-sm leading-relaxed">{t('account.deleteWhat')}</p>
          {!isConfirming ? (
            <button
              type="button"
              className={`self-start ${SMALL_OTHER_BUTTON} border-negative/50 text-negative`}
              disabled={!isOnline}
              onClick={() => setIsConfirming(true)}
            >
              {t('account.deleteStart')}
            </button>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={remove}>
              <p className={ALERT}>{t('account.deleteWarning')}</p>
              <PasswordField
                label={t('account.passwordToConfirm')}
                name="password"
                autoComplete="current-password"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className={DANGER_BUTTON}
                  disabled={!isOnline || isSubmitting}
                  aria-busy={isSubmitting}
                >
                  {t('account.deleteForGood')}
                </button>
                <button
                  type="button"
                  className={SMALL_OTHER_BUTTON}
                  onClick={() => {
                    setIsConfirming(false);
                    setProblem(undefined);
                  }}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}
          {problem && (
            <p role="alert" className={ALERT}>
              {t(`account.problems.${problem}`)}
            </p>
          )}
        </>
      )}
    </Section>
  );
}
