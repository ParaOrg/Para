import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { DirectionDrawing, DirectionRow } from '@/features/routes/model/routes';

import { isAnothersDraft } from './draft-lock';
import { draftOf } from './drafts';
import { drawnPartsOf } from './drawn-parts';
import { withDrawing } from './live';
import { reviewKeys } from './review-keys';
import type { DraftRow } from './review-schema';
import { routeStateFromDraft } from './route-draft-state';
import { useStudioSession } from '../auth/use-studio-session';

/** What is stored of a line drawn for no direction yet: nothing. */
const NOTHING_STORED: ReturnType<typeof drawnPartsOf> = { controlPoints: [], segments: [] };

/**
 * A direction's points and stretches as they are stored now: the editor's own draft's, read under
 * the key Approve takes the draft from, so the line compared is the one it would publish; else the
 * approved row's. Null until they are read, or when they cannot be.
 */
export function useStoredDrawing(
  direction: DirectionRow | null,
): ReturnType<typeof drawnPartsOf> | null {
  const userId = useStudioSession()?.user.id ?? null;
  const routeId = direction?.routeId ?? '';
  const directionId = direction?.id ?? '';
  // One reference while the direction is the same: a new one parses the whole draft again.
  const ownParts = useCallback(
    (draft: DraftRow | null) => {
      if (!draft || (userId !== null && isAnothersDraft(draft, userId))) return null;
      const drafted = routeStateFromDraft(draft).directions.find((d) => d.id === directionId);
      return drafted ? drawnPartsOf(drafted) : null;
    },
    [directionId, userId],
  );
  const drafted = useQuery({
    queryKey: reviewKeys.draftOf('route', routeId),
    queryFn: () => draftOf('route', routeId),
    select: ownParts,
    enabled: direction !== null,
  });
  const approved = useQuery({
    queryKey: reviewKeys.approvedDrawingOf(directionId),
    queryFn: direction ? () => withDrawing(direction) : skipToken,
    enabled: drafted.data === null,
    // Edit route read it at the press: only a page reloaded has it to read.
    staleTime: Infinity,
  });
  if (!direction) return NOTHING_STORED;
  return drafted.data === null ? (approved.data ?? null) : (drafted.data ?? null);
}

/** Reads a direction's approved drawing for Edit route through the cache, fresh at the press. */
export function useReadApprovedDrawing() {
  const client = useQueryClient();
  return (v: DirectionRow): Promise<DirectionDrawing> =>
    client.fetchQuery({
      queryKey: reviewKeys.approvedDrawingOf(v.id),
      queryFn: () => withDrawing(v),
      staleTime: 0,
    });
}
