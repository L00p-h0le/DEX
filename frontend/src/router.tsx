import { createBrowserRouter, Navigate } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { SwapPage } from './pages/SwapPage';
import { LiquidityPage } from './pages/LiquidityPage';
import { FaucetPage } from './pages/FaucetPage';
import { NotFoundPage } from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/swap" replace /> },
      { path: 'swap', element: <SwapPage /> },
      { path: 'liquidity', element: <LiquidityPage /> },
      { path: 'faucet', element: <FaucetPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
