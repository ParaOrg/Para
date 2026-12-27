import { osmCreditWords, type SearchRow } from '@/features/routes/search/search-rows';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import type { LandmarksState } from '@/features/routes/search/use-landmarks';

import { SearchLookingLine } from './search-looking-line';
import { SearchNotice } from './search-notice';

interface StudioSearchNotesProps {
  /** The rows listed: the credits are for the sources they come from. */
  rows: readonly SearchRow[];
  landmarks: LandmarksState;
  areas: AreaSource;
  spots: SpotSource;
  onRetryLandmarks: () => void;
}

/**
 * Under the studio search's rows (Figma 65:761, 65:1171): what is still being looked through, what
 * did not load, each with Try again, and the credits the listed places' licences ask for. With
 * nothing listed yet the grey rows stand for what is coming (SearchSkeleton).
 */
export function StudioSearchNotes({
  rows,
  landmarks,
  areas,
  spots,
  onRetryLandmarks,
}: StudioSearchNotesProps) {
  const sources = [
    {
      name: 'landmarks',
      status: landmarks.status,
      failure: 'Landmarks didn’t load. Para’s own places still show.',
      onRetry: onRetryLandmarks,
    },
    { name: 'areas', status: areas.status, failure: 'Areas didn’t load.', onRetry: areas.retry },
    {
      name: spots.name,
      status: spots.status,
      failure: `The ${spots.name} didn’t load.`,
      onRetry: spots.retry,
    },
  ];
  const coming = sources.filter(({ status }) => status === 'loading' && rows.length > 0);
  const failed = sources.filter(({ status }) => status === 'failed');

  const osmCredit = osmCreditWords(
    landmarks.status === 'ready' && rows.some((row) => row.type === 'landmark'),
    rows.some((row) => row.type === 'area'),
  );
  const osmAttribution =
    landmarks.status === 'ready' ? landmarks.landmarks.attribution : areas.attribution;
  const listedSpots = rows.flatMap((row) => (row.type === 'spot' ? [row.match.spot] : []));

  return (
    <>
      {coming.map(({ name }) => (
        <SearchLookingLine key={name} text={`Looking through ${name}…`} />
      ))}
      {failed.map(({ name, failure, onRetry }) => (
        <SearchNotice key={name} text={failure} onRetry={onRetry} />
      ))}
      {/* The stores' and the streets' credits are laid out for a list with no inset of its own. */}
      <div className="-mx-2 pt-1 empty:hidden">
        {osmCredit && (
          <p className="px-4 pt-1 pb-2 text-xs text-para-text-secondary">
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
        {listedSpots.length > 0 && spots.credit(listedSpots)}
      </div>
    </>
  );
}
