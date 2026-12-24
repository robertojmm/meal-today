import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import { Home } from './home/home';
import { UpdateNotice } from './pwa/update-notice';

const AboutPage = lazy(() => import('./about/about-page'));
const AccountPage = lazy(() => import('./account/account-page'));
const CataloguePage = lazy(() => import('./recipes/catalogue-page'));
const DishFormPage = lazy(() => import('./recipes/dish-form-page'));
const HistoryPage = lazy(() => import('./history/history-page'));
const IdeasPage = lazy(() => import('./ideas/ideas-page'));
const JoinFamilyPage = lazy(() => import('./family/join-family-page'));
const RecipesPage = lazy(() => import('./recipes/recipes-page'));
const RecoverPage = lazy(() => import('./account/recover-page'));
const RecoveryCodePage = lazy(() => import('./account/recovery-code-page'));
const SettingsPage = lazy(() => import('./settings/settings-page'));
const ShoppingPage = lazy(() => import('./shopping/shopping-page'));
const SignIn = lazy(() => import('./auth/sign-in'));
const SignUp = lazy(() => import('./auth/sign-up'));
const WeekPage = lazy(() => import('./week/week-page'));

export function App() {
  return (
    <Suspense>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ideas" element={<IdeasPage />} />
        <Route path="/shopping" element={<ShoppingPage />} />
        <Route path="/recipes" element={<RecipesPage />} />
        <Route path="/welcome" element={<CataloguePage />} />
        <Route path="/recipes/catalogue" element={<CataloguePage />} />
        <Route path="/recipes/new" element={<DishFormPage />} />
        <Route path="/recipes/:dishId" element={<DishFormPage />} />
        <Route path="/week" element={<WeekPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/family/:token" element={<JoinFamilyPage />} />
        <Route path="/account/recovery-code" element={<RecoveryCodePage />} />
        <Route path="/recover" element={<RecoverPage />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/sign-up" element={<SignUp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <UpdateNotice />
    </Suspense>
  );
}
