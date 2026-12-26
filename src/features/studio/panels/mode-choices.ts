import { lineOfMode } from '@/features/routes/model/busway';
import { isLineMode, type TransportMode } from '@/features/routes/model/routes';

import { MODES } from './mode-labels';

/**
 * Modes no new route takes: P2P is drawn as a bus for now. Routes already saved with one keep
 * it, and read and publish as before; the picker offers it only to such a route, so its mode
 * shows and can be changed.
 */
const RETIRED_MODES: readonly TransportMode[] = ['p2p'];

/**
 * The Vehicle picker's choices for a route whose mode is `current`, null while it has none. A train's or the
 * ferry's line comes in by its import, with its line named: one drawn here would have none and
 * stop nowhere. The EDSA Carousel is drawn here, since its mode names its line (lineOfMode). A
 * retired mode is not offered. Either stays listed for the route that already has it.
 */
export function modeChoices(
  current: TransportMode | null,
): { value: TransportMode; label: string }[] {
  return MODES.filter((m) => m.value === current || (isDrawable(m.value) && !isRetired(m.value)));
}

const isDrawable = (mode: TransportMode) => !isLineMode(mode) || lineOfMode(mode) !== null;
const isRetired = (mode: TransportMode) => RETIRED_MODES.includes(mode);
