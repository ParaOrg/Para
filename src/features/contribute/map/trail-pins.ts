/*
 * What a recording's trail is called on the map: its source, and its images: a flagged stop, the
 * label beside it, and where it began and ended (trail-pin-images.ts draws them). Names only, so
 * what lays the published routes and hotspots under the trail does not wait on its drawing, which
 * loads apart (use-recording-trail.ts).
 */

export const TRAIL_SRC = 'recording-trail';

/** The pin a flagged stop is drawn as. */
export const FLAG_IMAGE = 'recording-trail-flag';
export const START_IMAGE = 'recording-trail-start';
export const END_IMAGE = 'recording-trail-end';

/** A label's image is this and the place it names: one image a place. */
export const LABEL_IMAGE = 'recording-trail-label:';
/** The room every pin's and label's image has round its shape for the shadow, in CSS pixels. */
export const PIN_SHADOW_ROOM_PX = 15;
