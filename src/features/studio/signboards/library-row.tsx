import { ChevronRightIcon } from './signboard-icons';
import { SignboardPicture } from './signboard-picture';
import { routeCount } from './signboard-routes';
import type { Signboard } from '../data/signboard-library-read';

interface LibraryRowProps {
  signboard: Signboard;
  /** Its places by name, or that it has none (placesLine). */
  places: string;
  /** How many routes list it. */
  routes: number;
  onOpen: () => void;
}

/** The attribute a row's button carries its signboard's id in, for the focus to come back to it. */
export const LIBRARY_ROW = 'data-library-row';

/** One signboard in the library's list (Figma 5485:10315): a press opens it. */
export function LibraryRow({ signboard, places, routes, onOpen }: LibraryRowProps) {
  return (
    <li>
      <button
        type="button"
        {...{ [LIBRARY_ROW]: signboard.id }}
        data-testid="library-row"
        onClick={onOpen}
        className="flex h-13.5 w-full items-center gap-3 px-4 text-left -outline-offset-2 hover:bg-bg-surface-secondary"
      >
        <SignboardPicture src={signboard.src} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm/5 font-semibold text-text-primary">
            {signboard.name}
          </span>
          <span className="truncate text-xs/4 text-text-tertiary">{places}</span>
        </span>
        <span className="shrink-0 text-xs/4 text-text-secondary">{routeCount(routes)}</span>
        <span aria-hidden className="size-4 shrink-0 text-text-secondary *:size-full">
          <ChevronRightIcon />
        </span>
      </button>
    </li>
  );
}
