import type { Boundary } from '@/features/routes/search/use-area-boundary';

/** What is said of an area's outline once it is asked for: that it shows, or that it did not load. */
export function boundaryWords(boundary: Boundary | null): string {
  if (!boundary) return '';
  const whose = `${boundary.area.name}’s boundary`;
  return boundary.outline === 'failed' ? `${whose} didn’t load.` : `Showing ${whose}.`;
}
