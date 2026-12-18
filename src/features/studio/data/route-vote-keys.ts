export const routeVoteKeys = {
  all: ['studio-route-votes'] as const,
  /** One route's votes, counted by answer. */
  counts: (routeId: string) => [...routeVoteKeys.all, 'counts', routeId] as const,
};
