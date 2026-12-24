import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { nameOf } from '../../auth/auth-client';
import { useProfile } from '../../profile/api';
import { Avatar } from '../../profile/components/avatar';

type User = Parameters<typeof nameOf>[0] & { id: string };

/** Who is using the app: their face and name, which lead to their account. */
export function Me({ user, className = '' }: { user: User; className?: string }) {
  const { t } = useTranslation();
  const profile = useProfile(user.id);
  const name = nameOf(user);

  return (
    <Link
      to="/account"
      aria-label={t('account.title')}
      className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-raised/65 ${className}`}
    >
      <Avatar avatar={profile.data?.avatar} name={name} className="size-9 text-base" />
      <span className="truncate font-bold text-[17px]">{name}</span>
    </Link>
  );
}
