import { useId, type ReactNode } from 'react';

interface StripProps {
  title: string;
  /** At the title's right: what the strip holds, or how it is used, in a few words. */
  summary?: string;
  children: ReactNode;
}

/** A line from its start to its end, laid out flat along the map's foot (the studio's Figma, J4). */
export function Strip({ title, summary, children }: StripProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col font-sn-pro select-none">
      <div className="flex items-baseline justify-between gap-3 text-sm/5">
        <h2 id={headingId} className="shrink-0 font-semibold text-para-text-primary">
          {title}
        </h2>
        {summary && <p className="min-w-0 truncate text-para-text-secondary">{summary}</p>}
      </div>
      {children}
    </section>
  );
}
