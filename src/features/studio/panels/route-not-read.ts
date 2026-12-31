interface RouteReads {
  /** The map's routes (useSavedRoutes). */
  saved: { loading: boolean; error: string | null };
  /** The drafts (useDraftOnly). */
  draftOnly: { isRead: boolean; isReading: boolean; hasFailed: boolean };
}

/**
 * Why a drawing for a route that is not among those read can't be saved yet: saved now, it would
 * become a new route. A drawing kept over a reload is back before its route is. Null once all is
 * read and the route is still not there: it was deleted, and the line can be saved as a new one.
 */
export function routeNotRead({ saved, draftOnly }: RouteReads): string | null {
  if (saved.loading || draftOnly.isReading) return 'Reading the route this line is for…';
  if (saved.error !== null || draftOnly.hasFailed)
    return 'Couldn’t read the route this line is for. Your drawing is kept: reload the page to try again.';
  return draftOnly.isRead ? null : 'Reading the route this line is for…';
}

/**
 * Why no route line can be saved yet: a line is linked to the hotspots it passes as it is saved, so
 * saved before they are read it would have no stops. Null once they have been read.
 */
export function hotspotsNotRead(hotspots: {
  isRead: boolean;
  error: string | null;
}): string | null {
  if (hotspots.isRead) return null;
  return hotspots.error === null
    ? 'Reading the hintuans on the map…'
    : 'Couldn’t read the hintuans on the map. Your drawing is kept: reload the page to try again.';
}
