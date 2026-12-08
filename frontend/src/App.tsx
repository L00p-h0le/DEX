import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { Layout } from './components/Layout';
import { NetworkGuard } from './components/NetworkGuard';
import { BlockRefresher } from './components/BlockRefresher';
import { SwapView } from './views/SwapView';
import { LiquidityView } from './views/LiquidityView';
import { FaucetView } from './views/FaucetView';

const TABS = [
  { id: 'swap', label: 'Swap', View: SwapView },
  { id: 'liquidity', label: 'Liquidity', View: LiquidityView },
  { id: 'faucet', label: 'Faucet', View: FaucetView },
] as const;

type TabId = (typeof TABS)[number]['id'];

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('swap');
  const Active = TABS.find((t) => t.id === activeTab)!.View;

  return (
    <Layout>
      <Toaster position="bottom-right" />
      <BlockRefresher />
      <NetworkGuard />
      <nav aria-label="Sections" className="flex justify-center mb-8 gap-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={activeTab === t.id ? 'page' : undefined}
            className={`neo-box px-6 py-2 font-black uppercase text-xl transition-all ${
              activeTab === t.id ? 'bg-[#FF90E8] neo-shadow-heavy -translate-y-1 -translate-x-1' : 'bg-white hover:bg-gray-50'
            }`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {/* Only the active view is mounted, so hidden views don't fire RPC reads */}
      <Active />
    </Layout>
  );
}

export default App;
