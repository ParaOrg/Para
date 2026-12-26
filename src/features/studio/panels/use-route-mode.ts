import { use, useState } from 'react';

import type { TransportMode } from '@/features/routes/model/routes';

import { DrawingOriginContext } from './drawing-origin';
import { readDrawingDefaults } from '../common/drawing-defaults';

/**
 * The save form's mode: its route's, or for a new route the one its line came with, or else the one
 * Settings had as the form opened. Null, to be chosen, where what the line came from says none:
 * the one in Settings would pass for the recording's own.
 */
export function useRouteMode(route: { mode: TransportMode } | null | undefined) {
  const [newRouteMode] = useState(() => readDrawingDefaults().mode);
  const origin = use(DrawingOriginContext);
  const [mode, setMode] = useState<TransportMode | null>(
    route ? route.mode : origin ? origin.mode : newRouteMode,
  );
  // Until one is chosen, the line is read as the kind a new route opens on.
  return { mode, setMode, newRouteMode, lineMode: mode ?? newRouteMode };
}
