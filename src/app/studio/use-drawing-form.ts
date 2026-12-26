import type { MapLibreMap } from 'maplibre-gl';

import {
  useBoxColours,
  useBoxInSight,
  useIsWideScreen,
  type useAuthFlow,
  type useDrawing,
  type useSaveFlow,
} from '@/features/studio';

interface DrawingFormOptions {
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  auth: Pick<ReturnType<typeof useAuthFlow>, 'isSignedIn' | 'openSignIn'>;
  saveFlow: Pick<ReturnType<typeof useSaveFlow>, 'isSaving' | 'setIsSaving'>;
  isPlayground: boolean;
}

/**
 * The form of what is being drawn: whether it stands beside the drawing or waits for Done, and
 * what Done does. A signed-in editor's form is up the whole time a hotspot's box is drawn, and a
 * route's on a computer; not while Extend is still choosing where to leave a line.
 */
export function useDrawingForm({ map, draw, auth, saveFlow, isPlayground }: DrawingFormOptions) {
  const isWideScreen = useIsWideScreen();
  const { isSignedIn, openSignIn } = auth;
  const { isSaving, setIsSaving } = saveFlow;
  const hasBoxForm = isSignedIn && draw.drawing && !!draw.area;
  const hasRouteForm = isWideScreen && isPlayground && isSignedIn && draw.drawing && !draw.picking;
  const boxStep = isSaving ? 'details' : 'drawing';
  useBoxColours(map, draw.area?.kind ?? null);
  useBoxInSight(map, draw.controlPoints, hasBoxForm ? boxStep : null);

  const onDone = () => {
    draw.entryPoints.stopPlacing();
    if (!isSignedIn) return openSignIn();
    // The map stays live beside a hotspot's details: a stray click must not add a corner.
    if (draw.area) draw.finish();
    setIsSaving(true);
  };

  return {
    isBeside: hasBoxForm || hasRouteForm,
    /** Which step a box's form stands at; undefined while there is none. */
    boxStep: hasBoxForm && isPlayground ? boxStep : undefined,
    onDone,
  } as const;
}
