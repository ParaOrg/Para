import {
  blendPose,
  REST_POSE,
  SOUL_FLIGHT_MS,
  soulPose,
  transformOf,
  type Point,
  type SoulFlight,
  type SoulPose,
} from './soul-flight';

/** The share of a flight that cut another short spent leaving the pose that one had got to. */
const CATCH_UP_SHARE = 0.3;

/** What the player draws on and keeps time by: the ghost's style, and the page's frames and clock. */
export interface FlightStage {
  style: { transform: string };
  requestFrame: (step: (now: number) => void) => number;
  cancelFrame: (frame: number) => void;
  now: () => number;
}

/** The middle in sight's ghost's flights, one at a time (useSoulFlight). */
export interface SoulFlightPlayer {
  /**
   * Plays a flight, the dot's offset read afresh each frame (`dotOffset`; null keeps the last), as
   * the camera may move it; `onDone` told at its end. A flight still playing is cut short, its end
   * told, and this one sets off from where that one had got to.
   */
  fly: (flight: SoulFlight, dotOffset: () => Point | null, onDone: () => void) => void;
  /** Ends a flight now, if one is playing, its end told; the ghost at its place, full size. */
  cut: () => void;
}

/**
 * Plays the soul's flights (soul-flight.ts) on the ghost's transform, from the first frame on. A
 * flight out ends with the ghost at its place; one home leaves it shrunk to nothing in the dot, for
 * the page to hide, till the next cut.
 */
export function soulFlightPlayer(stage: FlightStage): SoulFlightPlayer {
  let pose: SoulPose = REST_POSE;
  let playing: { frame: number; onDone: () => void } | null = null;
  const draw = (next: SoulPose, transform = transformOf(next)) => {
    pose = next;
    stage.style.transform = transform;
  };
  const end = () => {
    const ended = playing;
    if (!ended) return;
    stage.cancelFrame(ended.frame);
    playing = null;
    ended.onDone();
  };

  return {
    fly(flight, dotOffset, onDone) {
      const from = playing ? pose : null;
      end();
      let dot = dotOffset() ?? [0, 0];
      const start = stage.now();
      const current = { frame: 0, onDone };
      playing = current;
      const drawAt = (t: number) => {
        dot = dotOffset() ?? dot;
        const next = soulPose(flight, t, dot);
        draw(from ? blendPose(from, next, Math.min(1, t / CATCH_UP_SHARE)) : next);
      };
      const step = (now: number) => {
        if (playing !== current) return;
        const t = Math.min(1, (now - start) / SOUL_FLIGHT_MS);
        drawAt(t);
        if (t < 1) {
          current.frame = stage.requestFrame(step);
          return;
        }
        if (flight === 'out') draw(REST_POSE, '');
        end();
      };
      drawAt(0);
      current.frame = stage.requestFrame(step);
    },
    cut() {
      draw(REST_POSE, '');
      end();
    },
  };
}
