import type { DrawStep } from './draw-step';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import type { Drawing } from '../drawing/use-drawing';

interface UseDrawPanelsOptions {
  draw: Pick<
    Drawing,
    | 'drawing'
    | 'picking'
    | 'area'
    | 'entryPoints'
    | 'moving'
    | 'setMoving'
    | 'selected'
    | 'select'
    | 'finish'
    | 'focusMap'
  >;
  isSignedIn: boolean;
  /** Done or Next has gone on to the details. */
  isSaving: boolean;
  setIsSaving: (isSaving: boolean) => void;
  openSignIn: () => void;
}

/**
 * Where a drawing's form stands. A signed-in editor has it the whole time a route's line or a
 * hotspot's box is drawn, over the map's side or along a phone's foot, and Done goes on to the
 * details: over the whole screen for a route on a phone, and never over the map for a hotspot,
 * whose corners and entry points still move there. While Extend is still choosing where to leave a
 * line there is no form yet, and a panel asks for that.
 */
export function useDrawPanels({
  draw,
  isSignedIn,
  isSaving,
  setIsSaving,
  openSignIn,
}: UseDrawPanelsOptions) {
  const isPhone = useIsPhoneScreen();
  const isDrawn = isSignedIn && draw.drawing && !draw.picking;
  const hasRoutePanel = isDrawn && !draw.area;
  const hasHotspotPanel = isDrawn && !!draw.area;
  const isExtending = isSignedIn && draw.drawing && !!draw.picking;
  const hasPanel = hasRoutePanel || hasHotspotPanel || isExtending;
  const isOverRoute = hasRoutePanel || isExtending;
  const step: DrawStep = isSaving ? 'details' : 'drawing';

  const handleDone = () => {
    draw.entryPoints.stopPlacing();
    // The map stays live beside the details: a stray click must not add a point or a corner.
    if (hasHotspotPanel || (hasRoutePanel && !isPhone)) draw.finish();
    // Nothing stays selected under what covers it, as nothing does beside it (useFinish).
    else draw.select(null);
    if (isSignedIn) setIsSaving(true);
    else openSignIn();
  };
  // What was pressed had the focus and goes out of sight with the form: the map has it then, not
  // the page. Once the form is away, as the map is out of reach under it.
  const handleBack = () => {
    setIsSaving(false);
    // A click adds a corner again.
    if (draw.area) draw.setMoving(false);
    queueMicrotask(draw.focusMap);
  };

  return {
    step,
    isPhone,
    hasRoutePanel,
    hasHotspotPanel,
    /** Extend is choosing where to leave a line, in a panel of its own. */
    isExtending,
    /** What of the map a route's form stands over: a phone, which takes the whole screen for it, gives it the foot. */
    routeOver: isOverRoute ? (isPhone ? ('foot' as const) : ('side' as const)) : undefined,
    /** Which step a hotspot's form stands at; undefined while there is none. */
    boxStep: hasHotspotPanel ? step : undefined,
    /** Its box is done, and only the form saves. */
    isBoxAtDetails: hasHotspotPanel && isSaving,
    /** The form is up while the line is drawn, and its ✕ is the way out: the strip has none. */
    hasPanel,
    /** The details cover the map, which is out of reach. */
    isMapCovered: isSaving && hasRoutePanel && isPhone,
    /** The details stand over the map's side: the strip is away until a tool that adds is picked. */
    isStripAway: isSaving && (hasHotspotPanel || (hasRoutePanel && !isPhone && draw.moving)),
    onDone: handleDone,
    onBack: handleBack,
  };
}

export type DrawPanels = ReturnType<typeof useDrawPanels>;
