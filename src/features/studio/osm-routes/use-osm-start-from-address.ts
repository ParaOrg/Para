import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import * as z from 'zod/mini';

import { useOsmRouteQuery } from './use-osm-route-query';
import type { OsmRouteStart } from './use-osm-route-start';
import { STUDIO_ADDRESS_EVENT } from '../maps/studio-view';

/** `?osm-start=<relation id>`: the OSM routes page's "Start a Para route from it". */
export const OSM_START_PARAM = 'osm-start';

/** A relation id: a whole number from 1. */
const relationIdSchema = z.string().check(z.regex(/^[1-9]\d{0,11}$/));

/** One ask from the address; a new object each time, so the same route can be asked again. */
interface StartAsk {
  id: number;
}

function askFrom(search: string): StartAsk | null {
  const parsed = relationIdSchema.safeParse(new URLSearchParams(search).get(OSM_START_PARAM));
  return parsed.success ? { id: Number(parsed.data) } : null;
}

/** The address of a drawing started from an OSM route, on the Playground. */
export function osmStartAddress(id: number): string {
  return `?map=playground&${OSM_START_PARAM}=${id}`;
}

/**
 * Starts a drawing from the OSM route the address names, once the map is there and the route's
 * file is read, as the picker's Start does (useOsmRouteStart's begin); then takes the ask out of
 * the address, so a reload or Back does not start it again. A route whose file cannot be read
 * starts nothing, and `onFailed` says so.
 */
export function useOsmStartFromAddress(
  map: MapLibreMap | null,
  osmStart: OsmRouteStart,
  onFailed: () => void,
): void {
  const [ask, setAsk] = useState(() => askFrom(window.location.search));
  const answered = useRef<StartAsk | null>(null);
  const route = useOsmRouteQuery(ask?.id ?? null);

  useEffect(() => {
    const handleAddress = () => setAsk(askFrom(window.location.search));
    window.addEventListener('popstate', handleAddress);
    window.addEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    return () => {
      window.removeEventListener('popstate', handleAddress);
      window.removeEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    };
  }, []);

  const { begin } = osmStart;
  useEffect(() => {
    if (!ask || answered.current === ask || !map) return;
    if (!route.data && !route.isError) return;
    answered.current = ask;
    const url = new URL(window.location.href);
    url.searchParams.delete(OSM_START_PARAM);
    window.history.replaceState(window.history.state, '', url);
    if (route.data) begin(route.data);
    else onFailed();
  }, [ask, map, route.data, route.isError, begin, onFailed]);
}
