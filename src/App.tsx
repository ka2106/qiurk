import { lazy } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { TooltipProvider } from './components/ui/Tooltip';
import { QiurkDataProvider } from './hooks/QiurkDataProvider';
import { ContractsPage } from './pages/ContractsPage';
import { ClosingsPage } from './pages/ClosingsPage';
import { EntitiesPage } from './pages/EntitiesPage';
import { Ks2StatusesPage } from './pages/Ks2StatusesPage';
import { UnlinkedPaymentsPage } from './pages/UnlinkedPaymentsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RouteErrorPage } from './pages/RouteErrorPage';

const AnalyticsPage = lazy(async () => {
  const module = await import('./pages/AnalyticsPage');
  return { default: module.AnalyticsPage };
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
        { path: 'ks2-statuses', element: <Ks2StatusesPage /> },
        { path: 'analytics', element: <AnalyticsPage /> },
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
        <RouterProvider router={router} />
      </TooltipProvider>
    </QiurkDataProvider>
  );
}
