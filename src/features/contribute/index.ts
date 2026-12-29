// The contribute feature: the page where a contributor records a route on the phone. The
// shell imports it from here; nothing outside the feature imports its inner
// files (.claude/CLAUDE.md, Import rules).
// First, before any module below reads the address: an email link's answer is taken out of it.
import './account/clear-auth-result';

export { ContributePage } from './contribute-page';
export { RecorderHost } from './recorder-host';
export { useRideSeconds, useRideState, type RideState } from './recorder/ride-status';
export type { ContributeLocatorSlot } from './map/contribute-map';
export { takeOpeningLoaderAway } from './opening-loader';
export { whenMapCodeSettled } from './map/use-map-code';
export { connectContributions } from './api/contribute-config';
export { hasOpenRecording } from './storage/open-recording';
export { askForPersistentStorage } from './storage/persistent-storage';
export { applySlowloadIfAsked } from './common/slowload-switch';
export { applySlowmoIfAsked } from './motion/slowmo-switch';
export { checkLocationOn } from './native-bridge/location-setting';
export { isNativeApp, prepareNativeApp } from './native-bridge/native-app';
export { runEmulatorRide } from './native-bridge/native-emulator-ride';
