import { useState } from 'react';

import type { TransportMode } from '@/features/routes/model/routes';

import { readDrawingDefaults } from '../common/drawing-defaults';

/** The save form's mode: its route's, or for a new route the one Settings had as the form opened. */
export function useRouteMode(route: { mode: TransportMode } | null | undefined) {
  const [newRouteMode] = useState(() => readDrawingDefaults().mode);
  const [mode, setMode] = useState<TransportMode>(route?.mode ?? newRouteMode);
  return { mode, setMode, newRouteMode };
}
