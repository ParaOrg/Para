/*
 * What the map's Overview tool takes the camera to when what is open is drawn by a part of the
 * studio the map's own cards know nothing of: a contributor's recording. One at a time.
 */
let own: (() => void) | null = null;

/** Takes the Overview tool's press until the returned function is called. */
export function setOwnOverview(go: () => void): () => void {
  own = go;
  return () => {
    if (own === go) own = null;
  };
}

/** The press as such a part answers it; null when none is open. */
export const ownOverview = (): (() => void) | null => own;
