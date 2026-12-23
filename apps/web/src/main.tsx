import './styles.css';
import './i18n';

import { QueryClientProvider } from '@tanstack/react-query';
import i18n from 'i18next';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import { queryClient } from './api/query-client';
import { App } from './app';
import { startSession } from './auth/auth-client';
import { startMeals } from './meals/meals';
import { startSync } from './meals/sync';
import { listenForInstall } from './pwa/install';
import { applyTheme, followSystemTheme } from './theme/theme';

startSession();
listenForInstall();
applyTheme();
followSystemTheme();
startMeals(i18n.resolvedLanguage).then(startSync).catch(console.error);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
