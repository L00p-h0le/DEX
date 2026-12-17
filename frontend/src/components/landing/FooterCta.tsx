/**
 * The footer's call to action: a light card with an animated dotted wave along its bottom, an
 * eyebrow, a headline, a line of copy and two buttons. Supplied as-is; only the headline's
 * wording was changed (to "Ready to swap on UNIDEX").
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from '@phosphor-icons/react';

type Edge = number[];

const desktopWave: [Edge, Edge] = [
  [
    -20, 435, 163, 504, 320, 524, 545, 441,
    786, 352, 807, 429, 1025, 255,
    1195, 119, 1317, 170, 1470, 68,
  ],
  [
    -20, 620, 177, 409, 318, 415, 545, 512,
    786, 615, 915, 226, 1100, 324,
    1266, 412, 1377, 437, 1470, 595,
  ],
];

const mobileWave: [Edge, Edge] = [
  [-10, 32, 56, 115, 132, 103, 214, 74, 296, 45, 314, 62, 410, 6],
  [-10, 168, 59, 45, 140, 58, 211, 88, 282, 118, 352, 94, 410, 146],
];

function createPath(a: Edge, b: Edge, t: number) {
  let path = '';

  for (let i = 0; i < a.length; i++) {
    path +=
      (i === 0 ? 'M' : i === 2 ? 'C' : ' ') +
      (a[i] + (b[i] - a[i]) * t).toFixed(2);
  }

  return path;
}

function drawRows(
  [a, b]: [Edge, Edge],
  count: number,
  width: number,
  gap: number,
) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);

    return (
      <path
        key={i}
        d={createPath(a, b, t)}
        strokeWidth={width * (1 - t * 0.41)}
        strokeDasharray={`0.06 ${gap}`}
        strokeDashoffset={-i * 0.28}
        strokeOpacity={0.91 * (1 - t) ** 1.22}
        vectorEffect="non-scaling-stroke"
      />
    );
  });
}

function DottedWave() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = container.current;
    if (!host) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );
    const mobile = window.matchMedia('(max-width: 960px)');

    const sets = Array.from(host.querySelectorAll('svg'), (svg) =>
      Array.from(svg.querySelectorAll('path')),
    );

    let elapsed = 0;
    let last = 0;
    let frame = 0;
    let visible = false;

    function draw(ms: number) {
      const small = mobile.matches;
      const rows = sets[small ? 1 : 0];
      const phase = (ms * 2 * Math.PI) / 24000;

      const [front, back] = (small ? mobileWave : desktopWave).map(
        (edge, side) =>
          edge.map((value, i) => {
            if (i % 2 === 0 || reducedMotion.matches) return value;

            const u = edge[i - 1] / (small ? 400 : 1440);

            const strength = small
              ? 8
              : 5 + 39 * Math.min(1, Math.max(0, (u - 0.31) / 0.47));

            const roll = Math.sin(
              phase - u * 7.6 + side * 1.55,
            );

            const ripple = Math.sin(
              phase * 2 + u * 4.5 - side * 0.8,
            );

            return value + strength * (0.76 * roll + 0.24 * ripple);
          }),
      );

      rows.forEach((row, i) => {
        row.setAttribute(
          'd',
          createPath(front, back, i / (rows.length - 1)),
        );
      });
    }

    function tick(now: number) {
      if (last) elapsed += Math.min(80, now - last);

      last = now;
      draw(elapsed);

      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      last = 0;

      draw(elapsed);

      if (visible && !reducedMotion.matches && !document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });

    observer.observe(host);

    reducedMotion.addEventListener('change', sync);
    mobile.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();

      reducedMotion.removeEventListener('change', sync);
      mobile.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <div
      ref={container}
      aria-hidden="true"
      className="ud-cta-art"
    >
      <svg
        viewBox="0 0 1440 500"
        preserveAspectRatio="none"
        fill="none"
        stroke="#e03285"
        strokeLinecap="round"
      >
        {drawRows(desktopWave, 41, 2.4, 6.6)}
      </svg>

      <svg
        viewBox="0 0 400 110"
        preserveAspectRatio="none"
        fill="none"
        stroke="#e03285"
        strokeLinecap="round"
      >
        {drawRows(mobileWave, 24, 1.8, 5)}
      </svg>
    </div>
  );
}

interface FooterCtaProps {
  titleId?: string;
  onOpenSwap: () => void;
}

export function FooterCta({
  titleId = 'cta-title',
  onOpenSwap,
}: FooterCtaProps) {
  return (
    <>
      <style>{`
        .ud-footer-cta {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background: #ffedf5;
          border-radius: 2.25rem;
          color: #2a0c1b;
          box-shadow:
            inset 0 0 0 1px #f5d3e4,
            0 12px 36px -24px #92225d38;
        }

        .ud-cta-art {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: -1;
        }

        .ud-cta-art svg {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 100%;
        }

        .ud-cta-art svg + svg {
          display: none;
        }

        .ud-cta-content {
          box-sizing: border-box;
          max-width: 48rem;
          padding: 4rem;
        }

        .ud-cta-eyebrow {
          margin: 0 0 1.25rem;
          color: #bd1f6e;
          font-family: "JetBrains Mono", monospace;
          font-size: 0.875rem;
          font-weight: 400;
          line-height: 1.43;
          letter-spacing: 0.04em;
        }

        .ud-cta-title {
          margin: 0 0 1.5rem;
          color: #2a0c1b;
          font-family: "Inter Tight", sans-serif;
          font-size: clamp(2.2rem, min(4.6vw, 8dvh), 4.25rem);
          font-weight: 700;
          line-height: 0.95;
          letter-spacing: -0.05em;
        }

        .ud-cta-description {
          max-width: 36rem;
          margin: 0 0 2.5rem;
          color: #694759;
          font-family: "Plus Jakarta Sans", sans-serif;
          font-size: 1.25rem;
          line-height: 1.625;
          font-weight: 400;
        }

        .ud-cta-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
        }

        .ud-cta-button {
          display: inline-flex;
          justify-content: center;
          align-items: center;
          gap: 0.5rem;
          padding: 0.875rem 1.5rem;
          border: 1px solid transparent;
          border-radius: 0.75rem;
          font-family: "Inter Tight", sans-serif;
          font-size: 1rem;
          font-weight: 600;
          line-height: 1.5;
          letter-spacing: -0.025em;
          text-decoration: none;
          white-space: nowrap;
          cursor: pointer;
          transition:
            background-color 200ms ease,
            border-color 200ms ease,
            color 200ms ease,
            transform 200ms ease;
        }

        .ud-cta-primary {
          background: #bd1f6e;
          color: white;
          box-shadow: 0 4px 10px -5px #8e104a55;
        }

        .ud-cta-primary:hover {
          background: #7a1045;
          transform: translateY(-2px);
        }

        .ud-cta-secondary {
          background: white;
          border-color: #eac3d7;
          color: #371127;
        }

        .ud-cta-secondary:hover {
          color: #a5155f;
          background: #fffafd;
          border-color: #d984ae;
          transform: translateY(-2px);
        }

        .ud-cta-button:active {
          transform: scale(0.98);
        }

        .ud-cta-button:focus-visible {
          outline: 2px solid #bd1f6e;
          outline-offset: 4px;
        }

        @media (min-width: 961px) and (max-width: 1240px) {
          .ud-cta-art svg:first-child {
            width: 121%;
            height: 86%;
          }

          .ud-footer-cta {
            padding-bottom: 14px;
          }
        }

        @media (min-width: 961px) and (max-height: 760px) {
          .ud-footer-cta {
            padding-bottom: 24px;
          }

          .ud-cta-content {
            padding-block: 2.5rem;
          }

          .ud-cta-description {
            margin-bottom: 1.75rem;
            font-size: 1.125rem;
          }
        }

        @media (max-width: 960px) {
          .ud-cta-art svg:first-child {
            display: none;
          }

          .ud-cta-art svg + svg {
            display: block;
            height: 110px;
          }

          .ud-footer-cta {
            padding-bottom: 56px;
          }
        }

        @media (min-width: 601px) and (max-width: 960px) {
          .ud-cta-art svg + svg {
            height: 145px;
          }

          .ud-footer-cta {
            padding-bottom: 76px;
          }
        }

        @media (max-width: 767px) {
          .ud-footer-cta {
            border-radius: 1.75rem;
          }

          .ud-cta-content {
            padding: 2.5rem 1.5rem;
          }

          .ud-cta-eyebrow {
            font-size: 0.75rem;
          }

          .ud-cta-description {
            font-size: 1rem;
            margin-bottom: 2rem;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ud-cta-button {
            transition: none;
          }
        }
      `}</style>

      <section
        className="ud-footer-cta"
        aria-labelledby={titleId}
      >
        <DottedWave />

        <div className="ud-cta-content">
          <p className="ud-cta-eyebrow">
            Open Protocol · Sepolia Testnet
          </p>

          <h2 id={titleId} className="ud-cta-title">
            Ready to swap on UNIDEX
          </h2>

          <p className="ud-cta-description">
            Claim free test tokens from the faucet, route multi-hop
            trades across live pools, or read the full contract suite
            on GitHub.
          </p>

          <div className="ud-cta-actions">
            <button
              type="button"
              onClick={onOpenSwap}
              className="ud-cta-button ud-cta-primary"
            >
              Open Swap App
              <ArrowUpRight
                size={17}
                weight="bold"
                aria-hidden
              />
            </button>

            <Link
              to="/faucet"
              className="ud-cta-button ud-cta-secondary"
            >
              Get Test Tokens
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
