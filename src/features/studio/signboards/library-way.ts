import type { WaySwitch } from './signboard-way-switch';
import type { Signboard } from '../data/signboard-library-read';

/** What the library does for the way a route's card has on show (RouteSignboardLibrary). */
export interface LibraryWay {
  /** "For Tala to SM Fairview, northbound". */
  title: string;
  /** Whether the way's own list is read: nothing can be switched until it is. */
  status: 'ready' | 'loading' | 'failed';
  /** Reads it again. */
  retry: () => void;
  /** The library's signboards at a place the way passes, on or off, in the order it passes them. */
  fitting: readonly Signboard[];
  /** Why none can be switched: another editor holds the route's draft. Null when they can. */
  lockedReason: string | null;
  /** Why the last switch was refused; null once another is made. */
  problem: string | null;
  /** A signboard's switch for the way; null while its list can't be changed. */
  switchOf: (signboard: Signboard) => WaySwitch | null;
  /** Switches a board on for the way whose card asked for one. */
  switchOn: (signboard: Pick<Signboard, 'fileName' | 'fileNames'>) => void;
}
