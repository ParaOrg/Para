import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { BusySpinner } from '../common/busy-spinner';

interface SavedRoutesStatusProps {
  /** What is wrong with the studio's own settings, if anything: nothing can be read. */
  config: string | null;
  /** The saved routes or places could not be read. */
  hasFailed: boolean;
  /** They are being read, with none on the map yet. */
  isReading: boolean;
  onRetry: () => void;
}

/** Under the bar, over the middle of the map, clear of the tools at a phone's right. */
const PLACE =
  'absolute top-3 z-10 max-sm:right-20 max-sm:left-3 sm:left-1/2 sm:-translate-x-1/2 lg:top-4 rounded-xl bg-para-surface-raised font-sn-pro shadow-large @wide:group-has-data-draw-strip/map:top-33';

/**
 * What the map lacks while it is there (Figma 66:5367): the saved routes still being read, or not
 * read at all, with Try again. The map itself says how it loads (makeStudioMapLoader).
 */
export function SavedRoutesStatus({
  config,
  hasFailed,
  isReading,
  onRetry,
}: SavedRoutesStatusProps) {
  if (config || hasFailed) {
    return (
      <div role="alert" className={cn(PLACE, 'p-2.5 sm:w-85.5')}>
        <div className="flex gap-2 rounded-lg bg-para-surface-sunken px-3 py-2.5 text-sm/5 text-para-text-primary">
          <span aria-hidden className="size-4 shrink-0 text-para-text-warning *:size-full">
            <AlertCircleIcon />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p>{config ?? 'Couldn’t load saved routes. Check your connection, then try again.'}</p>
            {!config && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-sm font-semibold text-para-text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
  if (!isReading) return null;
  return (
    // Shown after half a second, so a quick read never flashes it.
    <div
      role="status"
      className={cn(
        PLACE,
        'flex w-fit items-center gap-2.5 px-4 py-3 text-base/6 font-medium text-para-text-primary transition-opacity delay-500 duration-base starting:opacity-0',
      )}
    >
      <span aria-hidden className="size-5 shrink-0 text-para-icon-secondary *:size-full">
        <BusySpinner />
      </span>
      Reading the saved routes…
    </div>
  );
}
