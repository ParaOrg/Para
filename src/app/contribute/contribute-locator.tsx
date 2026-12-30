import { checkLocationOn, isNativeApp, type ContributeLocatorSlot } from '@/features/contribute';
import { ContributorLocation } from '@/features/locator';

/** The locator on the contributor's map. Fetched with the map, not with the page. */
export const contributeLocator: ContributeLocatorSlot = (
  map,
  isMapLoaded,
  isRecording,
  mark,
  onNote,
  onWhere,
  isDocked,
) => (
  <ContributorLocation
    map={map}
    isMapLoaded={isMapLoaded}
    isRecording={isRecording}
    isDocked={isDocked}
    above={mark}
    onNote={onNote}
    onWhere={onWhere}
    // The app's only: on the web the tap stays the browser's own gesture, as Safari's
    // compass prompt needs.
    checkLocationOn={isNativeApp() ? checkLocationOn : undefined}
    remembersLastPlace={isNativeApp()}
  />
);
