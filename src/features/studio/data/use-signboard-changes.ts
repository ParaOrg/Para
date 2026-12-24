import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';

import type { DirectionRow } from '@/features/routes/model/routes';

import { changeSignboards } from './change-signboards';
import { reviewKeys } from './review-keys';
import { signboardLibraryKeys } from './signboard-library-keys';
import type { SignboardListChange } from './signboard-list-change';

interface DirectionChange {
  direction: Pick<DirectionRow, 'id' | 'routeId'>;
  change: SignboardListChange;
}

const isDirectionChange = (value: unknown): value is DirectionChange =>
  typeof value === 'object' && value !== null && 'direction' in value && 'change' in value;

/**
 * Changes to a direction's boards, saved to its route's draft one after another: each save sends
 * the whole route, so two at once would each drop the other's. `pending` are those not in the
 * draft as last read, oldest first: what is on show is that draft with them made. One that fails
 * leaves `pending`, and `onRefused` hears why.
 */
export function useSignboardChanges(
  direction: Pick<DirectionRow, 'id' | 'routeId'>,
  onRefused: (refused: DirectionChange, error: Error) => void,
) {
  const client = useQueryClient();
  const { routeId } = direction;
  const { mutate } = useMutation({
    mutationKey: signboardLibraryKeys.changesOf(routeId),
    scope: { id: signboardLibraryKeys.changesOf(routeId).join() },
    // Offline, a change is refused and said, rather than kept waiting with its switch looking done.
    networkMode: 'always',
    mutationFn: (asked: DirectionChange) => changeSignboards(asked.direction, asked.change),
    onError: (error, asked) => onRefused(asked, error),
    onSettled: () => {
      // The drafts drawn on the map: a first change makes one.
      void client.invalidateQueries({ queryKey: reviewKeys.drafts() });
      // Waited for: the change stays pending until the draft read holds it.
      return client.invalidateQueries({ queryKey: reviewKeys.draftOf('route', routeId) });
    },
  });
  const pending = useMutationState({
    filters: { mutationKey: signboardLibraryKeys.changesOf(routeId), status: 'pending' },
    select: (mutation) => mutation.state.variables,
  })
    .filter(isDirectionChange)
    .filter((asked) => asked.direction.id === direction.id)
    .map((asked) => asked.change);
  return {
    pending,
    change: (change: SignboardListChange) =>
      mutate({ direction: { id: direction.id, routeId }, change }),
  };
}
