import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';

import { useSession } from '../../auth/auth-client';
import { Icon, type IconName } from '../../components/icon';
import { Logo } from '../../components/logo';
import { OfflineNotice } from '../../pwa/offline-notice';
import { useShoppingList } from '../meals';
import { Me } from './me';

interface FridgeLayoutProps {
  children: ReactNode;
  /** The bar at the bottom of the phone. On a computer, the menu at the side is always there. */
  hasNavigation?: boolean;
  /** Whether the screen is laid out for the width of a computer, or stays a phone's column. */
  isWide?: boolean;
  /** The very first visit, before there is anything to go to. */
  isBare?: boolean;
}

/** The fridge door: every screen of the app sits on it. On a computer, the whole door shows. */
export function FridgeLayout({
  children,
  hasNavigation = true,
  isWide = false,
  isBare = false,
}: FridgeLayoutProps) {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col lg:max-w-[1360px] lg:flex-row lg:gap-7 lg:p-6">
      {!isBare && <SideMenu />}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-40 right-2.5 h-56 w-3 rounded-md bg-[linear-gradient(90deg,#b9d3c9,#f4fbf8_50%,#a9c6ba)] shadow-[0_2px_4px_rgba(35,64,58,0.25)] lg:top-32 lg:right-0 lg:h-64 dark:bg-[linear-gradient(90deg,#2c4a43,#6f8f86_50%,#2a453f)] dark:shadow-[0_2px_4px_rgba(0,0,0,0.5)] print:hidden"
        />
        <main
          className={`flex flex-1 flex-col pt-4 pr-8 pb-4 pl-5 lg:pt-2 lg:pr-12 lg:pl-2 ${
            isWide ? '' : 'lg:mx-auto lg:w-full lg:max-w-lg'
          }`}
        >
          <OfflineNotice />
          {children}
        </main>
        {hasNavigation && <Navigation />}
      </div>
    </div>
  );
}

function Navigation() {
  const { t } = useTranslation();
  const toBuy = useShoppingList().toBuy.length;
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] ${
      isActive ? 'bg-ink text-raised' : 'hover:bg-raised/70'
    }`;

  return (
    <nav
      aria-label={t('nav.label')}
      className="sticky bottom-0 mx-3.5 mb-3.5 flex rounded-2xl bg-raised/70 p-1 font-semibold text-sm backdrop-blur lg:hidden print:hidden"
    >
      <NavLink to="/" end className={link}>
        {t('nav.today')}
      </NavLink>
      <NavLink to="/shopping" className={link}>
        {t('nav.shopping')}
        <ToBuy count={toBuy} />
      </NavLink>
      <NavLink to="/recipes" className={link}>
        {t('nav.recipes')}
      </NavLink>
    </nav>
  );
}

function ToBuy({ count, className = '' }: { count: number; className?: string }) {
  return count > 0 ? (
    <span
      className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 text-raised text-xs ${className}`}
    >
      {count}
    </span>
  ) : null;
}

const SECTIONS = [
  { to: '/', icon: 'dish', label: 'nav.today', end: true },
  { to: '/week', icon: 'calendar', label: 'nav.week', end: false },
  { to: '/shopping', icon: 'list', label: 'nav.shopping', end: false },
  { to: '/recipes', icon: 'book', label: 'nav.recipes', end: false },
  { to: '/history', icon: 'clock', label: 'nav.history', end: false },
] as const satisfies readonly { to: string; icon: IconName; label: string; end: boolean }[];

/** On a computer the sections sit at the side, with who is using the app at the bottom. */
function SideMenu() {
  const { t } = useTranslation();
  const toBuy = useShoppingList().toBuy.length;
  const session = useSession();
  // The ideas are part of today.
  const isIdeas = useLocation().pathname.startsWith('/ideas');
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex h-12 items-center gap-3 rounded-[14px] px-3.5 font-semibold ${
      isActive ? 'bg-ink text-raised' : 'hover:bg-raised/70'
    }`;

  return (
    <nav
      aria-label={t('nav.label')}
      className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-60 shrink-0 flex-col gap-1.5 rounded-3xl bg-raised/55 px-3.5 py-5 lg:flex print:hidden"
    >
      <Link to="/" className="mb-5 px-2.5">
        <Logo className="text-[22px]" />
      </Link>
      {SECTIONS.map(({ to, icon, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => link({ isActive: isActive || (to === '/' && isIdeas) })}
        >
          <Icon name={icon} />
          {t(label)}
          {to === '/shopping' && <ToBuy count={toBuy} className="ml-auto" />}
        </NavLink>
      ))}
      <div className="flex-1" />
      <NavLink to="/settings" className={link}>
        <Icon name="settings" />
        {t('settings.title')}
      </NavLink>
      {session.data ? (
        <Me user={session.data.user} className="mt-1 rounded-2xl bg-raised/70 p-2" />
      ) : (
        <NavLink to="/sign-in" className={link}>
          <Icon name="key" />
          {t('auth.signIn')}
        </NavLink>
      )}
    </nav>
  );
}
