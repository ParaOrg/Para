import type { MapLibreMap } from 'maplibre-gl';

import { whenMap } from './map-event-wait';
import { PUBLISHED_LAYERS } from './published-routes-layers';
import type { RecordingTrail } from './recording-trail';
import { TRAIL_LABELS } from './trail-marks';
import { TRAIL_PICTURE, trailFit, type PictureBox } from './trail-picture-frame';

/** How long the tiles for the trail's view may take to arrive before the picture is given up. */
const TILES_MS = 8000;
/** How long the camera may still glide to the rider (the locator's) before the framing. */
const GLIDE_MS = 1500;
/**
 * How long the frame the picture is cut from may take to be drawn. A frame is asked for at once, so
 * it comes in well under this; one that never comes must not hold the camera on the trail.
 */
export const RENDER_MS = 2000;
/** WebP where the browser can write it, a JPEG where it cannot: both small at this quality. */
const QUALITY = 0.7;

/**
 * The box cut from the map's canvas, in the same frame it is drawn: the canvas keeps no drawing
 * after it is shown (no preserveDrawingBuffer, which would cost the whole session), so it is read
 * inside the render event that drew it. Null when no frame is drawn within RENDER_MS.
 */
function cutInNextRender(
  map: MapLibreMap,
  box: PictureBox,
  isStillFramed: () => boolean,
  signal: AbortSignal,
  step: (name: string) => void,
): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      map.off('render', handleRender);
      step('no frame drawn');
      resolve(null);
    }, RENDER_MS);
    function handleRender() {
      clearTimeout(timer);
      // The locator may have eased the camera back to the rider meanwhile, or the form closed:
      // no picture of that.
      if (signal.aborted || !isStillFramed()) {
        step('moved before the cut');
        resolve(null);
        return;
      }
      const source = map.getCanvas();
      const scale = source.width / source.clientWidth;
      const picture = document.createElement('canvas');
      picture.width = TRAIL_PICTURE.width;
      picture.height = TRAIL_PICTURE.height;
      picture
        .getContext('2d')
        ?.drawImage(
          source,
          box.x * scale,
          box.y * scale,
          box.width * scale,
          box.height * scale,
          0,
          0,
          TRAIL_PICTURE.width,
          TRAIL_PICTURE.height,
        );
      const webp = picture.toDataURL('image/webp', QUALITY);
      step('cut');
      resolve(webp.startsWith('data:image/webp') ? webp : picture.toDataURL('image/jpeg', QUALITY));
    }
    map.once('render', handleRender);
    map.triggerRepaint();
  });
}

/**
 * A picture of the whole trail on the map, as History's card shows it: the camera framed on every
 * run of it, its tiles waited for, the frame cut and the camera put back where the rider had it.
 * Null when there is no trail, the tiles for it could not be had (no signal), or `signal` aborted
 * it (the form closed): the card then draws the trail itself rather than show a blank map. The
 * camera goes back only if nothing moved it since the framing: once the locator or the rider has
 * moved it, where it was before is out of date. A picture given up says why in one warning, each
 * step and when it came, so a capture that fails only now and then says which step held it up.
 */
export async function captureTrailPicture(
  map: MapLibreMap,
  trail: RecordingTrail,
  signal: AbortSignal,
): Promise<string | null> {
  const canvas = map.getCanvas();
  const fit = trailFit(trail, canvas.clientWidth, canvas.clientHeight);
  if (!fit || signal.aborted) return null;
  // The camera to put back is where the rider's glide ends, not a point on the way (or its start).
  if (map.isMoving()) await whenMap(map, 'moveend', GLIDE_MS, signal);
  if (signal.aborted) return null;
  const camera = {
    center: map.getCenter(),
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  };
  let hasTileFailed = false;
  const handleError = () => {
    hasTileFailed = true;
  };
  map.on('error', handleError);
  const startedAt = performance.now();
  const steps: string[] = [];
  const step = (name: string) =>
    steps.push(`${name} ${Math.round(performance.now() - startedAt)} ms`);
  // The picture is the rider's own trail on the basemap, without the faint published routes, there
  // or not yet by the time the form opens, or the flags' labels, unreadable on a card this small.
  // Hidden as the capture starts, and again before the cut for routes that arrived meanwhile.
  const hiddenLayers = new Set<string>();
  const hideLayers = () => {
    for (const id of [...PUBLISHED_LAYERS, TRAIL_LABELS]) {
      if (!map.getLayer(id) || map.getLayoutProperty(id, 'visibility') === 'none') continue;
      map.setLayoutProperty(id, 'visibility', 'none');
      hiddenLayers.add(id);
    }
  };
  hideLayers();
  map.fitBounds(fit.bounds, {
    padding: fit.padding,
    bearing: 0,
    pitch: 0,
    maxZoom: 17,
    animate: false,
  });
  const framed = { center: map.getCenter(), zoom: map.getZoom() };
  step('framed');
  const isStillFramed = () =>
    map.getZoom() === framed.zoom && map.getCenter().distanceTo(framed.center) < 1;
  let picture: string | null = null;
  try {
    const isIdle = await whenMap(map, 'idle', TILES_MS, signal);
    step(isIdle ? 'idle' : 'not idle in time');
    if (!isIdle || hasTileFailed || !map.areTilesLoaded() || !isStillFramed()) {
      step(
        `tiles failed ${hasTileFailed}, tiles loaded ${map.areTilesLoaded()}, framed ${isStillFramed()}`,
      );
      return null;
    }
    hideLayers();
    picture = await cutInNextRender(map, fit.box, isStillFramed, signal, step);
    return picture;
  } finally {
    map.off('error', handleError);
    for (const id of hiddenLayers) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
    }
    if (isStillFramed()) map.jumpTo(camera);
    // The form closing is no failure: nothing to say.
    if (picture === null && !signal.aborted) {
      console.warn("The trail's picture was given up; History draws the trail.", steps.join(' → '));
    }
  }
}
