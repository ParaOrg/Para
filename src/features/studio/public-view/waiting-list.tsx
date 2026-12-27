import { useId, type ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { byEffect, publishedWords } from './published-words';
import { WaitingRow } from './waiting-row';
import { BusySpinner } from '../common/busy-spinner';
import { PanelEmpty } from '../common/panel-empty';
import { StudioIcon } from '../common/studio-icon';
import type { PublicationSubject } from '../data/publication';

export type WaitingListState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'ready'; publishedAt: string; subjects: PublicationSubject[] };

interface WaitingListProps {
  state: WaitingListState;
  /** The one shown on the map, by `waitingKey`. */
  chosen: string | null;
  onChoose: (subject: PublicationSubject) => void;
  /** What there is to say about the chosen one, under it. */
  chosenNote?: ReactNode;
}

/** A route and a hotspot may share an id. */
export const waitingKey = ({ kind, id }: Pick<PublicationSubject, 'kind' | 'id'>): string =>
  `${kind}:${id}`;

/** What approved, taken-down or put-back changes have not reached the published map yet. */
export function WaitingList({ state, chosen, onChoose, chosenNote }: WaitingListProps) {
  if (state.status === 'loading')
    return (
      <p role="status" className="flex items-center gap-2 text-sm/5 text-para-text-secondary">
        <span aria-hidden className="size-4 *:size-full">
          <BusySpinner />
        </span>
        Checking what is waiting…
      </p>
    );
  if (state.status === 'error')
    return (
      <PanelEmpty
        icon={<AlertCircleIcon />}
        tone="danger"
        title="The waiting list could not be read"
        detail="Check your connection and try again."
        action={{ label: 'Try again', onPress: state.onRetry }}
      />
    );
  if (state.subjects.length === 0)
    return (
      <PanelEmpty
        icon={<StudioIcon sign="passed" />}
        title="Nothing is waiting"
        detail="The published map is up to date."
      />
    );
  const { reaching, leaving } = byEffect(state.subjects);
  const group = { chosen, onChoose, chosenNote };
  return (
    <>
      <p className="text-sm/5 text-para-text-secondary">
        Changes since the map published on{' '}
        <time dateTime={state.publishedAt}>{publishedWords(state.publishedAt)}</time>.
      </p>
      <WaitingGroup title="Reaches the map" subjects={reaching} {...group} />
      <WaitingGroup title="Leaves the map" subjects={leaving} {...group} />
    </>
  );
}

interface WaitingGroupProps extends Pick<WaitingListProps, 'chosen' | 'onChoose' | 'chosenNote'> {
  title: string;
  subjects: PublicationSubject[];
}

function WaitingGroup({ title, subjects, chosen, onChoose, chosenNote }: WaitingGroupProps) {
  const headingId = useId();
  if (subjects.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 id={headingId} className="text-sm/5 font-semibold">
        {title} · {subjects.length}
      </h3>
      <ul aria-labelledby={headingId} className="flex flex-col gap-1">
        {subjects.map((subject) => (
          <WaitingRow
            key={waitingKey(subject)}
            subject={subject}
            isChosen={waitingKey(subject) === chosen}
            onPress={() => onChoose(subject)}
          >
            {chosenNote}
          </WaitingRow>
        ))}
      </ul>
    </section>
  );
}
