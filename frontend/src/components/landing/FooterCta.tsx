/**
 * The footer's call to action: a light card with an animated dotted wave along its bottom, a
 * headline and two buttons. Supplied as-is, then: the headline's wording ("Ready to swap on
 * UNIDEX"), no eyebrow or copy line, a white-to-soft-pink background, an edge that fades in from
 * nothing at the top, and sizes that follow the screen height so it fits one screen with the footer.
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
          /* the card may be stretched to fill the closing screen: keep its content centred */
          display: flex;
          flex-direction: column;
          justify-content: center;
          /* white at the top, slowly fading to soft pink at the bottom */
          background: linear-gradient(180deg, #ffffff 0%, #fff7fa 35%, #ffeef5 70%, #ffe4ef 100%);
          border-radius: 2.25rem;
          color: #2a0c1b;
          box-shadow: 0 18px 40px -30px #92225d30;
        }

        /* the card's edge: invisible at the top, growing in towards the bottom, so the card
           emerges from the page instead of being outlined against it */
        .ud-footer-cta::before {
          content: '';
          position: absolute;
          inset: 0;
          z-index: 1;
          border-radius: inherit;
          padding: 1px;
          background: linear-gradient(180deg, rgba(245, 211, 228, 0) 0%, rgba(245, 211, 228, 0.35) 40%, #f2c6dc 100%);
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
          pointer-events: none;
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
          /* sized from the screen's height too, so the card and the site footer fit one screen */
          padding: clamp(2rem, 6.5dvh, 4rem) 4rem;
        }


        .ud-cta-title {
          margin: 0 0 clamp(1.25rem, 3.5dvh, 2.25rem);
          color: #2a0c1b;
          font-family: "Inter Tight", sans-serif;
          font-size: clamp(2.2rem, min(4.6vw, 7dvh), 4.25rem);
          font-weight: 700;
          line-height: 0.95;
          letter-spacing: -0.05em;
        }


        /* the wordmark's U, in the site's accent like the header and footer logos */
        .ud-cta-accent {
          color: var(--primary, #bd1f6e);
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
          <h2 id={titleId} className="ud-cta-title">
            Ready to swap on <span className="ud-cta-accent">U</span>NIDEX
          </h2>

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
