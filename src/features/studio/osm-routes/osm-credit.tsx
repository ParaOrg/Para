import { cn } from '@/shared/utils/cn';

import { formatDay, manilaDayOfTimestamp } from './osm-dates';

interface OsmCreditProps {
  /** When the extract was taken (the files' extract_at); null leaves it out. */
  extractAt?: string | null;
  /** Under a table, or the smaller one at a panel's foot. */
  size?: 'page' | 'panel';
}

/** "OSM data of 24 Nov 2026 · © OpenStreetMap contributors, ODbL": the licence asks for it. */
export function OsmCredit({ extractAt = null, size = 'page' }: OsmCreditProps) {
  return (
    <p className={cn('text-para-text-secondary', size === 'page' ? 'text-sm/5' : 'text-xs/4')}>
      {extractAt && `OSM data of ${formatDay(manilaDayOfTimestamp(extractAt))} · `}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="hover:underline"
      >
        © OpenStreetMap contributors, ODbL
      </a>
    </p>
  );
}
