import { useEffect, useState } from 'react';

import type { SaveToast } from './save-toasts';
import { DRAFTED } from '../data/draft-save';
import { reviewMessage } from '../data/review-commands';
import { subscribePublishUnanswered } from '../data/review-events';

/** What the toast says once a route is unpublished. */
const UNPUBLISHED = 'Unpublished. It leaves the public map at the next publish.';

interface UseSaveFlowOptions {
  /** Whether a line or an area is being drawn: a save panel belongs to one. */
  isDrawing: boolean;
  /** A reset link's problem, read once on arrival: the first toast, if any. */
  recoveryError: string | null;
  /** Ends the drawing that was saved. */
  cancelDrawing: () => void;
  /** Reads the saved routes again, once a publish has changed them. */
  reloadRoutes: () => unknown;
  /** Reads the saved hotspots again, once a publish has changed them. */
  reloadHotspots: () => unknown;
}

/**
 * The workshop's save: whether a save panel is open, and the toast, one at a
 * time, the newest: a save's, or a problem. A save closes its panel, ends the
 * drawing, reads what it changed again and says so.
 */
export function useSaveFlow({
  isDrawing,
  recoveryError,
  cancelDrawing,
  reloadRoutes,
  reloadHotspots,
}: UseSaveFlowOptions) {
  const [isSaving, setIsSaving] = useState(false);
  // A drawing that ends with its panel open takes the panel with it, or the
  // next drawing would open on a save form with no points.
  if (isSaving && !isDrawing) setIsSaving(false);
  // A rejected reset link (expired, already used) is the first toast: just a
  // notice, since the user is plainly signed out and can ask for another. The
  // link is read once, on arrival, so its error is known before this mounts
  // and never comes later.
  const [toast, setToast] = useState<SaveToast | null>(() =>
    recoveryError ? { text: `Reset link problem: ${recoveryError}` } : null,
  );
  const setNotice = (text: string | null) => setToast(text === null ? null : { text });

  // A publish with no answer, from a form or a card, leaves it open and may have changed the map.
  useEffect(
    () =>
      subscribePublishUnanswered(() => {
        void reloadRoutes();
        void reloadHotspots();
      }),
    [reloadRoutes, reloadHotspots],
  );

  // A save is a draft, so nothing on the map is read again.
  const onDrafted = () => {
    setIsSaving(false);
    cancelDrawing();
    setNotice(DRAFTED);
  };

  // A draft published: the map's own rows changed, so both are read again.
  const onPublished = () => {
    setIsSaving(false);
    cancelDrawing();
    void reloadRoutes();
    void reloadHotspots();
    setNotice(reviewMessage({ code: 'approved' }));
  };

  // A route unpublished: it leaves the map, so both are read again.
  const onUnpublished = () => {
    setIsSaving(false);
    cancelDrawing();
    void reloadRoutes();
    void reloadHotspots();
    setNotice(UNPUBLISHED);
  };

  // A draft discarded: what is published is unchanged, so nothing on the map is read again.
  const onDiscarded = (said: string) => {
    setIsSaving(false);
    cancelDrawing();
    setNotice(said);
  };

  return {
    isSaving,
    setIsSaving,
    toast,
    setToast,
    setNotice,
    onDrafted,
    onPublished,
    onUnpublished,
    onDiscarded,
  };
}
