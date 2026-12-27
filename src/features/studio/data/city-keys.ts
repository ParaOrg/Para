export const cityKeys = {
  /** Every city, municipality and barangay with its box. */
  index: ['studio-cities', 'index'] as const,
  /** The outlines of these ones. */
  outlines: (areaIds: readonly string[]) => ['studio-cities', 'outlines', areaIds] as const,
};
