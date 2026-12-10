import { createBrowserRouter, Navigate } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { SwapPage } from './pages/SwapPage';
import { LiquidityPage } from './pages/LiquidityPage';
import { FaucetPage } from './pages/FaucetPage';
import { PoolsPage } from './pages/PoolsPage';
import { PoolDetailPage } from './pages/PoolDetailPage';
import { PositionsPage } from './pages/PositionsPage';
import { LearnAmmPage } from './pages/LearnAmmPage';
import { NotFoundPage } from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/swap" replace /> },
      { path: 'swap', element: <SwapPage /> },
      { path: 'pools', element: <PoolsPage /> },
      { path: 'pools/:address', element: <PoolDetailPage /> },
      { path: 'positions', element: <PositionsPage /> },
      { path: 'liquidity', element: <LiquidityPage /> },
      { path: 'learn-amm', element: <LearnAmmPage /> },
      { path: 'faucet', element: <FaucetPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
