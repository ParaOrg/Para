import type { DrawStep } from './draw-step';
import { useIsWideScreen } from './use-is-wide-screen';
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
    | 'selected'
    | 'select'
    | 'finish'
    | 'focusMap'
  >;
  isSignedIn: boolean;
  /** Done or Next has opened what is saved: a route's details, or a hotspot's form over the map. */
  isSaving: boolean;
  setIsSaving: (isSaving: boolean) => void;
  openSignIn: () => void;
}

/**
 * Where a drawing's form stands. A signed-in editor's route has its panel the whole time it is
 * drawn, over the map's side or along a phone's foot, and Done goes on to its details; a hotspot's
 * stands beside the map on a computer and covers it at Done elsewhere. While Extend
 * is still choosing where to leave a line there is no form yet, and a panel asks for that.
 */
export function useDrawPanels({
  draw,
  isSignedIn,
  isSaving,
  setIsSaving,
  openSignIn,
}: UseDrawPanelsOptions) {
  const isPhone = useIsPhoneScreen();
  const isWideScreen = useIsWideScreen();
  const isDrawn = isSignedIn && draw.drawing && !draw.picking;
  const hasRoutePanel = isDrawn && !draw.area;
  const hasHotspotPanel = isDrawn && !!draw.area && isWideScreen;
  const isExtending = isSignedIn && draw.drawing && !!draw.picking;
  const hasPanel = hasRoutePanel || hasHotspotPanel || isExtending;
  const isOverRoute = hasRoutePanel || isExtending;
  const step: DrawStep = isSaving ? 'details' : 'drawing';
  const isOverMap = hasRoutePanel ? isPhone : !hasPanel;

  const handleDone = () => {
    if (hasRoutePanel && !isPhone) draw.finish();
    else {
      // Nothing stays selected under the form, as nothing does beside it (useFinish).
      draw.select(null);
      draw.entryPoints.stopPlacing();
    }
    if (isSignedIn) setIsSaving(true);
    else openSignIn();
  };
  // What was pressed had the focus and goes out of sight with the form: the map has it then, not
  // the page. Once the form is away, as the map is out of reach under it.
  const handleBack = () => {
    setIsSaving(false);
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
    /** A phone's card of the selected points stands over the sheet: out of reach until it goes. */
    isUnderCard: isPhone && !isSaving && draw.selected.length > 0,
    /** The form is up while the line is drawn, and its ✕ is the way out: the strip has none. */
    hasPanel,
    /** The form covers the map, which is out of reach; aside for an entry point's tap. */
    isMapCovered: isSaving && draw.drawing && isOverMap && !draw.entryPoints.isPlacing,
    /** The details stand over the map's side: the strip is away until a tool that adds is picked. */
    isStripAway: hasRoutePanel && !isPhone && isSaving && draw.moving,
    onDone: handleDone,
    onBack: handleBack,
  };
}

export type DrawPanels = ReturnType<typeof useDrawPanels>;
