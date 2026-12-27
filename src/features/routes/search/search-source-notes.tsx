import { osmCreditWords, type SearchRow } from './search-rows';
import type { SpotSource } from './spot-source';
import type { AreaSource } from './use-areas';
import type { LandmarksState } from './use-landmarks';

interface SearchSourceNotesProps {
  /** The rows listed: the credits are for the sources they come from. */
  rows: readonly SearchRow[];
  /** Whether the landmarks are in, on their way or failed. */
  landmarks: LandmarksState;
  /** The caller's areas, as they load. */
  areas?: AreaSource;
  /** The caller's spots, as they load, and the credit for those listed. */
  spots?: SpotSource;
  onRetry: () => void;
}

/** A line saying a source is still coming, or failed with a way to try again. */
function RetryLine({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <p className="flex items-baseline gap-2 px-4 py-2 text-sm text-content-secondary">
      {text}
      <button
        type="button"
        onClick={onRetry}
        className="font-semibold text-content-primary underline"
      >
        Try again
      </button>
    </p>
  );
}

/**
 * Under place search's rows: a line for each source still loading or failed (a failed one with
 * Try again), then the OpenStreetMap credit while a landmark or an area is listed (the landmark
 * file's and the area index's are the same words), and the spots' own credit for those listed.
 */
export function SearchSourceNotes({
  rows,
  landmarks,
  areas,
  spots,
  onRetry,
}: SearchSourceNotesProps) {
  const osmCredit = osmCreditWords(
    landmarks.status === 'ready' && rows.some((row) => row.type === 'landmark'),
    rows.some((row) => row.type === 'area'),
  );
  const osmAttribution =
    landmarks.status === 'ready' ? landmarks.landmarks.attribution : areas?.attribution;
  const listedSpots = rows.flatMap((row) => (row.type === 'spot' ? [row.match.spot] : []));

  return (
    <>
      {landmarks.status === 'loading' && (
        <p className="px-4 py-2 text-sm text-content-secondary">Looking through landmarks…</p>
      )}
      {landmarks.status === 'failed' && (
        <RetryLine text="Landmarks didn’t load. Para’s own places still show." onRetry={onRetry} />
      )}
      {areas?.status === 'loading' && (
        <p className="px-4 py-2 text-sm text-content-secondary">Looking through areas…</p>
      )}
      {areas?.status === 'failed' && <RetryLine text="Areas didn’t load." onRetry={areas.retry} />}
      {spots?.status === 'loading' && (
        <p className="px-4 py-2 text-sm text-content-secondary">Looking through {spots.name}…</p>
      )}
      {spots?.status === 'failed' && (
        <RetryLine text={`The ${spots.name} didn’t load.`} onRetry={spots.retry} />
      )}
      {osmCredit && (
        <p className="px-4 pt-1 pb-2 text-xs text-content-tertiary">
          {osmCredit}{' '}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            {osmAttribution}
          </a>
        </p>
      )}
      {listedSpots.length > 0 && spots?.credit(listedSpots)}
    </>
  );
}
