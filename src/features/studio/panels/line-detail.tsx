import { useId, type ReactNode } from 'react';

import { kmWords } from '../common/direction-words';

/**
 * What a form shows: a draft stored for it, what commuters get at the next publish, or a line or
 * change not saved anywhere yet.
 */
export type LineStatus = 'draft' | 'published' | 'unsaved';

/** What a fact not known yet reads, as Figma draws it. */
const UNKNOWN = '--';

interface LineDetailProps {
  points: number;
  metres: number;
  status: LineStatus;
  /** Who last saved it, by name; null until it is known. */
  author?: string | null;
  /** When it was last published, as the sidebar says a date; null until it is known. */
  datePublished?: string | null;
  /** When it was last saved, as the sidebar says a date; null until it is known. */
  lastEdited?: string | null;
}

/**
 * A saved route's Line detail (the studio's Figma, E1): the line's points and length, who last
 * saved it, when it was published and, published, when it was last edited.
 */
export function LineDetail({
  points,
  metres,
  status,
  author = null,
  datePublished = null,
  lastEdited = null,
}: LineDetailProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex shrink-0 flex-col gap-2">
      <h3 id={headingId} className="text-base/6 font-bold text-para-text-primary">
        Line detail
      </h3>
      <dl data-testid="line-detail" className="flex flex-col gap-2 text-sm/5">
        <Fact term="Points">{points}</Fact>
        <Fact term="Distance">{kmWords(metres)}</Fact>
        <Fact term="Author">{author ?? UNKNOWN}</Fact>
        <Fact term="Date published">{datePublished ?? UNKNOWN}</Fact>
        {status === 'published' && <Fact term="Last edited">{lastEdited ?? UNKNOWN}</Fact>}
      </dl>
    </section>
  );
}

/** One row of Line detail: its name, 140 across, and its value. */
function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-start">
      <dt className="w-35 shrink-0 text-para-text-secondary">{term}</dt>
      <dd className="min-w-0 flex-1 text-para-text-primary">{children}</dd>
    </div>
  );
}
