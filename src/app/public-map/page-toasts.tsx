import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { LocationIcon } from '@/design-system/primitives/location-icon';
import type { LocatorNote } from '@/features/locator';
import type { LoadProblemToast } from '@/features/published-map';
import { InformationIcon } from '@/shared/ui/route-icons';
import { StandingToasts } from '@/shared/ui/standing-toasts';

/** What the locator last said, and how many times: each says it again (Locator's onNote). */
export interface SaidNote {
  note: LocatorNote;
  saying: number;
}

export interface PageToastsProps {
  locatorNote: SaidNote | null;
  /** A failed load of the published map (loadProblemToast), or null. */
  load: LoadProblemToast | null;
  /** The routes are drawn, but the map's streets are still loading after the load clock (drawn-slow). */
  isMapSlow: boolean;
}

/**
 * The slow map's words: the design's whole line where the screen is wide enough, cut to fit a
 * phone's compact toast, which never wraps.
 */
function slowMapTitle(): string {
  return window.matchMedia('(min-width: 40rem)').matches
    ? 'Still loading the map — your connection seems slow'
    : 'Still loading — slow connection';
}

/**
 * What went wrong on the public map, as toasts at the top: the locator's note, with the location
 * drawing, a failed load of the published map, with the warning one, and a map still loading its
 * streets well after its routes were drawn, a compact info toast that goes by itself and is taken
 * back when the map has loaded. Never a failure: the map works. Its own chunk with its
 * drawings, fetched the first time the page has something to say.
 */
export function PageToasts({ locatorNote, load, isMapSlow }: PageToastsProps) {
  const toasts = [
    locatorNote && {
      id: locatorNote.note.id,
      saying: locatorNote.saying,
      content: {
        kind: 'problem' as const,
        icon: <LocationIcon />,
        title: locatorNote.note.title,
        body: locatorNote.note.body,
      },
    },
    load && {
      id: load.id,
      saying: load.saying,
      content: {
        kind: 'problem' as const,
        icon: <AlertCircleIcon />,
        title: load.title,
        body: load.body,
        action: load.action,
      },
    },
    isMapSlow
      ? {
          id: 'map-slow',
          saying: 0,
          content: {
            kind: 'info' as const,
            size: 'compact' as const,
            icon: <InformationIcon />,
            title: slowMapTitle(),
          },
        }
      : null,
  ].filter((toast) => toast !== null);
  return <StandingToasts toasts={toasts} />;
}
