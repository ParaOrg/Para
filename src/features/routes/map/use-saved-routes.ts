import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ROUTES_FRAMING, framesRoutes, routesBounds } from './framing';
import { requestLine } from './line-requests';
import { loadOnce } from './load-once';
import { perFrame, type PerFrame } from './per-frame';
import { RESTING_LAYERS, ROUTES_LINE } from './rail-rest-layers';
import { litOf, shownOf, showingOf, steady } from './routes-shown';
import { useRouteTaps } from './use-route-taps';
import { useSavedRoutesLayers } from './use-saved-routes-layers';
import type { Listing } from '../model/departures';
import { HEAD_FIRST_HELD, type HeldWay } from '../model/held-way';
import type { Livery } from '../model/liveries';
import { NO_PICKS, passesModePicks, picksForNewList, type ModePicks } from '../model/mode-filter';
import { directionLine, type LineStringGeoJSON, type Direction } from '../model/routes';

/**
 * From this zoom a pixel is a couple of metres, and an overview's corners
 * show: the directions on screen get their full lines, as a lit one does.
 */
const FULL_LINES_FROM = 15;

/**
 * The RouteCard picked in a list of them — the route list's, or a hotspot's
 * card's (`where`) — by its place, the directions its rows list, and the
 * colour it wears: what the map lights while no trip is open, and in what
 * (the owner's call).
 */
export interface Highlight {
  where: 'list' | 'hotspot';
  /** Which card (PickedPlace's card): a place's own, or one of its train lines'. */
  card: string;
  from: string;
  ids: readonly string[];
  livery: Livery;
}

/**
 * Every saved route direction, drawn for everyone. This is the public half of
 * Para: no sign-in, no editor, just the map with what has been recorded.
 *
 * `load` decides where the directions come from: the public map reads the
 * published map (summaries, simplified lines), the editor the live tables
 * (their overviews, 0009, and what a save needs). Pass a function defined
 * once at module level, not a new one per render, or it reloads every
 * render.
 *
 * The editor also passes `drawing` and `hiddenDirectionId`; the public map
 * passes neither, and both default to off.
 *
 * Both pass `loadLine`: their lists carry each direction's overview (the
 * public map's file, map-file.ts; the editor's tables, 0009), and a
 * direction's full line is read when it is lit or chosen, or on screen at
 * street zoom (the public map's loadLine; the editor's lineOf, live.ts). From
 * then on `directions` carries that line in its `shape` — so the green
 * stretches, the chevrons, the ride-cut and the babaan sides all work on the
 * line itself — and the map draws it in place of the overview. The editor
 * still reads a line itself for what it opens to edit (live.ts, linesOf).
 */
export function useSavedRoutes<T extends Direction>(
  map: MapLibreMap | null,
  load: () => Promise<T[]>,
  opts: {
    drawing?: boolean;
    hiddenDirectionId?: string | null;
    loadLine?: (id: string) => Promise<LineStringGeoJSON | null>;
    shouldKeepPicks?: boolean; // The public map's: a new list keeps the kinds picked (MapFilter).
    heldWay?: HeldWay; // The public map's way round (use-nearer-way.ts); the studio's, as drawn.
  } = {},
) {
  // The rows as loaded, and the full lines read since, by direction.
  const [rows, setRows] = useState<T[]>([]);
  const [lines, setLines] = useState<ReadonlyMap<string, LineStringGeoJSON>>(() => new Map());
  // A direction with its line is one object for as long as its row and its
  // line are the ones it was made from: a line arriving for another
  // direction must not make the chosen one new (its ride-to would glide the
  // camera back to the picked hintuan).
  const withLine = useRef(new Map<string, { row: T; line: LineStringGeoJSON; v: T }>());
  const directions = useMemo(
    () =>
      lines.size === 0
        ? rows
        : // eslint-disable-next-line react-hooks/refs -- a cache of identities, not state: written and read only here, the same row and line always give the same object
          rows.map((v) => {
            const line = lines.get(v.id);
            if (!line) return v;
            const was = withLine.current.get(v.id);
            if (was && was.row === v && was.line === line) return was.v;
            const next = { ...v, shape: line };
            withLine.current.set(v.id, { row: v, line, v: next });
            return next;
          }),
    [rows, lines],
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /**
   * The directions under a tap that landed on several things (routes, hotspots or both), for a
   * chooser. Empty otherwise. The hotspots hook keeps the hotspot half of the same tap.
   */
  const [candidates, setCandidates] = useState<T[]>([]);
  const [back, setBack] = useState(false); // Vice Versa: every route turned at once.
  const { way, startList } = opts.heldWay ?? HEAD_FIRST_HELD;
  /**
   * What the list lists: under a tap, every line under the finger, a route with nothing drawn the
   * way round shown by its other (the owner's call); behind a trip opened on its own, the routes
   * sharing its end its way round alone (openList).
   */
  const [listing, setListing] = useState<Listing>('every-line');
  /**
   * The kinds of ride the list narrows to (ModeFilterMenu), several at once, none picked being All
   * again with each new list, unless `shouldKeepPicks`; a trip's ‹ list, led by its own route, at All. The
   * map lights what passes them, as the cards show; a hotspot's own card does not follow them.
   */
  const [modePicks, setModePicks] = useState<ModePicks>(NO_PICKS);
  const listRoutes = useCallback(
    (c: T[]) => {
      setCandidates(c);
      setModePicks((picks) => picksForNewList(picks, c, opts.shouldKeepPicks));
      return startList();
    },
    [opts.shouldKeepPicks, startList],
  );
  /**
   * The Selected RouteCard, whose directions alone are lit while no trip is open; with none picked,
   * a list lights every direction it shows, so it never lights nothing (the owner's call). A new
   * list, a map tap, opening a trip and closing let it go.
   */
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  /**
   * What a hotspot's RouteCards show, the way round its ⇄ has them: lit as a
   * list's are, till one of its cards is picked (the owner's call). The card
   * says what it shows, and null once it closes.
   */
  const [cardShows, setCardShows] = useState<readonly string[] | null>(null);
  const flip = useCallback(() => {
    setBack((b) => !b);
    setHighlight(null);
  }, []);
  /** The filter changed: a Selected card is let go, as a new list lets it go (the owner's call). */
  const filterModes = useCallback((picks: ModePicks) => {
    setModePicks(picks);
    setHighlight(null);
  }, []);

  /**
   * Choosing one direction answers the question the chooser was asking, so
   * the list goes — unless `keepList`: the public map's trip card keeps what
   * it was picked from behind it, the list or a hotspot's card, for its ‹ (as
   * the owner's frames draw it); ‹ is then `select(null, { keepList: true
   * })`. A Selected card is let go either way, so ‹ comes back to every card
   * at rest (the owner's call).
   */
  const select = useCallback((id: string | null, opts: { keepList?: boolean } = {}) => {
    setSelectedId(id);
    setHighlight(null);
    if (!opts.keepList) setCandidates([]);
  }, []);

  /**
   * Lists `directions` with nothing chosen: the way round `showing` goes, at All, as the studio
   * leaves a trip opened on its own for those sharing its head or tail (the public map goes back to
   * the map); or a route picked in search `both-ways`, the filter kept unless it hides that route.
   */
  const openList = useCallback(
    (directions: readonly T[], showing: T, as: Listing = 'way-round') => {
      setSelectedId(null);
      setCandidates([...directions]);
      setModePicks((picks) => picksForNewList(picks, directions, as === 'both-ways'));
      setBack(way(showing, directions)); // By the rule held, as the ‹ that offered it (tripBack).
      setListing(as);
      setHighlight(null);
    },
    [setBack, way],
  );

  // The full lines asked for, and those whose read failed.
  const requestedRef = useRef(new Set<string>());
  const failedRef = useRef(new Set<string>());
  // Kept from an effect declared before the routes' fit below, which reads it.
  const isDrawing = opts.drawing ?? false;
  const drawingRef = useRef(isDrawing);
  useEffect(() => {
    drawingRef.current = isDrawing;
  }, [isDrawing]);
  // A chooser left open when drawing starts would come back, stale, after
  // it: let go in the render drawing starts (the last value kept to tell).
  const [wasDrawing, setWasDrawing] = useState(isDrawing);
  if (wasDrawing !== isDrawing) {
    setWasDrawing(isDrawing);
    if (isDrawing) {
      setCandidates([]);
      setHighlight(null);
    }
  }

  // The click handler is bound once; this is how it reads today's directions.
  const byId = useRef(new Map<string, T>());
  useEffect(() => {
    byId.current = new Map(directions.map((v) => [v.id, v]));
  }, [directions]);

  // The full lines as they come in, handed on together once a frame
  // (perFrame): a list's six lines would be six renders of the whole app,
  // each working out every lit line's stretches, rides and chevrons again.
  // Made once: setLines never changes. A reload drops what has not been
  // handed on, as `setLines(new Map())` does to what has.
  const arrivals = useRef<PerFrame<string, LineStringGeoJSON> | null>(null);
  arrivals.current ??= perFrame((batch) =>
    setLines((m) => {
      const next = new Map(m);
      for (const [id, line] of batch) next.set(id, line);
      return next;
    }),
  );
  useEffect(() => () => arrivals.current?.clear(), []);

  // Which load is the latest: only its answer is taken. Two loads can be out
  // at once (the studio reloads after each signboard change), and an earlier
  // one answering last would put back what the later one no longer has.
  const latestLoad = useRef(0);
  const reload = useCallback(async () => {
    const thisLoad = ++latestLoad.current;
    setLoading(true);
    try {
      const next = await load();
      if (thisLoad !== latestLoad.current) return;
      setRows(next);
      setLines(new Map());
      arrivals.current?.clear();
      requestedRef.current.clear();
      failedRef.current.clear();
      setError(null);
    } catch (e) {
      if (thisLoad === latestLoad.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      // Still loading while a later load is out.
      if (thisLoad === latestLoad.current) setLoading(false);
    }
  }, [load]);

  // Once for each loader, however many times React runs the effect: twice
  // as a page mounts in development (load-once.ts).
  const loadedBy = useRef<typeof load | null>(null);
  useEffect(() => {
    loadOnce(loadedBy, load, () => void reload());
  }, [load, reload]);

  // What is shown and what is lit (routes-shown.ts).
  const showing = useMemo(
    () =>
      showingOf(
        candidates.filter((v) => passesModePicks(v, modePicks)),
        back,
        listing,
        directions,
        cardShows,
        way,
      ),
    [candidates, modePicks, back, listing, directions, cardShows, way],
  );
  // Each kept one array while it holds the same (steady): an unrelated
  // line's arrival lights nothing new, and the chevrons flow on.
  const litNow = useMemo(
    () => litOf(selectedId, highlight?.ids ?? null, directions, showing),
    [selectedId, directions, highlight, showing],
  );
  const litKept = useRef(litNow);
  // eslint-disable-next-line react-hooks/refs -- the last array kept while it holds the same; state would cost the whole app a second render each time it changes
  const litDirections = (litKept.current = steady(litKept.current, litNow));
  const litIdsNow = useMemo(() => litDirections.map((v) => v.id), [litDirections]);
  const litIdsKept = useRef(litIdsNow);
  // eslint-disable-next-line react-hooks/refs -- kept as litDirections is, above
  const lit = (litIdsKept.current = steady(litIdsKept.current, litIdsNow));

  // ----------------------------------------------------------------- layers

  useSavedRoutesLayers(map, rows, lines, opts.hiddenDirectionId, lit);

  // Open on the routes once, on first load, never while drawing (a draft has its own view). The
  // public map opens on a view of its own and keeps it (MapView's `openOn`, framesRoutes).
  const fittedRef = useRef(false);
  useEffect(() => {
    if (!map || fittedRef.current || drawingRef.current || !framesRoutes(map)) return;
    const bounds = routesBounds(directions);
    if (!bounds) return;
    fittedRef.current = true;
    map.fitBounds(bounds, { ...ROUTES_FRAMING, duration: 0 });
  }, [map, directions]);

  // Reading a direction's full line, once. One that failed (offline, never
  // stored) is asked again when it lights, not at every look at the screen.
  const loadLine = opts.loadLine;
  // Only a drawn direction has a line to read. A slot (a return not drawn
  // yet) has no /data/lines/<id>.json; the host answers a missing file with
  // the page, 200, and that would be kept as the line.
  const drawn = useMemo(
    () => new Set(rows.filter((v) => directionLine(v).length > 1).map((v) => v.id)),
    [rows],
  );
  const request = useCallback(
    (id: string) => {
      if (!loadLine || requestedRef.current.has(id) || !drawn.has(id)) return;
      // Kept only if the routes have not been loaded again by the time it comes (line-requests.ts).
      const askedUnder = latestLoad.current;
      requestLine(
        id,
        loadLine,
        { requested: requestedRef.current, failed: failedRef.current },
        () => askedUnder === latestLoad.current,
        (line) => arrivals.current?.add(id, line),
      );
    },
    [loadLine, drawn],
  );

  // What is lit, and the chosen direction, get their full lines: asked
  // whenever what is lit is worked out again (litNow), not only when the kept
  // set (`lit`, steady) changes. So a lit line whose read failed is asked for
  // again: as it lights, and as any other line arrives.
  useEffect(() => {
    for (const id of selectedId ? [...lit, selectedId] : lit) request(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked again whenever what is lit is worked out (litNow), not only when the kept set changes
  }, [request, litNow, selectedId]);

  // So do the directions on screen at street zoom, where an overview's
  // corners would show: a resting line on a street is drawn from its full
  // line (the owner's call). Looked at whenever the map settles.
  useEffect(() => {
    if (!map || !loadLine) return;
    const readInView = () => {
      if (map.getZoom() < FULL_LINES_FROM || !map.getLayer(ROUTES_LINE)) return;
      for (const f of map.queryRenderedFeatures({ layers: RESTING_LAYERS })) {
        const id = String(f.properties?.id ?? '');
        if (id && !failedRef.current.has(id)) request(id);
      }
    };
    readInView();
    map.on('idle', readInView);
    return () => {
      map.off('idle', readInView);
    };
  }, [map, loadLine, request]);
  const fullIds = useMemo(() => new Set(lines.keys()), [lines]);

  // The click handler is bound once; this is how it reads what a tap where
  // directions overlap keeps to (routes-shown.ts).
  const shown = useMemo(() => shownOf(selectedId, lit, showing), [selectedId, lit, showing]);
  const shownRef = useRef<readonly string[]>([]);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  }, [back]);

  // ----------------------------------------------------------------- events

  const lineTaps = useRouteTaps(
    map,
    { drawing: drawingRef, byId, shown: shownRef, back: backRef },
    {
      highlight: setHighlight,
      selectedId: setSelectedId,
      candidates: listRoutes,
      back: setBack,
      listing: setListing,
    },
  );

  const selected = directions.find((v) => v.id === selectedId) ?? null;

  return {
    directions,
    rows, // The directions as loaded: still while full lines come in, so a list measured on them is.
    fullIds, // The directions whose full line has been read, on either map (`loadLine`).
    error,
    loading,
    reload,
    selected,
    select,
    openList,
    candidates,
    back,
    way, // The list's rule for each route's default way.
    listing,
    flip,
    modePicks,
    filterModes,
    highlight,
    lineTaps, // How many times a route's line has been tapped.
    highlightCard: setHighlight,
    showCard: setCardShows,
    lit,
    litDirections,
  };
}
