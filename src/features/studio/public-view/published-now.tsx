import type { Ref } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { ReloadIcon } from '@/shared/ui/route-icons';

import { publishedCounts, publishedWords, waitingWords } from './published-words';
import { WaitingLink } from './waiting-link';
import { BusyButton } from '../common/busy-button';
import { BusySpinner } from '../common/busy-spinner';
import { PanelEmpty } from '../common/panel-empty';
import { PanelNote } from '../common/panel-note';
import type { PublicationState } from '../data/publication';

export type PublishedNowState =
  | { status: 'loading' }
  /** The published map could not be read. */
  | { status: 'failed' }
  /** The map was read, and what waits for the next one was not. */
  | { status: 'unknown' }
  | { status: 'ready'; publication: PublicationState };

interface PublishedNowProps {
  state: PublishedNowState;
  isReloading: boolean;
  onReload: () => void;
  onOpenWaiting: () => void;
  waitingLinkRef?: Ref<HTMLButtonElement>;
}

/** What commuters have now (Figma 73:1172): since when, how much of it, and what waits for tonight. */
export function PublishedNow({
  state,
  isReloading,
  onReload,
  onOpenWaiting,
  waitingLinkRef,
}: PublishedNowProps) {
  if (state.status === 'loading')
    return (
      <p role="status" className="flex items-center gap-2 text-sm/5 text-para-text-secondary">
        <span aria-hidden className="size-4 *:size-full">
          <BusySpinner />
        </span>
        Loading the published map…
      </p>
    );
  if (state.status === 'failed')
    return (
      <PanelEmpty
        icon={<AlertCircleIcon />}
        tone="danger"
        title="Couldn’t load the published map"
        detail="Commuters may still see it. Check your connection, then try again."
        action={{ label: 'Try again', onPress: onReload }}
      />
    );
  const publication = state.status === 'ready' ? state.publication : null;
  return (
    <>
      <div className="flex flex-col gap-1 text-sm/5">
        {publication && (
          <p className="font-semibold">
            Published{' '}
            <time dateTime={publication.publishedAt}>
              {publishedWords(publication.publishedAt)}
            </time>
          </p>
        )}
        <p className="text-para-text-secondary">
          Drafts and unpublished approvals do not appear here.
        </p>
      </div>
      {publication && <PublishedCounts published={publication.published} />}
      <div className="grid">
        <BusyButton
          variant="secondary"
          label={isReloading ? 'Reloading…' : 'Reload published map'}
          firstIcon={<ReloadIcon />}
          isBusy={isReloading}
          onClick={isReloading ? undefined : onReload}
        />
      </div>
      <WhatWaits
        publication={publication}
        onReload={onReload}
        onOpenWaiting={onOpenWaiting}
        waitingLinkRef={waitingLinkRef}
      />
    </>
  );
}

interface WhatWaitsProps extends Pick<
  PublishedNowProps,
  'onReload' | 'onOpenWaiting' | 'waitingLinkRef'
> {
  /** Null when it could not be read. */
  publication: PublicationState | null;
}

function WhatWaits({ publication, onReload, onOpenWaiting, waitingLinkRef }: WhatWaitsProps) {
  if (!publication)
    return (
      <PanelNote tone="problem" action={{ label: 'Try again', onPress: onReload }}>
        The waiting list could not be read. Check your connection and try again.
      </PanelNote>
    );
  if (publication.waiting.length === 0)
    return (
      <PanelNote tone="passed">Nothing is waiting. The published map is up to date.</PanelNote>
    );
  return (
    <WaitingLink
      ref={waitingLinkRef}
      detail={waitingWords(publication.waiting)}
      onPress={onOpenWaiting}
    />
  );
}

function PublishedCounts({ published }: Pick<PublicationState, 'published'>) {
  return (
    <ul aria-label="On the published map" className="grid grid-cols-3 gap-2">
      {publishedCounts(published).map(({ count, label }) => (
        <li
          key={label}
          className="flex min-w-0 flex-col rounded-xl bg-para-surface-sunken px-3 py-2.5"
        >
          <span className="text-lg/6.5 font-bold">{count.toLocaleString('en-US')}</span>{' '}
          <span className="text-sm/5 text-para-text-secondary">{label}</span>
        </li>
      ))}
    </ul>
  );
}
