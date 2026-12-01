import { InformationIcon } from '@/shared/ui/route-icons';

import { formatDay, manilaDayOfTimestamp } from './osm-dates';

interface OsmPageHeaderProps {
  /** When the extract was taken; null while the index is not here. */
  extractAt: string | null;
}

/** "OSM routes", the line under it, and the data's age, "OSM data of 24 Nov 2026" (answer 7). */
export function OsmPageHeader({ extractAt }: OsmPageHeaderProps) {
  return (
    <div className="flex items-end gap-4">
      <div className="flex flex-1 flex-col gap-1">
        <h1 className="text-2xl/8 font-bold text-content-primary">OSM routes</h1>
        <p className="text-sm/5 text-content-tertiary">
          Routes mapped on OpenStreetMap in Metro Manila. Find one, check it, and start a Para route
          from it.
        </p>
      </div>
      {extractAt && (
        <p className="flex items-center gap-1.5 text-xs/4 text-content-tertiary">
          <span aria-hidden className="size-4 *:size-full">
            <InformationIcon />
          </span>
          OSM data of {formatDay(manilaDayOfTimestamp(extractAt))}
        </p>
      )}
    </div>
  );
}
