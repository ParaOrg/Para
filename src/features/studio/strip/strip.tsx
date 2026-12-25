import { useId, type ReactNode } from 'react';

interface StripProps {
  title: string;
  /** Beside the title: what the strip holds, in a few words. */
  summary: string;
  children: ReactNode;
}

/** A line from its start to its end, laid out flat along the map's foot (5457:8892). */
export function Strip({ title, summary, children }: StripProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 bg-bg-surface font-sn-pro select-none"
    >
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id={headingId} className="text-base/6 font-bold text-text-primary">
          {title}
        </h2>
        <p className="text-sm/5 text-text-tertiary">{summary}</p>
      </div>
      {children}
    </section>
  );
}
