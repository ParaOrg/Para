import './locator.css';
import { eyesDeg, gazeOffset } from './dot-gaze';
import { LocatorEyes } from './locator-eyes';
import type { Face, Mood } from './locator-mood';

/**
 * The dot drawn at 24 px in 4 px of white, then grown as a whole, its ring,
 * shadow and face with it, to 28: the same dot, bigger.
 */
const DOT_GROW = 28 / 24;
/** The dot's size on the screen, its ring too: an accuracy circle smaller is hidden under it, so not drawn. */
export const DOT_PX = 32 * DOT_GROW;
/** A circle past this is the whole screen anyway, and a DOM element that big costs. */
const HALO_MAX_PX = 1600;

/**
 * The circle as drawn: the fix's metres on the ground, so it shrinks as the
 * map zooms out and is gone once the dot covers it, as Google Maps' is;
 * never past HALO_MAX_PX. 0: none.
 */
export const haloFor = (px: number, scale = 1) =>
  px < DOT_PX * scale ? 0 : Math.round(Math.min(HALO_MAX_PX, px));

interface Props {
  /** The accuracy circle's width: the fix's 68 % radius, twice, in pixels. */
  haloPx: number;
  /** Which way the beam points, degrees clockwise from the overlay's up — north, on the map. Null: no beam. */
  beamDeg: number | null;
  /** The dot and beam's size against Figma's, 1 at street level (indicatorScale). */
  scale?: number;
  /** How the dot feels, and the face it wears for it (locatorMood); neutral's glance by default. */
  mood?: Mood;
  face?: Face;
  /** Changed by each tap on the button: the dot is drawn afresh, so its reaction plays again. */
  beat?: number;
  /** The dot is a button, to be poked: LocatorOnMap hears the tap (marker-tap.ts). */
  pokeable?: boolean;
  /** Which way its eyes gaze, degrees clockwise from the overlay's up, at what was just picked (dot-gaze.ts). Null: they look the beam's way, or wander with no beam. */
  gazeDeg?: number | null;
}

/**
 * LocatorIndicatorOverlay (Figma 3870:5247): the commuter on the map
 * — a 28 px Brand/surface dot in white, lifted by LocatorDotShadow,
 * breathing, its eyes looking the way the phone faces, or glancing about
 * with no heading (locator.css); a soft beam the way it faces, fading out from
 * it (5576:2743); and the circle the fix is good to, in
 * Map/LocatorIndicatorOverlay/surface with its border's hairline. The circle
 * matters: GPS in Metro Manila is often 20–50 m out, and a dot alone would
 * claim a certainty the phone does not have. Figma's is 240 across; here the
 * circle is the fix's metres.
 */
export function LocatorIndicatorOverlay({
  haloPx,
  beamDeg,
  scale = 1,
  mood = 'neutral',
  face = 'glance',
  beat = 0,
  pokeable = false,
  gazeDeg = null,
}: Props) {
  const lookDeg = eyesDeg(gazeDeg, beamDeg);
  const look = lookDeg === null ? null : gazeOffset(lookDeg);
  const Dot = pokeable ? 'button' : 'div';
  const halo = haloFor(haloPx, scale);
  return (
    <div className="pointer-events-none relative size-0">
      {halo > 0 && (
        <div
          data-part="circle"
          className="absolute top-1/2 left-1/2 -translate-1/2 rounded-full border-[0.6px] border-map-locator-indicator-overlay-border/75 bg-map-locator-indicator-overlay-surface/15"
          style={{ width: halo, height: halo }}
        />
      )}
      {/* The dot and its beam, smaller zoomed out; the circle is metres, and keeps its own size. */}
      <div className="absolute inset-0" style={{ scale }}>
        {beamDeg !== null && (
          <div
            data-part="beam"
            className="locator-beam absolute top-1/2 left-1/2 size-36 -translate-1/2 text-map-locator-indicator-overlay-border"
            style={{ rotate: `${beamDeg}deg` }}
          />
        )}
        {/* A button when it can be poked: the only part of the overlay that takes a tap.
            Grown in a group of its own, as its breathing scales the dot itself. */}
        <div className="absolute inset-0" style={{ scale: DOT_GROW }}>
          <Dot
            key={beat}
            {...(pokeable ? { type: 'button' as const, 'aria-label': 'You are here' } : {})}
            data-mood={mood}
            data-face={face}
            data-gaze={gazeDeg ?? undefined}
            data-look={lookDeg ?? undefined}
            style={look ? { '--gaze-x': `${look.x}px`, '--gaze-y': `${look.y}px` } : undefined}
            className={
              'locator-dot absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-surface p-1 shadow-locator-dot-shadow' +
              (pokeable
                ? ' pointer-events-auto cursor-pointer [-webkit-tap-highlight-color:transparent]'
                : '')
            }
          >
            <div className="relative size-6 overflow-clip rounded-full bg-brand-surface">
              <LocatorEyes />
            </div>
          </Dot>
        </div>
      </div>
    </div>
  );
}
