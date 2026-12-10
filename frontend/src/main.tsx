import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import './hooks/useTheme'; // applies the saved theme before first paint
import { wagmiConfig } from './config/wallet';
import { router } from './router';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    // Chain reads are refreshed per block by <BlockRefresher />; don't refetch on every window focus
    queries: { refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
