import { formatDay, manilaDayOfTimestamp } from './osm-dates';

interface OsmPageHeaderProps {
  /** When the extract was taken; null while the index is not here. */
  extractAt: string | null;
}

/**
 * The page's title, the line under it, and the data's age, "OSM data of 24 Nov 2026" (Figma 71:9).
 * A phone keeps the title for a screen reader alone: the bar over it says it, and the footer has
 * the date. The focus stays on the switch that opened the page.
 */
export function OsmPageHeader({ extractAt }: OsmPageHeaderProps) {
  return (
    <div className="flex items-end gap-4 max-sm:sr-only">
      <div className="flex flex-1 flex-col gap-1">
        <h1 className="text-2xl/8 font-bold text-para-text-primary">OSM routes</h1>
        <p className="text-sm/5 text-para-text-secondary">
          Routes mapped on OpenStreetMap. Find one, check it, and start a Para route from it.
        </p>
      </div>
      {extractAt && (
        <p className="text-sm/5 text-para-text-secondary">
          OSM data of {formatDay(manilaDayOfTimestamp(extractAt))}
        </p>
      )}
    </div>
  );
}
