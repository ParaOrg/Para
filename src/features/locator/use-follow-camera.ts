import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';

import { offsetInPadding } from '@/features/routes/map/camera-padding';
import { lookAtCommuter } from '@/features/routes/map/camera-subject';
import { COMMUTER_MOVE } from '@/features/routes/map/sheet-move';
import { restingPitch } from '@/features/routes/map/view-mode';
import type { Turn } from '@/shared/hooks/commit-turn';
import type { Snap } from '@/shared/ui/sheet-gesture';

import { commuterCamera, trackedZoom, type Camera, type Fix } from './locator-rules';

interface FollowCameraInput {
  map: MapLibreMap | null;
  fix: Fix | null;
  camera: Camera;
  heading: number | null;
  /** The button's taps, each one a reason to move the camera more slowly. */
  taps: number;
  snap: Snap;
  offsetRef: RefObject<() => [number, number]>;
  /** TrackedLocation's zoom, kept through the compass view and back (useLocator). */
  trackedZoomRef: RefObject<number | null>;
  cameraTurn?: Turn;
}

/**
 * A turn of the phone: it starts fast and slows to its end. The camera's own easing starts slowly, and
 * each reading starts it again, so a phone that kept turning would leave the map far behind.
 */
const TURN = { duration: 200, easing: (t: number): number => 1 - (1 - t) ** 3 };

/**
 * The camera with the commuter (useLocator's), the whole view on every fix, turn and tap
 * (commuterCamera). The tracked view rests at the tilt of the view the commuter chose, 2D's flat or
 * 3D's (restingPitch), read on each move, so the compass view comes back to it and a tilt under way
 * is never stopped halfway.
 */
export function useFollowCamera({
  map,
  fix,
  camera,
  heading,
  taps,
  snap,
  offsetRef,
  trackedZoomRef,
  cameraTurn,
}: FollowCameraInput): void {
  // The camera on the commuter: each fix, each turn of the phone, each tap.
  // The whole view every time, not only the centre: a fix arriving mid-glide
  // would otherwise hotspot the zoom halfway. A finger zooming lets go first,
  // so the zoom is the one the tap chose.
  const lastTaps = useRef(taps);
  // The heading turns only the compass view: north stays up otherwise. And
  // the card's height: the commuter stays clear of it as it moves.
  const turn = camera === 'compass' ? heading : null;
  const lastSnap = useRef(snap);
  const lastCamera = useRef(camera);
  const lastFix = useRef(fix);
  /** When the move a tap or a fix asked for ends: a turn on the way takes what is left of it. */
  const movesUntil = useRef(0);
  useEffect(() => {
    const follow = () => {
      if (!map) return;
      if (!fix || camera === 'free') {
        lookAtCommuter(map, null);
        return;
      }
      // The first reading after a yes moves the camera round as its tap would have.
      const isTap = lastTaps.current !== taps || lastCamera.current !== camera;
      const tapped = isTap || lastSnap.current !== snap;
      const isTurnAlone = !tapped && camera === 'compass' && lastFix.current === fix;
      lastTaps.current = taps;
      lastSnap.current = snap;
      lastCamera.current = camera;
      lastFix.current = fix;
      trackedZoomRef.current ??= trackedZoom(map.getZoom(), fix.at[1]);
      const { duration, ...view } = commuterCamera({
        camera,
        fix,
        turn,
        keptZoom: trackedZoomRef.current,
        mapBearing: map.getBearing(),
        tapped,
        // The view the commuter chose, read now: a tap on 2D/3D since the last fix counts.
        restPitch: restingPitch(),
      });
      const now = performance.now();
      if (!isTurnAlone) movesUntil.current = now + duration;
      map.easeTo(
        {
          ...view,
          duration,
          offset: offsetInPadding(map, offsetRef.current()),
          ...(isTurnAlone
            ? { ...TURN, duration: Math.max(TURN.duration, movesUntil.current - now) }
            : {}),
        },
        // A sheet moving may take over from a follow, never from the flight a tap asked for.
        isTap ? undefined : COMMUTER_MOVE,
      );
      // After the move starts, which lets go of whatever was in view before it.
      lookAtCommuter(map, view);
    };
    // The card's height changed: the camera following the commuter keeps
    // them clear of it, taking over from any overview the page starts in this
    // same commit.
    // The turn of the render this effect is from: a new one comes with each
    // render of the page, and is no reason to move the camera.
    if (cameraTurn) cameraTurn(follow);
    else follow();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cameraTurn is the render's turn, new every render, and no reason to move the camera
  }, [map, fix, camera, turn, taps, snap]);
}
