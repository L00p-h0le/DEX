import { NavLink, Outlet, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { WalletButton, NetworkBadge } from '../wallet/WalletButton';
import { NetworkGuard } from '../NetworkGuard';
import { BlockRefresher } from '../BlockRefresher';
import { TxModal } from '../tx/TxModal';
import { useTheme } from '../../hooks/useTheme';
import { cx } from '../../utils/cx';

const NAV = [
  { to: '/swap', label: 'Swap' },
  { to: '/pools', label: 'Pools' },
  { to: '/positions', label: 'Positions' },
  { to: '/learn-amm', label: 'Learn' },
  { to: '/faucet', label: 'Faucet' },
] as const;

function NavItems({ className }: { className?: string }) {
  const { pathname } = useLocation();
  // the add/remove liquidity screen is reached from Pools and Positions, so it lives under Pools
  const isLiquidity = pathname.startsWith('/liquidity');
  return (
    <nav aria-label="Main" className={className}>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cx(
              'px-3 py-1.5 font-display font-bold uppercase text-sm border-2 transition-colors whitespace-nowrap',
              isActive || (isLiquidity && item.to === '/pools') ? 'bg-ink text-bg border-line' : 'border-transparent hover:border-line',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      className="size-10 grid place-items-center neo-border bg-surface hover:bg-surface-2"
    >
      <span aria-hidden className="text-lg">{theme === 'dark' ? '☀' : '☾'}</span>
    </button>
  );
}

function Logo() {
  return (
    <NavLink to="/swap" className="flex items-center gap-2 no-underline text-ink" aria-label="UNIDEX home">
      <span aria-hidden className="size-9 grid place-items-center bg-primary text-on-accent neo-border shadow-neo-sm font-display font-black">
        U
      </span>
      <span className="font-display font-black text-2xl tracking-tighter hidden sm:inline">UNIDEX</span>
    </NavLink>
  );
}

export function AppLayout() {
  const location = useLocation();

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 bg-primary text-on-accent px-3 py-2 neo-border">
        Skip to content
      </a>

      <header className="sticky top-0 z-20 bg-surface border-b-[3px] border-line">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Logo />
            <NavItems className="hidden md:flex gap-1" />
          </div>
          <div className="flex items-stretch gap-2">
            <ThemeToggle />
            <NetworkBadge />
            <WalletButton />
          </div>
        </div>
        {/* mobile nav */}
        <NavItems className="md:hidden flex gap-1 overflow-x-auto px-4 pb-3" />
      </header>

      <main id="main" className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 sm:py-12">
        <NetworkGuard />
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t-[3px] border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-wrap gap-x-6 gap-y-2 justify-between text-sm">
          <span className="font-bold">UNIDEX · testnet only, tokens have no value</span>
          <span className="flex gap-4">
            <a href="https://github.com/L00p-h0le/DEX" target="_blank" rel="noreferrer" className="underline font-bold">
              Source ↗
            </a>
          </span>
        </div>
      </footer>

      <BlockRefresher />
      <TxModal />
      <Toaster
        position="bottom-right"
        toastOptions={{
          className: '!rounded-none !border-[3px] !border-[var(--line)] !bg-[var(--surface)] !text-[var(--ink)] !shadow-[4px_4px_0_0_var(--shadow)] !font-bold',
        }}
      />
    </div>
  );
}
