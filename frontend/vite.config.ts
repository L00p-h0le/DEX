import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Split rarely-changing vendor code from app code for better caching.
        // AppKit is additionally lazy-loaded (see src/config/wallet.ts).
        advancedChunks: {
          groups: [
            { name: 'appkit', test: /node_modules[\\/](@reown|@walletconnect|@lit|lit|lit-html|@phosphor-icons)/ },
            { name: 'web3', test: /node_modules[\\/](viem|wagmi|@wagmi|ox|abitype|@noble|@scure)/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler|@tanstack)[\\/]/ },
          ],
        },
      },
    },
  },
});
