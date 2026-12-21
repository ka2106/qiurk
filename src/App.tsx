import { lazy } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { ToastProvider } from './components/ui/Toast';
import { TooltipProvider } from './components/ui/Tooltip';
import { QiurkDataProvider } from './hooks/QiurkDataProvider';
import { NotFoundPage } from './pages/NotFoundPage';
import { RouteErrorPage } from './pages/RouteErrorPage';

const ContractsPage = lazy(async () => {
  const module = await import('./pages/ContractsPage');
  return { default: module.ContractsPage };
});

const ClosingsPage = lazy(async () => {
  const module = await import('./pages/ClosingsPage');
  return { default: module.ClosingsPage };
});

const EntitiesPage = lazy(async () => {
  const module = await import('./pages/EntitiesPage');
  return { default: module.EntitiesPage };
});

const UnlinkedPaymentsPage = lazy(async () => {
  const module = await import('./pages/UnlinkedPaymentsPage');
  return { default: module.UnlinkedPaymentsPage };
});

const AnalyticsPage = lazy(async () => {
  const module = await import('./pages/AnalyticsPage');
  return { default: module.AnalyticsPage };
});

const ComparePage = lazy(async () => {
  const module = await import('./pages/ComparePage');
  return { default: module.ComparePage };
});

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <AppShell />,
      errorElement: <RouteErrorPage />,
      children: [
        { index: true, element: <Navigate to="/contracts" replace /> },
        { path: 'contracts', element: <ContractsPage /> },
        { path: 'closings', element: <ClosingsPage /> },
        { path: 'entities', element: <EntitiesPage /> },
        { path: 'unlinked-payments', element: <UnlinkedPaymentsPage /> },
        { path: 'analytics', element: <AnalyticsPage /> },
        { path: 'compare', element: <ComparePage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  { basename },
);

export default function App() {
  return (
    <QiurkDataProvider>
      <TooltipProvider delayDuration={280} skipDelayDuration={120}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </TooltipProvider>
    </QiurkDataProvider>
  );
}
