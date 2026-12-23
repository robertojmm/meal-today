import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { OfflineNotice } from '../../pwa/offline-notice';
import { useShoppingList } from '../meals';

interface FridgeLayoutProps {
  children: ReactNode;
  hasNavigation?: boolean;
}

/** The fridge door: every screen of the app sits on it. */
export function FridgeLayout({ children, hasNavigation = true }: FridgeLayoutProps) {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-40 right-2.5 h-56 w-3 rounded-md bg-[linear-gradient(90deg,#b9d3c9,#f4fbf8_50%,#a9c6ba)] shadow-[0_2px_4px_rgba(35,64,58,0.25)] dark:bg-[linear-gradient(90deg,#2c4a43,#6f8f86_50%,#2a453f)] dark:shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
      />
      <main className="flex flex-1 flex-col pt-4 pr-8 pb-4 pl-5">
        <OfflineNotice />
        {children}
      </main>
      {hasNavigation && <Navigation />}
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
      className="sticky bottom-0 mx-3.5 mb-3.5 flex rounded-2xl bg-raised/70 p-1 font-semibold text-sm backdrop-blur"
    >
      <NavLink to="/" end className={link}>
        {t('nav.today')}
      </NavLink>
      <NavLink to="/shopping" className={link}>
        {t('nav.shopping')}
        {toBuy > 0 && (
          <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 text-raised text-xs">
            {toBuy}
          </span>
        )}
      </NavLink>
      <NavLink to="/recipes" className={link}>
        {t('nav.recipes')}
      </NavLink>
    </nav>
  );
}
