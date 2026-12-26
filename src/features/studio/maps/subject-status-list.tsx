import { useState } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';

import { hotspotIcon } from './search-row-facts';
import type { SearchTileKind } from './search-tile';
import { SubjectStatusDialog } from './subject-status-dialog';
import { SubjectStatusView, type SubjectStatusState } from './subject-status-view';
import type { PublicationSubject } from '../data/publication';
import { reviewMessage } from '../data/review-commands';
import { usePublicationQuery, useSubjectStatusMutation } from '../data/use-review-query';

/** How many routes and places a search lists: the search box is narrow, a name narrows it. */
const MAX_SHOWN = 5;

/** Said when a take down or put back did not reach the database, in place of the raw error. */
export const NOT_CHANGED = 'Couldn’t change it. Check your connection and try again.';

interface SubjectStatusListProps {
  /** What is typed in the studio's search. */
  query: string;
  /** The studio's hotspots: what a place's tile draws. One on no map draws a pin. */
  hotspots: readonly Hotspot[];
  /** Taken down or put back: the map's routes and places are read again. */
  onChanged: () => void;
}

/**
 * Under the studio's search: the approved and taken-down routes and places whose name holds what is
 * typed, each with Take down or Put back, asked first (SubjectStatusDialog). A taken-down route is
 * on no map, so this is where it is found again. Its look is SubjectStatusView's.
 */
export function SubjectStatusList({ query, hotspots, onChanged }: SubjectStatusListProps) {
  const publication = usePublicationQuery();
  const mutation = useSubjectStatusMutation();
  const [asked, setAsked] = useState<PublicationSubject | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const text = query.trim().toLowerCase();

  const ask = (subject: PublicationSubject | null) => {
    setAsked(subject);
    setProblem(null);
    if (subject) setNotice(null);
  };

  const handleAnswer = (subject: PublicationSubject) => {
    if (mutation.isPending) return;
    setProblem(null);
    mutation.mutateAsync(subject).then(
      (result) => {
        if (result.code === 'taken_down' || result.code === 'put_back') {
          ask(null);
          setNotice(reviewMessage(result));
          onChanged();
        } else
          setProblem(
            result.code === 'blocked'
              ? 'A route still ends here. Change or take down that route first.'
              : reviewMessage(result),
          );
      },
      () => setProblem(NOT_CHANGED),
    );
  };

  const tileKindOf = (subject: PublicationSubject): SearchTileKind => {
    if (subject.kind === 'route') return 'route';
    const hotspot = hotspots.find(({ id }) => id === subject.id);
    return hotspot ? hotspotIcon(hotspot) : 'place';
  };

  let state: SubjectStatusState = 'ready';
  if (text.length < 2) state = 'idle';
  else if (publication.isPending) state = 'reading';
  else if (publication.isError) state = 'failed';

  const matches =
    text.length < 2 || !publication.data
      ? []
      : publication.data.subjects
          .filter((subject) => subject.label.toLowerCase().includes(text))
          .slice(0, MAX_SHOWN);
  return (
    <>
      <SubjectStatusView
        state={state}
        matches={matches}
        tileKindOf={tileKindOf}
        notice={notice}
        onPress={ask}
        onRetry={() => void publication.refetch()}
      />
      {asked && (
        <SubjectStatusDialog
          subject={asked}
          isBusy={mutation.isPending}
          problem={problem}
          onAnswer={() => handleAnswer(asked)}
          onCancel={() => ask(null)}
        />
      )}
    </>
  );
}
