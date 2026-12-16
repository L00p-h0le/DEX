import { useSyncExternalStore, type ComponentProps, type CSSProperties } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { ArrowUpRight } from '@phosphor-icons/react';
import { WalletButton, NetworkBadge } from '../wallet/WalletButton';
import { NetworkGuard } from '../NetworkGuard';
import { BlockRefresher } from '../BlockRefresher';
import { TxModal } from '../tx/TxModal';
import PillNav from './PillNav';

const NAV = [
  { to: '/swap', label: 'Swap' },
  { to: '/pools', label: 'Pools' },
  { to: '/positions', label: 'Positions' },
  { to: '/learn-amm', label: 'Learn' },
  { to: '/faucet', label: 'Faucet' },
] as const;

/** Lets PillNav render react-router links: it passes `href`, the router wants `to`. */
function RouterLink({ href, ...rest }: { href: string } & Omit<ComponentProps<typeof Link>, 'to'>) {
  return <Link to={href} {...rest} />;
}

/** The nav item for the current page: nested routes count, and liquidity lives under Pools. */
function activeNavHref(pathname: string): string {
  if (pathname.startsWith('/liquidity')) return '/pools';
  return NAV.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))?.to ?? '';
}

/** "Wide": room for logo · nav · wallet controls on one row. */
const WIDE = '(min-width: 1280px)';
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** The main nav: React Bits' PillNav, dressed in the site's tokens. */
function MainNav({ size }: { size: 'sm' | 'md' }) {
  const { pathname } = useLocation();
  return (
    <PillNav
      items={NAV.map(({ to, label }) => ({ label, href: to }))}
      activeHref={activeNavHref(pathname)}
      linkComponent={RouterLink}
      theme="light"
      size={size}
      itemStyle="pill"
      hoverEffect="fill"
      indicator="dot"
      collapse={size === 'md' ? 'never' : 'auto'}
      highlightColor="var(--primary)"
      highlightTextColor="var(--on-accent)"
      barColor="color-mix(in srgb, var(--surface-2) 80%, transparent)"
      textColor="var(--ink)"
      style={
        {
          '--pn-edge': 'var(--line)',
          '--pn-ring': 'var(--primary)',
          '--pn-solid': 'var(--surface)',
          '--pn-row-hover': 'var(--primary-soft)',
          '--pn-tile': 'linear-gradient(180deg, var(--surface) 0%, var(--surface-2) 100%)',
          '--pn-tile-rim': 'inset 0 0 0 1px var(--line), 0 4px 10px -6px rgb(42 12 27 / 0.25)',
          '--pn-shadow': 'var(--shadow-card)',
        } as CSSProperties
      }
    />
  );
}

/** The wordmark: UNIDEX, with the U in the accent colour. */
function Logo() {
  return (
    <NavLink to="/swap" className="no-underline font-display font-bold text-xl tracking-[-0.03em] text-ink" aria-label="UNIDEX home">
      <span className="text-primary">U</span>NIDEX
    </NavLink>
  );
}

/** A plain row that scrolls away with the page: logo left, nav centred, wallet controls right. */
function Header() {
  const wide = useWide();
  return (
    <header className="relative z-20">
      <div className="flex xl:grid xl:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3 px-4 sm:px-6 py-3">
        <div className="justify-self-start">
          <Logo />
        </div>
        {wide && <MainNav size="md" />}
        <div className="justify-self-end flex items-center gap-2">
          <NetworkBadge />
          <WalletButton />
        </div>
      </div>
      {/* narrow screens: the nav gets its own row (and folds into a menu if even that's too tight) */}
      {!wide && (
        <div className="flex justify-center overflow-x-clip px-4 pb-2.5">
          <MainNav size="sm" />
        </div>
      )}
    </header>
  );
}

export function AppLayout() {
  const location = useLocation();
  // the swap page is the shader page: full-bleed main, its own footer, and smooth scrolling
  // (GSAP ScrollSmoother moves #smooth-content; anything fixed stays outside it)
  const isShaderPage = location.pathname === '/swap';

  return (
    <div className="min-h-dvh flex flex-col relative">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 bg-primary text-on-accent px-4 py-2 rounded-xl shadow-elevated font-medium text-sm"
      >
        Skip to content
      </a>

      {isShaderPage ? (
        <div id="smooth-wrapper" className="flex-1 flex flex-col">
          <div id="smooth-content" className="flex-1 flex flex-col">
            <Header />
            <main id="main" className="flex-1 w-full">
              <div className="max-w-6xl mx-auto px-4">
                <NetworkGuard />
              </div>
              <Outlet />
            </main>
          </div>
        </div>
      ) : (
        <>
          <div
            aria-hidden
            className="fixed inset-0 -z-10 pointer-events-none bg-[radial-gradient(ellipse_80%_45%_at_50%_-10%,var(--primary-soft),transparent)]"
          />
          <Header />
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
        </>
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
