export const osmRouteLinkKeys = {
  /** Every read of the links: what a new link makes stale. */
  all: ['studio-osm-route-links'] as const,
  /** Which Para routes each OSM relation is drawn as (the OSM routes page). */
  drawn: () => [...osmRouteLinkKeys.all, 'drawn'] as const,
};
