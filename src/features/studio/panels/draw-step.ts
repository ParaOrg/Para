/**
 * The two steps of drawing a route: its line, with the points list, then its details, which the
 * save reads. Next and Done go from the first to the second.
 */
export type DrawStep = 'drawing' | 'details';
