export const signboardLibraryKeys = {
  /** Every signboard with its hotspots: what a save makes stale. */
  all: ['studio-signboard-library'] as const,
  /** The changes to the boards of a route's directions still on their way: mutations, not a read. */
  changesOf: (routeId: string) => ['studio-signboard-change', routeId] as const,
};
