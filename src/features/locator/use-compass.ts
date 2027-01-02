import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import { prefersReducedMotion } from '@/shared/utils/motion';
import { noop } from '@/shared/utils/noop';

import { apart, compassHeading } from './locator-motion';

/** A reading turns the map only past this: the sensor shivers by a degree or two. */
const TURN_DEG = 3;
/** With less motion asked for, the map and the beam turn in steps this far apart, each at once. */
const STEP_DEG = 15;
/** How often it is asked whether a tap is over: a browser counts one for about 5 s. */
const TAP_OVER_MS = 1000;
/** How long a first reading may take after the yes, for that tap to still turn the map. */
const FIRST_READING_MS = 2000;

const isTurned = (was: number, now: number): boolean =>
  apart(was, now) >= (prefersReducedMotion() ? STEP_DEG : TURN_DEG);

/**
 * The browser's question before it gives the compass: an iPhone's, and Chrome's since 152, which
 * most often answers it itself. Put outside a tap it prompts no one: it gives an answer it already
 * has, or rejects. `true`, for a heading from north (Safari takes no argument). Null: none to put.
 */
function compassQuestion(): (() => Promise<unknown>) | null {
  const event: unknown = globalThis.DeviceOrientationEvent;
  if (typeof event !== 'function' || !('requestPermission' in event)) return null;
  const ask = event.requestPermission;
  return typeof ask === 'function' ? () => Promise.resolve(ask.call(event, true)) : null;
}

/**
 * `unknown`: not yet looked at whether it is answered; `unasked`: it is not, and a tap would prompt.
 */
type Permission = 'unknown' | 'unasked' | 'granted' | 'refused';

const answered = (answer: unknown) => (answer === 'granted' ? 'granted' : 'refused');

export interface Compass {
  /** The way the phone faces, degrees from north, or null: no sensor, a laptop, refused. */
  heading: number | null;
  /** A tap can turn the map by it: it has been read, or is still to be asked for. */
  canTurn: boolean;
  /** The last tap asked for it, and they said no. */
  isJustRefused: boolean;
  /** Each tap on the button; one that would turn the map asks for the compass, if it is to be asked for. */
  tapped: (isToTurn: boolean) => void;
}

// TODO: treat ~5 s with no reading as no heading, so a sensor that stops hides the beam and lets
// the eyes wander; held back until it is known that every browser keeps sending while the phone
// is still, or a phone held still would lose its heading.
/**
 * The phone's compass while `on`. Readings closer than TURN_DEG to the last are left out, so the
 * camera turning with it is not restarted sixty times a second. `onTurn`: they said yes, and its
 * first reading is in, so the map may turn.
 */
export function useCompass(on: boolean, onTurn: () => void): Compass {
  const [heading, setHeading] = useState<number | null>(null);
  const [permission, setPermission] = useState<Permission>(() =>
    compassQuestion() ? 'unknown' : 'granted',
  );
  const [isJustRefused, setIsJustRefused] = useState(false);
  /** Until when a first reading turns the map. */
  const turnsUntil = useRef(0);

  // An answer the browser already has, taken as the page opens, so the beam needs no tap. Just after
  // a tap the question would prompt, so it waits until that is over.
  useEffect(() => {
    if (permission !== 'unknown') return;
    let timer = 0;
    const look = () => {
      if (navigator.userActivation?.isActive) timer = window.setTimeout(look, TAP_OVER_MS);
      else
        compassQuestion()?.().then(
          (answer) => setPermission(answered(answer)),
          () => setPermission((was) => (was === 'unknown' ? 'unasked' : was)),
        );
    };
    look();
    return () => window.clearTimeout(timer);
  }, [permission]);

  // Listening afresh once allowed: a browser may leave out those who listened before.
  useEffect(() => {
    if (!on) return;
    const absolute = 'ondeviceorientationabsolute' in window;
    const type = absolute ? 'deviceorientationabsolute' : 'deviceorientation';
    const read = (e: Event) => {
      if (!(e instanceof DeviceOrientationEvent)) return;
      // Safari's own field, not in the DOM's types.
      const webkitCompassHeading =
        'webkitCompassHeading' in e && typeof e.webkitCompassHeading === 'number'
          ? e.webkitCompassHeading
          : undefined;
      const h = compassHeading(
        { alpha: e.alpha, absolute: absolute || e.absolute, webkitCompassHeading },
        screen.orientation?.angle ?? 0,
      );
      if (h !== null) setHeading((was) => (was === null || isTurned(was, h) ? h : was));
    };
    window.addEventListener(type, read);
    return () => {
      window.removeEventListener(type, read);
      setHeading(null);
    };
  }, [on, permission]);

  const isRead = heading !== null;
  const turnIfAwaited = useEffectEvent(() => {
    if (performance.now() <= turnsUntil.current) onTurn();
    turnsUntil.current = 0;
  });
  useEffect(() => {
    if (isRead) turnIfAwaited();
  }, [isRead]);

  const isAskable = on && !isRead;
  // A tap asks while it is still unknown too; the button offers it only once it is sure to be asked.
  const canAsk = isAskable && (permission === 'unasked' || permission === 'unknown');
  const tapped = useCallback(
    (isToTurn: boolean) => {
      setIsJustRefused(false);
      if (!isToTurn || !canAsk) return;
      compassQuestion()?.().then((answer) => {
        const now = answered(answer);
        if (now === 'granted') turnsUntil.current = performance.now() + FIRST_READING_MS;
        setIsJustRefused(now === 'refused');
        setPermission(now);
      }, noop); // It would not ask: it is asked at the next tap.
    },
    [canAsk],
  );

  return {
    heading,
    canTurn: isRead || (isAskable && permission === 'unasked'),
    isJustRefused,
    tapped,
  };
}
