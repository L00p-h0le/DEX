/**
 * A landing section's heading: a small mono eyebrow in the accent colour over a large display
 * headline. `data-reveal-section` lets the scroll story (story.ts) raise it in once it scrolls into
 * view.
 */
export function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div data-reveal-section className="mb-8 md:mb-10">
      <p data-reveal="eyebrow" className="m-0 mb-3 font-mono text-xs sm:text-sm tracking-[0.04em] text-primary">
        {eyebrow}
      </p>
      <h2 id={id} data-reveal="title" className="m-0 max-w-[16ch] font-display font-bold text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[0.95] tracking-[-0.05em] text-ink">
        {title}
      </h2>
    </div>
  );
}
