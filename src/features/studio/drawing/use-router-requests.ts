import { useCallback, useRef, useState } from 'react';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { snapSegments } from './snap';

/** A router request still wanted: the stand-ins its answer will replace. */
interface RouterRequest {
  standIns: Segment[];
  controller: AbortController;
}

/**
 * The drawing's requests to the router (use-gap-resolver.ts asks them): how many are out, each
 * one called off once none of its stand-ins is on the line, and each answer remembered against
 * its stand-in, so that a drawing Undo or Redo brings back (use-history.ts) gets the road, not the
 * stand-in, and is never routed twice.
 */
export function useRouterRequests() {
  /** How many router requests are out. */
  const [snapping, setSnapping] = useState(0);
  const requestsRef = useRef(new Set<RouterRequest>());
  const answersRef = useRef(new WeakMap<Segment, Segment>());

  /**
   * The line is now `line`: a request whose stand-ins are all gone from it is called off. One
   * still waiting for its turn leaves the router's queue (router-queue.ts), one sent is cancelled.
   */
  const callOff = useCallback((line: readonly Segment[]) => {
    for (const request of requestsRef.current) {
      if (!request.standIns.some((s) => line.includes(s))) {
        request.controller.abort();
        requestsRef.current.delete(request);
      }
    }
  }, []);

  /** One request for the routed gaps through `pts`, drawn as `standIns` until `write` answers. */
  const ask = useCallback(
    async (
      pts: LngLat[],
      standIns: Segment[],
      write: (standIn: Segment, answer: Segment) => void,
    ) => {
      const request: RouterRequest = { standIns, controller: new AbortController() };
      requestsRef.current.add(request);
      setSnapping((n) => n + 1);
      try {
        const answer = await snapSegments(pts, request.controller.signal);
        answer.forEach((seg, j) => {
          answersRef.current.set(standIns[j], seg);
          write(standIns[j], seg);
        });
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError')) throw err;
      } finally {
        requestsRef.current.delete(request);
        setSnapping((n) => n - 1);
      }
    },
    [],
  );

  /** The router's answer for a stand-in, once it has come. */
  const answerOf = useCallback((s: Segment) => answersRef.current.get(s), []);

  /** Whether the router has answered for a stand-in, or a request for it is out. */
  const isAsked = useCallback(
    (s: Segment) =>
      answersRef.current.has(s) || [...requestsRef.current].some((r) => r.standIns.includes(s)),
    [],
  );

  return { snapping, callOff, ask, answerOf, isAsked };
}
