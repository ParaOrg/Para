import type { MapLibreMap } from 'maplibre-gl';

import {
  useBoxColours,
  useBoxInSight,
  useDrawPanels,
  type DrawPanels,
  type useAuthFlow,
  type useDrawing,
  type useSaveFlow,
} from '@/features/studio';

interface DrawingFormOptions {
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  auth: Pick<ReturnType<typeof useAuthFlow>, 'isSignedIn' | 'openSignIn'>;
  saveFlow: Pick<ReturnType<typeof useSaveFlow>, 'isSaving' | 'setIsSaving'>;
}

/**
 * The form of what is being drawn, where it stands and what Done does (useDrawPanels), and a
 * hotspot's box on the map: in its kind's colour, and clear of its form.
 */
export function useDrawingForm({ map, draw, auth, saveFlow }: DrawingFormOptions): DrawPanels {
  const { isSignedIn, openSignIn } = auth;
  const { isSaving, setIsSaving } = saveFlow;
  const panels = useDrawPanels({ draw, isSignedIn, isSaving, setIsSaving, openSignIn });
  useBoxColours(map, draw.area?.kind ?? null);
  useBoxInSight(map, draw.controlPoints, panels.boxStep ?? null);
  return panels;
}
