import type { ReactNode } from 'react';

import { OfflineNotice } from '../pwa/offline-notice';

export function PageLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-5 pb-8">
      <OfflineNotice />
      {children}
    </main>
  );
}
