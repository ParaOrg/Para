import { InformationIcon } from '@/shared/ui/route-icons';

import { formatDay, manilaDayOfTimestamp } from './osm-dates';

interface OsmPageHeaderProps {
  /** When the extract was taken; null while the index is not here. */
  extractAt: string | null;
}

/**
 * The table's own header, under the studio's switch: "OSM routes", the line under it, and the
 * data's age, "OSM data of 24 Nov 2026". The focus stays on the switch that opened the page.
 */
export function OsmPageHeader({ extractAt }: OsmPageHeaderProps) {
  return (
    <div className="flex items-end gap-4">
      <div className="flex flex-1 flex-col gap-1">
        <h1 className="text-2xl/8 font-bold text-text-primary">OSM routes</h1>
        <p className="text-sm/5 text-text-secondary">
          Routes mapped on OpenStreetMap. Find one, check it, and start a Para route from it.
        </p>
      </div>
      {extractAt && (
        <p className="flex items-center gap-1.5 text-xs/4 text-text-secondary">
          <span aria-hidden className="size-4 *:size-full">
            <InformationIcon />
          </span>
          OSM data of {formatDay(manilaDayOfTimestamp(extractAt))}
        </p>
      )}
    </div>
  );
}
