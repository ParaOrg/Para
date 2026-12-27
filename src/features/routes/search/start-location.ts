import type { LngLat } from '@/shared/utils/geo';

/** Said from the tap that asks for location until it answers. */
export const FINDING_YOU = 'Finding you…';

/** The commuter's own location as a start: what the question and the start's search offer of it. */
export interface StartLocation {
  /** Where they are, as last put right; null with location off. */
  at: LngLat | null;
  /** Asked for, with no answer yet. */
  isFinding: boolean;
  /** Starts from it, asking for it first with location off. Called in the tap: a browser may need one. */
  onTurnOn: () => void;
  /** Another start is looked for: an answer still to come no longer starts from it. */
  onForgo: () => void;
}
