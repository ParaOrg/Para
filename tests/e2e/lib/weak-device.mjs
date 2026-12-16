// What weak-device-test reads off the map and does to it: what its next frame draws, the WebGL
// context lost and given back, the camera, and a drag. In the page, through window.__map (the
// dev build hands it out: expose-map.ts) and MapLibre's painter, which a suite may read.
import { emptyMapPoint, mapIdle } from './harness.mjs';

/**
 * What the map draws, read back from its next frame: how many colours a sample of its pixels
 * holds (1 is a blank fill), and how many route lines are on the screen. Read in 'render', the
 * same task as the drawing, before the browser clears the buffer.
 */
export const drawn = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const m = window.__map;
        const deadline = setTimeout(() => resolve({ colours: 0, routes: 0 }), 10_000);
        m.once('render', () => {
          clearTimeout(deadline);
          const gl = m.painter.context.gl;
          const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
          const pixels = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          const colours = new Set();
          for (let i = 0; i < pixels.length; i += 4 * 97)
            colours.add(pixels.slice(i, i + 4).join());
          const routes = m.getLayer('saved-routes-line')
            ? m.queryRenderedFeatures({ layers: ['saved-routes-line'] }).length
            : 0;
          resolve({ colours: colours.size, routes });
        });
        m.triggerRepaint();
      }),
  );

export const camera = (page) =>
  page.evaluate(() => {
    const { lng, lat } = window.__map.getCenter();
    return { lng, lat, zoom: window.__map.getZoom() };
  });
export const isFiniteCamera = (c) => [c.lng, c.lat, c.zoom].every(Number.isFinite);
export const moved = (a, z) => Math.hypot(a.lng - z.lng, a.lat - z.lat);

/** A mouse drag across the map from an empty point; the camera before and after. */
export const drag = async (page) => {
  const from = await emptyMapPoint(page);
  const before = await camera(page);
  if (!from) return { before, after: before };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(from.x + 12 * i, from.y + 8 * i);
  await page.mouse.up();
  await mapIdle(page, 30_000);
  return { before, after: await camera(page) };
};

/** The WebGL context lost, then given back a moment later: whether the map heard each. */
export const loseAndRestore = (page) =>
  page.evaluate(async () => {
    const m = window.__map;
    const ext = m.painter.context.gl.getExtension('WEBGL_lose_context');
    if (!ext) return { lost: false, restored: false };
    const heard = (event, act) =>
      new Promise((resolve) => {
        const deadline = setTimeout(() => resolve(false), 10_000);
        m.once(event, () => {
          clearTimeout(deadline);
          resolve(true);
        });
        act();
      });
    const lost = await heard('webglcontextlost', () => ext.loseContext());
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const restored = await heard('webglcontextrestored', () => ext.restoreContext());
    return { lost, restored };
  });
