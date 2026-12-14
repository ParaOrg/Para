import { parsePastedLocation, type PastedLocation } from './pasted-location';
import { SubjectStatusList } from './subject-status-list';

/** Why a pasted text moves the camera nowhere, in words the editor can act on. */
const NOT_A_SPOT = {
  'short-link':
    'Short links can’t be read here. Open it, then paste the full link or the coordinates.',
  'no-point': 'This link has no spot in it. Paste the coordinates instead.',
  outside: 'That spot is outside the Philippines. Check the coordinates.',
} satisfies Record<Exclude<PastedLocation['status'], 'found'>, string>;

/** Google's own search page for a text: a link out, so nothing Google finds comes into Para. */
const googleMapsSearchUrl = (text: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;

interface StudioSearchFooterProps {
  /** What is typed in the studio's search. */
  query: string;
  /** Given signed in on the workshop: the routes and places to take down or put back are listed. */
  onSubjectChanged?: () => void;
}

/**
 * Under the studio search's results: why a pasted link or point goes nowhere, else a link to look
 * the text up in Google Maps, in a new tab. The editor reads Google's page and pastes coordinates
 * or a link back; only the camera moves. Then, signed in, the routes and places to take down.
 */
export function StudioSearchFooter({ query, onSubjectChanged }: StudioSearchFooterProps) {
  const text = query.trim();
  const pasted = parsePastedLocation(text);
  const message = pasted && pasted.status !== 'found' ? NOT_A_SPOT[pasted.status] : '';
  const canLookUp = pasted === null && text.length >= 2;

  return (
    <>
      {/* Mounted for as long as the search is, so a screen reader hears its text change. */}
      <p
        role="status"
        className={
          message
            ? 'rounded-xl bg-surface px-4 py-3 text-sm text-content-secondary shadow-large'
            : 'sr-only'
        }
      >
        {message}
      </p>
      {canLookUp && (
        <p className="px-4 text-sm">
          <a
            href={googleMapsSearchUrl(text)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-content-primary underline"
          >
            Look up in Google Maps<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      )}
      {onSubjectChanged && <SubjectStatusList query={query} onChanged={onSubjectChanged} />}
    </>
  );
}
