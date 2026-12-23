import { useEffect, useState } from 'react';

import type { SaveToast } from './save-toasts';
import { DRAFTED } from '../data/draft-save';
import { reviewMessage } from '../data/review-commands';
import { subscribeBoxesLeft } from '../data/review-events';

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
  const [said, setSaid] = useState<SaveToast | null>(() =>
    recoveryError ? { text: `Reset link problem: ${recoveryError}` } : null,
  );
  // What the last hotspot published left to do at its place (place-publish.ts), heard before the
  // press that published it settles, on whichever card or panel it was: said after its notice.
  const [boxesLeft, setBoxesLeft] = useState<string | null>(null);
  useEffect(
    () =>
      subscribeBoxesLeft((message) => {
        setBoxesLeft(message);
        if (message !== null) setSaid(null);
      }),
    [],
  );
  const toast: SaveToast | null =
    boxesLeft === null ? said : { text: said ? `${said.text} ${boxesLeft}` : boxesLeft };
  // A newer notice, or a dismissal, takes what was left with it.
  const setToast = (next: SaveToast | null) => {
    setBoxesLeft(null);
    setSaid(next);
  };
  const setNotice = (text: string | null) => setToast(text === null ? null : { text });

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
    setSaid({ text: reviewMessage({ code: 'approved' }) });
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
  const onDiscarded = () => {
    setIsSaving(false);
    cancelDrawing();
    setNotice(reviewMessage({ code: 'discarded' }));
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
