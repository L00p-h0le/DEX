import { Link } from 'react-router';
import { ArrowUpRight } from '@phosphor-icons/react';
import { scrollPageTo, scrollToSection } from './scene';

const REPO = 'https://github.com/L00p-h0le/DEX';

type FooterLink = { label: string } & ({ to: string } | { href: string } | { section: string });

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Protocol',
    links: [
      { label: 'Swap', section: 'top' },
      { label: 'Pools', to: '/pools' },
      { label: 'Positions', to: '/positions' },
      { label: 'AMM Sandbox', to: '/learn-amm' },
      { label: 'Testnet Faucet', to: '/faucet' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'Overview', section: 'top' },
      { label: 'Capabilities', section: 'features' },
      { label: 'Liquidity Pools', section: 'pools' },
      { label: 'Contracts', href: `${REPO}/tree/main/contracts/src` },
    ],
  },
  {
    title: 'Developers',
    links: [
      { label: 'GitHub Repository', href: REPO },
      { label: 'Solidity Contracts', href: `${REPO}/tree/main/contracts` },
      { label: 'Security Notes', href: `${REPO}/blob/main/SECURITY.md` },
    ],
  },
];

const linkClass = 'inline-flex items-center gap-1.5 text-[15px] text-ink/80 hover:text-primary no-underline transition-colors bg-transparent border-0 p-0 cursor-pointer font-sans';

function FooterItem({ link }: { link: FooterLink }) {
  if ('to' in link) {
    return (
      <Link to={link.to} className={linkClass}>
        {link.label}
      </Link>
    );
  }
  if ('href' in link) {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
        {link.label}
        <ArrowUpRight size={13} weight="bold" aria-hidden />
      </a>
    );
  }
  // in-page: scroll there (through ScrollSmoother when it runs); "top" is the page's top
  return (
    <button type="button" onClick={() => (link.section === 'top' ? scrollPageTo(0) : scrollToSection(link.section))} className={linkClass}>
      {link.label}
    </button>
  );
}

/**
 * The swap page's site footer: the mark and a line about the protocol, link columns (the app,
 * this page's sections, the source), and a closing row.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="max-w-6xl mx-auto px-4 pt-14 pb-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3 mb-4">
              <span aria-hidden className="grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-hover text-on-accent font-display font-bold text-lg shadow-soft">
                U
              </span>
              <span className="font-display font-bold text-xl tracking-[-0.02em] text-ink">UNIDEX</span>
            </div>
            <p className="m-0 mb-4 max-w-[30rem] text-[17px] leading-relaxed text-ink/80">
              Constant-product automated market maker with graph-wide three-hop routing, EIP-2612 permit withdrawals, and 24-hour TWAP oracles.
            </p>
            <p className="m-0 text-sm text-muted">Sepolia testnet deployment · Testnet tokens carry no monetary value</p>
          </div>

          <nav aria-label="Footer" className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h2 className="m-0 mb-4 font-display font-semibold text-base text-ink">{col.title}</h2>
                <ul className="m-0 p-0 list-none flex flex-col gap-3">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <FooterItem link={link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 pt-6 border-t border-line flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-muted">
          <span>© {new Date().getFullYear()} UNIDEX · Open-source constant-product DEX</span>
          <span className="flex items-center gap-3">
            {[
              ['Source', REPO],
              ['Security', `${REPO}/blob/main/SECURITY.md`],
              ['Contracts', `${REPO}/tree/main/contracts`],
            ].map(([label, href], i) => (
              <span key={label} className="contents">
                {i > 0 && <span aria-hidden>·</span>}
                <a href={href} target="_blank" rel="noreferrer" className="text-muted hover:text-ink no-underline transition-colors">
                  {label}
                </a>
              </span>
            ))}
          </span>
        </div>
      </div>
    </footer>
  );
}
