import { use, useState } from 'react';

import type { TransportMode } from '@/features/routes/model/routes';

import { DrawingOriginContext } from './drawing-origin';
import { readDrawingDefaults } from '../common/drawing-defaults';

/**
 * The save form's mode: its route's, or for a new route the one its line came with, or else the one
 * Settings had as the form opened.
 */
export function useRouteMode(route: { mode: TransportMode } | null | undefined) {
  const [newRouteMode] = useState(() => readDrawingDefaults().mode);
  const cameWith = use(DrawingOriginContext)?.mode;
  const [mode, setMode] = useState<TransportMode>(route?.mode ?? cameWith ?? newRouteMode);
  return { mode, setMode, newRouteMode };
}
