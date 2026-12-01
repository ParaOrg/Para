import { formatDay, manilaDayOfTimestamp } from './osm-dates';

interface OsmCreditProps {
  /** When the extract was taken (the files' extract_at); null while it is not known. */
  extractAt: string | null;
}

/** "OSM data of 24 Nov 2026 · © OpenStreetMap contributors, ODbL": the licence asks for it. */
export function OsmCredit({ extractAt }: OsmCreditProps) {
  return (
    <p className="text-xs/4 text-content-quaternary">
      {extractAt && `OSM data of ${formatDay(manilaDayOfTimestamp(extractAt))} · `}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="text-parabrand-800 underline"
      >
        © OpenStreetMap contributors, ODbL
      </a>
    </p>
  );
}
