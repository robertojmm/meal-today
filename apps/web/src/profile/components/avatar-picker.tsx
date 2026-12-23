import { useTranslation } from 'react-i18next';

import { AVATAR_STYLES } from '@meal-today/account-domain';

import { SMALL_OTHER_BUTTON } from '../../components/button-styles';
import { useChangeAvatar, useProfile } from '../api';
import { newSeed } from '../new-seed';
import { Avatar } from './avatar';

/** The face, its two styles side by side, and another face of the same style. */
export function AvatarPicker({
  userId,
  name,
  isOnline,
}: {
  userId: string;
  name: string;
  isOnline: boolean;
}) {
  const { t } = useTranslation();
  const profile = useProfile(userId);
  const change = useChangeAvatar(userId);
  const avatar = profile.data?.avatar;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <Avatar avatar={avatar} name={name} className="size-20 text-3xl" />
        {avatar && (
          <fieldset aria-label={t('profile.styleLabel')} className="flex items-center gap-2">
            {AVATAR_STYLES.map(style => {
              const isChosen = avatar.style === style;

              return (
                <button
                  key={style}
                  type="button"
                  aria-pressed={isChosen}
                  aria-label={t(`profile.styles.${style}`)}
                  disabled={!isOnline || change.isPending}
                  onClick={() => !isChosen && change.mutate({ ...avatar, style })}
                  className={`cursor-pointer rounded-full p-0.5 ring-2 disabled:cursor-default ${isChosen ? 'ring-ink' : 'ring-transparent hover:ring-line'}`}
                >
                  <Avatar avatar={{ ...avatar, style }} name={name} className="size-11" />
                </button>
              );
            })}
          </fieldset>
        )}
      </div>
      {avatar && (
        <button
          type="button"
          disabled={!isOnline || change.isPending}
          aria-busy={change.isPending}
          onClick={() => change.mutate({ ...avatar, seed: newSeed() })}
          className={`self-start ${SMALL_OTHER_BUTTON}`}
        >
          {t('profile.another')}
        </button>
      )}
      {change.isError && (
        <p role="alert" className="text-negative text-sm">
          {t('account.problems.unexpected')}
        </p>
      )}
    </div>
  );
}
