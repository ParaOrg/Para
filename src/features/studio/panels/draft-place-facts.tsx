import { useState } from 'react';

import type { HotspotKind } from '@/features/routes/model/hotspots';

import { KIND_WORD } from './place-summary';
import { agoWords } from '../common/ago-words';
import type { DraftRow } from '../data/review-schema';

interface DraftPlaceFactsProps {
  draft: DraftRow;
  kind: HotspotKind;
  /** The editor's own to change: it says so, and one that is not is said over it. */
  isOwn: boolean;
}

/** What a place that is a draft only is, a line each (Figma I3). */
export function DraftPlaceFacts({ draft, kind, isOwn }: DraftPlaceFactsProps) {
  // As of when the card opened: it is read for a moment, not watched.
  const [now] = useState(Date.now);
  const ago = agoWords(draft.updated_at, now);
  const isYours = isOwn && draft.editor_id !== null;
  const facts = [
    { term: 'Kind', value: KIND_WORD[kind] },
    { term: 'Status', value: 'Draft, not published' },
    { term: 'Changed', value: ago && `${ago}${isYours ? ', by you' : ''}` },
  ];
  return (
    <dl className="flex flex-col gap-2 text-sm/5">
      {facts.map(
        ({ term, value }) =>
          value && (
            <div key={term} className="flex">
              <dt className="w-30 shrink-0 text-para-text-secondary">{term}</dt>
              <dd className="min-w-0 flex-1 font-medium">{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
