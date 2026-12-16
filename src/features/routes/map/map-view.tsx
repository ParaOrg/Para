import {
  AttributionControl,
  MapLibreMap,
  NavigationControl,
  ScaleControl,
  prewarm,
  setWorkerUrl,
  type RequestTransformFunction,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { basemapHost } from '@/shared/config/env';
import { noop } from '@/shared/utils/noop';

import { BASEMAPS, DEFAULT_BASEMAP, initialStyle, readBasemap, type Basemap } from './basemap';
import { BasemapControl, type MapButtonStyle } from './basemap-control';
import { openingFallback } from './basemap-failover';
import { followHostDrawing } from './basemap-host-drawing';
import { BASEMAP_THUMBNAILS } from './basemap-thumbnails';
import { drawingPixelRatio, followDrawingPixelRatio } from './drawing-sharpness';
import { drawEstablishments } from './establishment-loader';
import { exposeMap, exposeMapEarly } from './expose-map';
import {
  OPENING_WAIT_MS,
  loadClock,
  loadingLifts,
  openedOn,
  within,
  type OpeningView,
} from './framing';
import { readLocationLabels, type LabelsPlace } from './location-labels';
import { mapAttribution } from './map-attribution';
import type { MapDiagnostics } from './map-diagnostics';
import { watchMapErrors } from './map-errors';
import { MapFailure } from './map-failure';
import { MapFailureActions } from './map-failure-actions';
import { glyphsAsHostsAnswer } from './map-fonts';
import {
  FAIL_AFTER_MS,
  followMapLoad,
  type MapLoadFollower,
  type MapLoadState,
} from './map-load-state';
import { MAP_LOADER_ACTIONS, pageLoader, showLoadState } from './page-loader';
import { followPhotoGround } from './photo-ground';
import { routesDrawn } from './saved-routes-layers';
import { noteTile, tilesFirstScreenIn } from './tiles-asked';

/**
 * MapLibre 6 spawns its tile-parsing worker from a sibling file whose URL it
 * computes at runtime, so no bundler can see it. Without this, a production
 * build ships no worker, so the worker never starts, tiles never parse and the
 * map never fires 'load'. `?worker&url` makes Vite bundle the worker (and the shared
 * chunk it imports) and hand back its real URL. In a build, maplibreWorkerWithThePage
 * (scripts/node/vite-plugins/maplibre-worker.ts) answers this import with a
 * worker built with the page, which imports the page's own copy of MapLibre's
 * shared code rather than carrying one.
 */
setWorkerUrl(maplibreWorkerUrl);

/**
 * The worker is started as this module is read, not when the map is made.
 * It parses every tile, so the map's 'load' waits for its script. A build's
 * worker is 6 kB on the wire, and the two chunks it imports, MapLibre's shared
 * code and Vite's preload helper, are the page's own, which the browser already
 * holds: no request for them reaches the server, but the worker still has to
 * run them. Left to the map, the worker would be asked for only after React's
 * first render and commit, the effect, its timer, the style's lookup (a fetch of
 * its own for Monochrome, the default, and Colour) and, on the public map, the
 * wait for its framing (openOn, OPENING_WAIT_MS). prewarm() starts the same one worker
 * (up to three on Safari: MapLibre's WorkerPool) from the address set just
 * above, which it reads as it starts, so it must come after setWorkerUrl; the
 * map takes it when it is made. It lives as long as the page: MapLibre's global
 * dispatcher holds it. On the studio's sign-in, and on an auth result passed on
 * from / (app/public-map/main.tsx), it starts for nothing.
 */
prewarm();

/**
 * The default basemap's style: OSM-derived vector tiles from the configured
 * basemap host, no API key. Exported for the offline cache warm-up
 * (features/published-map/pwa.ts).
 *
 * Positron, not Liberty: a desaturated basemap, so the route lines and hotspot
 * polygons we paint on top carry all the colour on the screen. It serves the
 * same tiles, sprite and fonts as Liberty from half the layers, so
 * it draws a little cheaper and shares Liberty's cached tiles. A commuter can
 * pick another design from the map-style button (basemap.ts);
 * this is the one the map starts with when nothing has been chosen.
 */
export const STYLE_URL = DEFAULT_BASEMAP.url;

/**
 * Passed as the event data of a camera move the app makes on the commuter's
 * behalf — to a hintuan picked, an end tapped, a trip's whole route as it
 * opens — so whatever is steering the camera can tell it from a gesture and
 * from its own moves. "Where am I" lets go on it, so its next fix does not undo
 * those moves.
 */
export const APP_MOVE = { appMove: true } as const;

/**
 * A coarse pointer means a finger: pinch already zooms, so the zoom buttons
 * are dead weight sitting on top of the map. And the bottom sheet a phone gets
 * would cover a bottom-right attribution, which the OpenStreetMap licence
 * requires to stay visible -- so on touch the attribution moves to the top.
 */
export const coarse =
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** Metro Manila. */
const CENTER: [number, number] = [121.0244, 14.5995];
const ZOOM = 11;

/**
 * The load clock: from the map's making, and on the public map from its style's coming too, for
 * its tiles and our routes (framing.ts, loadClock). Run out with the routes drawn, the public map
 * says it is still loading (MapLoadState's drawn-slow); on a page without a loader, the map failed.
 */
const LOAD_TIMEOUT_MS = 12_000;

interface Props {
  /**
   * Fires once the map can take sources and layers: at its 'load', or with
   * `openOn` as soon as its style is in.
   */
  onReady?: (map: MapLibreMap) => void;
  /** Said when the map's 'load' comes, and again when a failure takes it back. */
  onLoadedChange?: (isLoaded: boolean) => void;
  /**
   * False for a second, passing map on a page (a flagged stop's): the suites keep reading the
   * page's own. Read once, as the map is made.
   */
  isExposed?: boolean;
  /**
   * MapLibre's +, − and compass, top right, for a mouse (never a finger:
   * `coarse`). Off on every page for now: a pinch, the wheel, a double click and
   * the keys zoom the map. Read once, as the map is made.
   */
  zoomButtons?: boolean;
  /**
   * How far the map may be panned, [[west, south], [east, north]]. The public
   * map is held to Greater Manila (METRO_MANILA) so a stray pan never fetches
   * tiles of the world; the studio is not, for a route that runs out of it.
   * Read once, as the map is made.
   */
  maxBounds?: [[number, number], [number, number]];
  /**
   * The credits start folded to their ⓘ. MapLibre opens them until the first
   * drag, and on a phone the studio's open credits covered its account pill
   * and the top of the map; ⓘ still opens them, as the licence asks. Read
   * once, as the map is made.
   */
  foldCredits?: boolean;
  /**
   * The public map's: the view to open on, the commuter's place or the busiest spot at about 1 km
   * (opening-view.ts), from the map file in by then, the copy kept from an earlier visit, or the
   * file on its way; null for none. Asked for as the map is about to be made and waited for a
   * second at most (OPENING_WAIT_MS), so the first tiles are the view's own; one later still is
   * the page's to go to (useOpeningCamera). `onReady` fires as soon as the style is in, so
   * the routes are drawn while the basemap's tiles still come, and the loader goes with the
   * first frame that draws them, or at the map's 'load' if that comes first (loadingLifts). Without
   * it (the studio), the map opens at the centre, and `onReady` and the loader wait for
   * 'load'. Read once, as the map is made.
   */
  openOn?: () => Promise<OpeningView | null>;
  /**
   * The designs the menu offers. The public map's are BASEMAPS; the studio
   * adds its satellite ones. Read once, as the map is made.
   */
  basemaps?: readonly Basemap[];
  /** Each design's picture on the Map Style card, by its id: BASEMAP_THUMBNAILS, and the studio's. */
  basemapThumbnails?: Readonly<Record<string, string>>;
  /**
   * The map-style button's look: the public map's round 48 px one, or Figma's
   * 40 px IconButton, 16 px in from the corner (the contributor page's).
   */
  buttonStyle?: MapButtonStyle;
  /**
   * False where the page puts the map-style button elsewhere: the public
   * map's sits on the locator (LocationAndMap).
   */
  hasMapStyleButton?: boolean;
  /** Whose Location Labels choice the map opens with: the public pages', or the studio's own. Read once, as the map is made. */
  labelsPlace?: LabelsPlace;
  /**
   * The credits always at the bottom right, where a phone would put them top
   * right, under the button: the contributor page keeps that corner for
   * Figma's button. Read once, as the map is made.
   */
  creditsAtBottom?: boolean;
  /**
   * False while the page shows the credits itself: the contributor page's ⓘ,
   * which opens them as the Map Data Source sheet. The corner ⓘ comes back
   * the moment it is true again, so the licences' credit is always a tap away.
   */
  areCreditsShown?: boolean;
  /**
   * True while a screen or question of the page covers the map (the contributor page's
   * isMapCovered: its account gate, History, Account, the Save form, Saved and the rest): what
   * the map says of itself, its failure included, stays under it.
   */
  isCovered?: boolean;
  /**
   * The map's loader (page-loader.ts): by default the page's own, which the public map's
   * index.html draws from its first paint; the studio makes one (makeMapLoader), which MapView puts
   * over the map. MapView shows how the opening goes on it and takes it away once the routes are
   * drawn. A page with none (the contributor page's) gets "Loading map…" and MapFailure. Called
   * once, as MapView first renders.
   */
  loader?: () => HTMLElement | null;
  /** The studio's: an editor's diagnostics under the loader's failure, made for each map made. */
  diagnostics?: () => MapDiagnostics;
  /** Told each change of the opening's state (MapLoadState): the public map's slow toast. */
  onLoadStateChange?: (state: MapLoadState) => void;
  /**
   * What the map is made with in place of `initialStyle`: the contributor app's, which falls back
   * to its copies of the basemaps' styles, so it loads with no signal
   * (features/contribute/map/basemap-copies.ts). Read once, as the map is made.
   */
  makeStyle?: typeof initialStyle;
  /**
   * The contributor app's: what each request the map makes is sent as, its basemap through the
   * app's cache (features/contribute/map/basemap-cache.ts). The public map's notes its tiles
   * instead (`openOn`). Read once, as the map is made.
   */
  transformRequest?: RequestTransformFunction;
  /** OpenStreetMap's terminals among the places (terminal-markers.ts). Read once, as it is made. */
  hasTerminalMarkers?: boolean;
}

/**
 * Metro Manila with its jeepney hinterland — Bulacan's south, Rizal's
 * slopes, Cavite — and Laguna down to Los Baños: 0.9° by 1.45°, so the
 * opening view at zoom 11 fits inside it on a screen 2,000 px wide. The south
 * edge is the nearest that lets a phone at its opening view (zoom 9.2) glide
 * UPLB, the UP Diliman – UPLB bus's end at 14.17°, into the map above a card
 * raised to the framed height (55%): the map may not show past this edge, and
 * the card covers the screen's lower half. The monthly tiles build covers this box
 * (scripts/tiles/area.mjs).
 */
export const METRO_MANILA: [[number, number], [number, number]] = [
  [120.6, 13.6],
  [121.5, 15.05],
];

export function MapView({
  onReady,
  onLoadedChange,
  isExposed = true,
  zoomButtons = true,
  maxBounds,
  foldCredits = false,
  openOn,
  basemaps = BASEMAPS,
  basemapThumbnails = BASEMAP_THUMBNAILS,
  buttonStyle = 'round',
  hasMapStyleButton = true,
  labelsPlace = 'map',
  creditsAtBottom = false,
  areCreditsShown = true,
  isCovered = false,
  loader: makeLoader = pageLoader,
  diagnostics,
  onLoadStateChange,
  makeStyle = initialStyle,
  transformRequest,
  hasTerminalMarkers = true,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Kept from an effect declared before the map's own: the map hands itself
  // over a tick or more after mounting, to the latest `onReady`.
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  });

  // A blank map with no explanation is the worst possible failure mode, so
  // surface whatever went wrong rather than rendering nothing.
  const [error, setError] = useState<string | null>(null);
  // The loader gone (loadingLifts): at 'load', or on the public map at
  // its first frame with the routes drawn if that comes first.
  const [lifted, setLifted] = useState(false);
  // The loader, kept for the page's life; null on a page that has none.
  const [loader] = useState(makeLoader);
  const [loadState, setLoadState] = useState<MapLoadState>('loading');
  // The studio's diagnostics, once worked out.
  const [details, setDetails] = useState<ReactNode>(null);
  const onLoadStateChangeRef = useRef(onLoadStateChange);
  useEffect(() => {
    onLoadStateChangeRef.current = onLoadStateChange;
  });
  // The design chosen on this device, read once; the map is built with it so
  // a remembered choice never flashes gray first.
  const [basemap] = useState<Basemap>(() => readBasemap(basemaps));
  // Read once too: the basemap's labels shown or hidden from the first frame (location-labels.ts).
  const [areLabelsShown] = useState(() => readLocationLabels(labelsPlace));
  const [ready, setReady] = useState<MapLibreMap | null>(null);
  const isLoaded = ready !== null && error === null;
  const onLoadedChangeRef = useRef(onLoadedChange);
  useEffect(() => {
    onLoadedChangeRef.current = onLoadedChange;
  });
  // Told to the page, whose own controls wait for the 'load' as this one's do.
  useEffect(() => {
    onLoadedChangeRef.current?.(isLoaded);
  }, [isLoaded]);

  useEffect(() => {
    if (!containerRef.current) return;

    // React StrictMode mounts, unmounts and remounts effects in development.
    // Constructing a MapLibre map and immediately calling remove() on it tears
    // down workers the next instance depends on, and the second map then never
    // fires 'load' — a white page with no error at all.
    //
    // Deferring construction by a tick means StrictMode's throwaway cleanup
    // cancels before any map exists, so only the surviving mount builds one.
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let stopClock: () => void = noop;
    let stopLift: () => void = noop;
    let follow: MapLoadFollower | null = null;
    // What the studio's diagnostics say failed: a real error, or the time it took.
    let failure = `The map did not finish loading within ${FAIL_AFTER_MS / 1000}s.`;
    const fail = (message: string) => {
      setError(message);
      failure = message;
      follow?.note('hasFailed');
    };
    // One made for this map (the studio's) is put over it, and goes with it.
    const isMadeLoader = loader !== null && !loader.isConnected;
    const watcher = diagnostics?.(); // This map's own, so a remount's never tells of the last.

    const startId = window.setTimeout(async () => {
      // Timed from the page's first paint for the page's loader, from now for one made for the map.
      if (loader) {
        if (isMadeLoader) containerRef.current?.parentElement?.append(loader);
        follow = followMapLoad(isMadeLoader ? performance.now() : 0, (state) => {
          showLoadState(loader, state, map?.getCanvas());
          setLoadState(state);
          onLoadStateChangeRef.current?.(state);
          if ((state === 'failed' || state === 'offline') && watcher)
            void watcher.explain(failure, basemap.url).then(setDetails);
        });
      }
      // A URL for the plain designs; for Monochrome and Colour the style is fetched
      // and extended first, since `Map` has no transform hook of its own.
      // Beside it, the public map's framing (`openOn`): none if it fails or
      // has not come within OPENING_WAIT_MS.
      const [style, framing] = await Promise.all([
        makeStyle(basemap, areLabelsShown),
        openOn ? within(openOn(), OPENING_WAIT_MS, null) : null,
      ]);
      if (cancelled || !containerRef.current) return;

      try {
        map = new MapLibreMap({
          container: containerRef.current,
          style,
          center: CENTER,
          zoom: ZOOM,
          maxBounds,
          attributionControl: false,
          // No check of the whole style against the spec before it is used:
          // (profiled: 82-91 ms of main thread at 4x CPU on every load),
          // before the first tile is asked for. The basemaps are
          // OpenFreeMap's own and ours is built in code, so it found nothing.
          // A basemap switch skips it too: setStyle takes this as its default
          // (MapLibre 6.7, map.ts). A style that fails still says so, by
          // 'error' or the 12 s timeout below, each with `diagnose`.
          validateStyle: false,
          pixelRatio: drawingPixelRatio(window.devicePixelRatio), // At most 2×: drawing-sharpness.ts.
          // On its opening view from its making, on the public map (`openOn`).
          ...framing,
          // The public map notes the tiles it asks for, changing none, so the
          // service worker can keep a first visit's (tiles-asked.ts). The
          // studio has no worker and notes nothing. Glyphs as each host answers (map-fonts.ts).
          transformRequest: glyphsAsHostsAnswer(openOn ? noteTile : transformRequest),
        });
      } catch (err) {
        fail(`MapLibre could not start: ${err instanceof Error ? err.message : String(err)}.`);
        return;
      }

      // The map for the handlers below, which cannot tell the `let` was set.
      const made = map;

      // From its making, for the builds that hand it out (expose-map.ts).
      if (isExposed) exposeMapEarly(map);
      watcher?.watch(map);
      followDrawingPixelRatio(map);

      // The public map: opened on a view of its own, never the routes' fit, or on its way to one
      // that comes late (framing.ts, useOpeningCamera). And the map is handed over as soon as its style is in, for the
      // routes to go on it then, not after every basemap tile in view has come and been read
      // ('load'): the first 'style.load' only, never a basemap switch's. Registered here, before
      // anything can load.
      if (openOn) {
        openedOn(map);
        made.once('style.load', () => onReadyRef.current?.(made));
      }

      // The loader goes at the map's 'load'; on the public map at the
      // first frame that draws its routes, if that comes first: the routes
      // are drawn seconds before 'load', which waits for every basemap tile
      // in view too. Only the loader: the design buttons, the clock and the
      // failure box still go by 'load' (below; the page's by onLoadedChange).
      stopLift = loadingLifts(map, openOn ? routesDrawn : null, () => {
        setLifted(true);
        follow?.note('isDrawn');
      });

      if (zoomButtons && !coarse) map.addControl(new NavigationControl(), 'top-right');
      map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');
      const credits = new AttributionControl({
        compact: true,
        customAttribution: mapAttribution(basemapHost),
      });
      // The credits name the host that draws: OpenFreeMap once the opening fell back to it.
      // Followed before the control joins the map, so the control redraws them at the same event.
      followHostDrawing(map, basemapHost, (host) => {
        credits.options.customAttribution = mapAttribution(host);
      });
      map.addControl(credits, coarse && !creditsAtBottom ? 'top-right' : 'bottom-right');
      followPhotoGround(map);
      drawEstablishments(map, { hasTerminalMarkers, shouldWaitForIdle: openOn !== undefined });
      // What MapLibre itself does to them on the first drag.
      if (foldCredits)
        map
          .getContainer()
          .querySelector('.maplibregl-compact')
          ?.classList.remove('maplibregl-compact-show');

      let isLoaded = false;
      map.on('load', () => {
        isLoaded = true;
        setError(null);
        follow?.note('isLoaded');
        // At its 'load', for the builds that hand it out (expose-map.ts).
        if (isExposed) exposeMap(made);
        setReady(map);
        // The public map's was handed over at its style's load (above).
        if (!openOn) onReadyRef.current?.(made);
        // The first screen's tiles have all been asked for: the noting ends (tiles-asked.ts).
        if (openOn) tilesFirstScreenIn();
      });

      // Para's own basemap host failing to bring the style: OpenFreeMap's, once (ADR 0007).
      const fallBack = openingFallback(map, {
        host: basemapHost,
        styleUrl: basemap.url,
        makeStyle: (url) => makeStyle({ ...basemap, url }, areLabelsShown),
        isGone: () => cancelled,
      });
      watchMapErrors(map, { fallBack, onFailure: fail });

      // From the map's making; on the public map (`openOn`) again from its
      // style's load, when its routes go on, if it has not run by then.
      stopClock = loadClock(map, !!openOn, LOAD_TIMEOUT_MS, () => {
        if (follow) follow.note('hasClockRunOut');
        else if (!isLoaded)
          setError(`The map did not finish loading within ${LOAD_TIMEOUT_MS / 1000}s.`);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(startId);
      stopClock();
      stopLift();
      follow?.stop();
      if (isMadeLoader) loader.remove();
      setReady(null);
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is made once: `basemap`, `isExposed`, `zoomButtons`, `maxBounds`, `foldCredits`, `openOn`, `makeStyle`, `transformRequest`, `hasTerminalMarkers`, `loader` and `diagnostics` are read once, as it is made (each prop says so)
  }, []);

  const actions = loader?.querySelector<HTMLElement>(MAP_LOADER_ACTIONS);
  return (
    <>
      {/*
        MapLibre adds `maplibregl-map` to its container, and its stylesheet
        sets `position: relative` on that class. Tailwind v4 emits utilities
        inside a cascade layer, and unlayered CSS beats layered CSS regardless
        of import order -- so `absolute inset-0` on the container itself
        silently lost: the div became a relative block with height 0, and the
        300px default canvas was clipped by MapLibre's own `overflow: hidden`.
        A white page, no errors, `load` firing normally.

        So: size the WRAPPER, and hand MapLibre a plain child to restyle.

        `data-loaded`: the map's 'load', for the headless suites on a
        production build, where the map itself is out of their reach.
        `data-credits-hidden`: the corner credits stepped aside (map-frame.css).
      */}
      <div
        data-testid="map-view"
        data-loaded={isLoaded || undefined}
        data-credits-hidden={!areCreditsShown || undefined}
        className="absolute inset-0 bg-surface-secondary"
      >
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {ready && !error && hasMapStyleButton && (
        <BasemapControl
          map={ready}
          basemaps={basemaps}
          thumbnails={basemapThumbnails}
          initial={basemap}
          labelsPlace={labelsPlace}
          buttonStyle={buttonStyle}
        />
      )}

      {/* A page without a loader: the contributor page's text and box. */}
      {!loader && !lifted && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p className="text-sm text-neutral-500">Loading map…</p>
        </div>
      )}
      {!loader && error && !isCovered && <MapFailure />}

      {/* Nothing could load: Try again under the loader's failure words. */}
      {actions &&
        (loadState === 'failed' || loadState === 'offline') &&
        createPortal(<MapFailureActions details={details} />, actions)}
    </>
  );
}
