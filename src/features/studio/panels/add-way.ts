/** How a route's undrawn direction is added: drawn by hand, or from a line picked. */
export type AddWay = 'draw' | 'osm' | 'old-para';

/** The ways to add it, in their order. */
export const ADD_WAY_CHOICES = [
  { id: 'draw', label: 'Draw the return trip' },
  { id: 'osm', label: 'Start from an OSM route' },
  { id: 'old-para', label: 'Start from an old Para route' },
] as const satisfies readonly { id: AddWay; label: string }[];
