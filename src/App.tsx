import { lazy } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { QiurkDataProvider } from './hooks/QiurkDataProvider';
import { ContractsPage } from './pages/ContractsPage';
import { EntitiesPage } from './pages/EntitiesPage';
import { Ks2StatusesPage } from './pages/Ks2StatusesPage';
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
        { path: 'entities', element: <EntitiesPage /> },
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
      <RouterProvider router={router} />
    </QiurkDataProvider>
  );
}
