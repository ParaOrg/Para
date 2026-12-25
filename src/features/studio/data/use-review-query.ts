import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { refreshDraftBase } from './draft-base';
import { listDrafts, putBack, takeDown } from './drafts';
import { osmRouteLinkKeys } from './osm-route-link-keys';
import { retryBoxesLeft } from './place-publish';
import { fetchPublicationState, type PublicationSubject } from './publication';
import { runReviewCommand, type ReviewCommand } from './review-commands';
import { reviewKeys } from './review-keys';
import { reviewPlaceNames } from './review-names';
import type { DraftRow } from './review-schema';
import { hear } from './unavailable-recordings';

/** Every draft. `isEnabled` false reads nothing: studio search signed out has no drafts to show. */
export function useReviewQuery({ isEnabled = true }: { isEnabled?: boolean } = {}) {
  return useQuery({ queryKey: reviewKeys.drafts(), queryFn: listDrafts, enabled: isEnabled });
}

/** Publishes or discards a draft; what a publish learns of the recordings it came from is kept. */
export function useReviewCommand() {
  const client = useQueryClient();
  return useCallback(
    (command: ReviewCommand) => hear(client, (tell) => runReviewCommand(command, tell)),
    [client],
  );
}

export function useReviewMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: useReviewCommand(),
    // Even a refusal may mean another editor acted or our earlier answer was lost. An approval
    // can put a linked route on the map: the OSM routes page's In Para reads again too.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: reviewKeys.all }),
        client.invalidateQueries({ queryKey: osmRouteLinkKeys.all }),
      ]),
  });
}

/** Try again on the boxes a publish left at their place (useBoxesLeft); the drafts are read again. */
export function useRetryBoxesLeftMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: retryBoxesLeft,
    onSettled: () => client.invalidateQueries({ queryKey: reviewKeys.all }),
  });
}

/** Keep my draft: the stale draft moved onto the approved revision now (draft-base.ts). */
export function useKeepDraftMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kept, revision }: { kept: DraftRow; revision: number }) =>
      refreshDraftBase(kept, revision),
    onSettled: () => client.invalidateQueries({ queryKey: reviewKeys.all }),
  });
}

/** Take down an approved route or place, or put a taken-down one back; the lists read again. */
export function useSubjectStatusMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (subject: PublicationSubject) =>
      subject.status === 'approved'
        ? takeDown(subject.kind, subject.id)
        : putBack(subject.kind, subject.id),
    // A route taken down or put back leaves or rejoins In Para on the OSM routes page.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: reviewKeys.all }),
        client.invalidateQueries({ queryKey: osmRouteLinkKeys.all }),
      ]),
  });
}

export function usePublicationQuery() {
  return useQuery({ queryKey: reviewKeys.publication(), queryFn: fetchPublicationState });
}

export function useReviewNames(drafts: DraftRow[]) {
  const publication = usePublicationQuery();
  const subjects = publication.data?.subjects;
  return useMemo(() => reviewPlaceNames(drafts, subjects ?? []), [drafts, subjects]);
}
