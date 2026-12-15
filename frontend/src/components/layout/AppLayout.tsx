import { NavLink, Outlet, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { ArrowUpRight, Moon, Sun } from '@phosphor-icons/react';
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

function NavItems({ className, pillId }: { className?: string; pillId: string }) {
  const { pathname } = useLocation();
  // the add/remove liquidity screen is reached from Pools and Positions, so it lives under Pools
  const isLiquidity = pathname.startsWith('/liquidity');
  return (
    <nav aria-label="Main" className={className}>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => {
            const active = isActive || (isLiquidity && item.to === '/pools');
            return cx(
              'relative px-2.5 sm:px-3.5 py-1.5 rounded-lg font-display font-medium text-xs sm:text-sm transition-colors whitespace-nowrap no-underline',
              active ? 'text-ink font-semibold' : 'text-muted hover:text-ink',
            );
          }}
        >
          {({ isActive }) => {
            const active = isActive || (isLiquidity && item.to === '/pools');
            return (
              <>
                {active && (
                  <motion.span
                    layoutId={pillId}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-surface shadow-soft border border-line/70"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </>
            );
          }}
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
      className="size-9 rounded-xl grid place-items-center border border-line bg-surface text-muted hover:text-ink hover:bg-surface-2 hover:border-line-strong transition-colors cursor-pointer active:scale-[0.97]"
    >
      {theme === 'dark' ? <Sun size={18} weight="regular" aria-hidden /> : <Moon size={18} weight="regular" aria-hidden />}
    </button>
  );
}

function Logo() {
  return (
    <NavLink to="/swap" className="flex items-center gap-2.5 no-underline text-ink" aria-label="UNIDEX home">
      <span
        aria-hidden
        className="size-8 rounded-xl grid place-items-center bg-gradient-to-br from-primary to-primary-hover text-on-accent shadow-soft ring-1 ring-inset ring-white/20 font-display font-bold text-base"
      >
        U
      </span>
      <span className="font-display font-bold text-lg tracking-tight hidden sm:inline">UNIDEX</span>
    </NavLink>
  );
}

export function AppLayout() {
  const location = useLocation();
  // The landing page (/) is full-bleed with its own footer and a dot-field background
  // the swap page is the shader page: transparent header, full-bleed main, its own footer
  const isShaderPage = location.pathname === '/swap';

  return (
    <div className="min-h-dvh flex flex-col relative">
      {!isShaderPage && (
        <div
          aria-hidden
          className="fixed inset-0 -z-10 pointer-events-none bg-[radial-gradient(ellipse_80%_45%_at_50%_-10%,var(--primary-soft),transparent)]"
        />
      )}

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 bg-primary text-on-accent px-4 py-2 rounded-xl shadow-elevated font-medium text-sm"
      >
        Skip to content
      </a>

      <header
        className={cx(
          'sticky top-0 z-20 backdrop-blur-xl',
          isShaderPage ? 'bg-surface/40 border-b border-transparent' : 'bg-surface/80 border-b border-line',
        )}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-5">
            <Logo />
            <NavItems pillId="nav-desktop" className="hidden md:flex items-center gap-1 bg-surface-2/75 p-1 rounded-xl border border-line" />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <NetworkBadge />
            <WalletButton />
          </div>
        </div>
        {/* mobile nav */}
        <NavItems
          pillId="nav-mobile"
          className="md:hidden flex items-center justify-between gap-0.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>a]:shrink-0"
        />
      </header>

      {isShaderPage ? (
        <main id="main" className="flex-1 w-full">
          <div className="max-w-6xl mx-auto px-4">
            <NetworkGuard />
          </div>
          <Outlet />
        </main>
      ) : (
        <main id="main" className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 sm:py-12">
          <NetworkGuard />
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      )}

      {!isShaderPage && (
        <footer className="border-t border-line bg-surface/50">
          <div className="max-w-6xl mx-auto px-4 py-5 flex flex-wrap gap-x-6 gap-y-2 justify-between items-center text-xs text-muted">
            <span>UNIDEX · Testnet deployment, tokens hold no value</span>
            <a
              href="https://github.com/L00p-h0le/DEX"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink no-underline transition-colors"
            >
              Source
              <ArrowUpRight size={14} aria-hidden />
            </a>
          </div>
        </footer>
      )}

      <BlockRefresher />
      <TxModal />
      <Toaster
        position="bottom-right"
        toastOptions={{
          className:
            '!rounded-xl !border !border-[var(--line)] !bg-[var(--surface)] !text-[var(--ink)] !shadow-[var(--shadow-elevated)] !text-sm !font-medium',
        }}
      />
    </div>
  );
}
