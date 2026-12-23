import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LINK_BUTTON, SMALL_MAIN_BUTTON, SMALL_OTHER_BUTTON } from '../../components/button-styles';
import { linkTo, useFamily, useLeaveFamily, useShareLink } from '../api';
import { People } from './people';

const ALERT =
  'rounded-[14px] border border-negative/35 bg-negative/8 px-4 py-3 text-sm leading-snug';

/** Who is in the family, the link to bring someone in, and the way out. */
export function FamilySection({ userId, isOnline }: { userId: string; isOnline: boolean }) {
  const { t, i18n } = useTranslation();
  const family = useFamily(userId);
  const share = useShareLink(userId);
  const leave = useLeaveFamily();
  const [isLeaving, setIsLeaving] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  if (!family.data) {
    return family.isError ? <p className={ALERT}>{t('family.failed')}</p> : null;
  }

  const { members, link } = family.data;
  const isAlone = members.length < 2;
  const url = link && linkTo(link.token);
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    if (url) {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  return (
    <>
      <People people={members} me={userId} />
      <p className="text-muted text-sm leading-relaxed">
        {t(isAlone ? 'family.alone' : 'family.together')}
      </p>

      {url && link ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold text-sm">{t('family.linkLabel')}</span>
            <input
              readOnly
              value={url}
              onFocus={event => event.currentTarget.select()}
              className="h-11 rounded-[14px] border-2 border-line bg-raised px-3 text-ink text-sm outline-none focus:border-ink"
            />
          </label>
          <p className="text-faint text-xs">
            {t('family.expires', {
              date: new Date(link.expiresAt).toLocaleDateString(i18n.language, {
                day: 'numeric',
                month: 'long',
              }),
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {canShare && (
              <button
                type="button"
                className={SMALL_MAIN_BUTTON}
                onClick={() =>
                  navigator
                    .share({ title: 'Meal today', text: t('family.shareText'), url })
                    .catch(() => undefined)
                }
              >
                {t('family.share')}
              </button>
            )}
            <button
              type="button"
              className={canShare ? SMALL_OTHER_BUTTON : SMALL_MAIN_BUTTON}
              onClick={copy}
            >
              {t(isCopied ? 'family.copied' : 'family.copy')}
            </button>
            <button
              type="button"
              className={LINK_BUTTON}
              title={t('family.newLinkHint')}
              disabled={!isOnline || share.isPending}
              onClick={() => share.mutate()}
            >
              {t('family.newLink')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`self-start ${SMALL_MAIN_BUTTON}`}
          disabled={!isOnline || share.isPending}
          aria-busy={share.isPending}
          onClick={() => share.mutate()}
        >
          {t('family.makeLink')}
        </button>
      )}

      {(share.isError || leave.isError) && (
        <p role="alert" className={ALERT}>
          {t('family.failed')}
        </p>
      )}

      {!isAlone &&
        (isLeaving ? (
          <div className="flex flex-col gap-2 rounded-[14px] border border-line p-3">
            <p className="text-sm leading-snug">{t('family.leaveQuestion')}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={SMALL_MAIN_BUTTON}
                disabled={!isOnline || leave.isPending}
                onClick={() => leave.mutate(true, { onSuccess: () => setIsLeaving(false) })}
              >
                {t('family.leaveWithCopy')}
              </button>
              <button
                type="button"
                className={SMALL_OTHER_BUTTON}
                disabled={!isOnline || leave.isPending}
                onClick={() => leave.mutate(false, { onSuccess: () => setIsLeaving(false) })}
              >
                {t('family.leaveEmpty')}
              </button>
              <button
                type="button"
                className={LINK_BUTTON}
                disabled={leave.isPending}
                onClick={() => setIsLeaving(false)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`self-start ${LINK_BUTTON}`}
            disabled={!isOnline}
            onClick={() => setIsLeaving(true)}
          >
            {t('family.leave')}
          </button>
        ))}
    </>
  );
}
