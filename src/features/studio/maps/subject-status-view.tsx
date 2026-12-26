import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { SearchListHeading } from './search-list-heading';
import { SearchLookingLine } from './search-looking-line';
import { SearchNotice } from './search-notice';
import { SearchTile, type SearchTileKind } from './search-tile';
import type { PublicationSubject } from '../data/publication';

/** Where the list stands: too little typed, reading, the read failed, or read. */
export type SubjectStatusState = 'idle' | 'reading' | 'failed' | 'ready';

interface SubjectStatusViewProps {
  state: SubjectStatusState;
  /** The routes and places whose name holds what is typed, read. */
  matches: readonly PublicationSubject[];
  tileKindOf: (subject: PublicationSubject) => SearchTileKind;
  /** What the last Take down or Put back did, in the editor's words. */
  notice: string | null;
  onPress: (subject: PublicationSubject) => void;
  onRetry: () => void;
}

/**
 * The look of the studio search's Take down and Put back (SubjectStatusList; Figma 65:1781): under
 * the results, a line between them. The notice is spoken from a status region that stays mounted,
 * so a screen reader hears it change.
 */
export function SubjectStatusView({
  state,
  matches,
  tileKindOf,
  notice,
  onPress,
  onRetry,
}: SubjectStatusViewProps) {
  let body: ReactNode = null;
  if (state === 'reading') body = <SearchLookingLine role="status" text="Reading their state…" />;
  else if (state === 'failed')
    body = (
      <SearchNotice
        role="alert"
        text="Couldn’t read the routes and places to take down."
        onRetry={onRetry}
      />
    );
  else if (state === 'ready' && matches.length > 0)
    body = (
      <ul aria-label="Routes and places to take down or put back" className="flex flex-col gap-1">
        {matches.map((subject) => (
          <li
            key={`${subject.kind}:${subject.id}`}
            className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-1.5"
          >
            <SearchTile kind={tileKindOf(subject)} />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="text-base/6 font-medium wrap-anywhere text-para-text-primary">
                {subject.label}
              </p>
              <p className="text-sm/5 text-para-text-secondary">
                {subject.status === 'approved' ? 'On the public map' : 'Taken down'}
              </p>
            </div>
            <Button
              variant="secondary"
              size="small"
              label={subject.status === 'approved' ? 'Take down' : 'Put back'}
              onClick={() => onPress(subject)}
            />
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <p role="status" className="sr-only">
        {notice}
      </p>
      {(body || notice) && (
        <section className="mt-1 flex flex-col gap-1 border-t border-para-border-default pt-1">
          <SearchListHeading as="h3" title="Take down or put back" />
          {body}
          {notice && (
            <div aria-hidden>
              <SearchNotice tone="done" text={notice} />
            </div>
          )}
        </section>
      )}
    </>
  );
}
