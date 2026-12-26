import type { WayPoint } from './along-the-way';
import type { PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';

/** What a place along a recording is shown with, on its card or in a phone's sheet. */
export interface PlaceProps {
  contribution: Contribution;
  place: WayPoint;
  placeOf: PlaceOf;
  /** How far into the recording it is, in metres; null where the trail does not tell. */
  alongM: number | null;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onDrawHintuan: (place: WayPoint) => void;
  onClose: () => void;
}
