import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type PointerEvent } from 'react';
import { expect } from 'storybook/test';

import { cursorDeg, cursorOffset } from './cursor-gaze';
import { DOT_PX, LocatorIndicatorOverlay } from './locator-indicator-overlay';
import type { Face, Mood } from './locator-mood';

const meta = {
  title: 'Features/Locator/LocatorIndicatorOverlay',
  component: LocatorIndicatorOverlay,
  decorators: [
    (Story) => (
      <div className="grid min-h-80 min-w-80 place-items-center overflow-clip bg-neutral-200">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LocatorIndicatorOverlay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** As Figma draws it (3870:5247), its beam the soft cone (5576:2743): a 240 circle with its hairline. */
export const AsDrawn: Story = { args: { haloPx: 240, beamDeg: 60 } };

/** On the Dark design, the beam in the circle's lighter purple (5576:2745). */
export const OnDark: Story = {
  args: { haloPx: 70, beamDeg: 60 },
  decorators: [
    (Story) => (
      <div data-map-design="fiord" className="bg-neutral-800 p-24">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const beam = canvasElement.querySelector('[data-part="beam"]');
    if (!beam) throw new Error('no beam drawn');
    const probe = document.createElement('i');
    probe.style.color = 'var(--color-map-locator-indicator-overlay-surface)';
    canvasElement.append(probe);
    const lighter = getComputedStyle(probe).color;
    probe.remove();
    await expect(getComputedStyle(beam).color).toBe(lighter);
  },
};

/** Facing up the screen. */
export const FacingUp: Story = { args: { haloPx: 240, beamDeg: 0 } };

/** No heading — the phone has no compass, or gives none: no beam, even on a walk. */
export const NoHeading: Story = { args: { haloPx: 240, beamDeg: null } };

/** A good fix zoomed out: the circle would hide under the dot, so it is gone. */
export const TightFix: Story = { args: { haloPx: 12, beamDeg: 300 } };

/** Zoomed out to the city: the dot and beam at their smallest, as Google Maps' (indicatorScale). */
export const ZoomedOut: Story = { args: { haloPx: 0, beamDeg: 30, scale: 0.54 } };

/*
 * Its moods and faces (locator-mood.ts): every face it can wear, side by side,
 * to look over; each a story too.
 */
const face = (mood: Mood, f: Face): Story => ({
  args: { haloPx: 0, beamDeg: null, mood, face: f },
});

/** Neutral, mostly: the wandering glance, as drawn. */
export const NeutralGlance = face('neutral', 'glance');
/** Neutral: a curious look up, one eye wider. */
export const NeutralCurious = face('neutral', 'curious');
/** Neutral: wide-eyed. */
export const NeutralSurprised = face('neutral', 'surprised');
/** Neutral, five minutes standing still: dozing, its eyes nearly shut. */
export const NeutralSleepy = face('neutral', 'sleepy');
/** Happy: smiling eyes. */
export const HappySmile = face('happy', 'smile');
/** Happy: smiling, hopping. */
export const HappyHop = face('happy', 'hop');
/** Cross, at a run of taps: scowling eyes, sloping down to the middle, a shake. */
export const AngryGlare = face('angry', 'glare');
/** A tap on the button, glad: squashed, up with smiling eyes, landing with a wobble. */
export const TapBoing = face('happy', 'boing');
/** A tap on the button, now and then cross: puffed up, scowling, shaking it off. */
export const TapHuff = face('angry', 'huff');

const ALL: [Mood, Face][] = [
  ['neutral', 'glance'],
  ['neutral', 'curious'],
  ['neutral', 'surprised'],
  ['neutral', 'sleepy'],
  ['happy', 'smile'],
  ['happy', 'hop'],
  ['angry', 'glare'],
  ['happy', 'boing'],
  ['angry', 'huff'],
];

/** Every face at once, three times the size, named. */
export const AllFaces: Story = {
  args: { haloPx: 0, beamDeg: null },
  render: () => (
    <div className="grid grid-cols-4 gap-x-10 gap-y-12 p-10">
      {ALL.map(([m, f]) => (
        <div key={f} className="flex flex-col items-center gap-8">
          <div className="grid size-24 place-items-center" style={{ scale: 3 }}>
            <LocatorIndicatorOverlay haloPx={0} beamDeg={null} mood={m} face={f} />
          </div>
          <span className="text-xs text-content-tertiary">
            {m} · {f}
          </span>
        </div>
      ))}
    </div>
  ),
};

/*
 * Its gaze at what was just picked (dot-gaze.ts): for three seconds after a
 * route or a hintuan is picked, the eyes turn the way to it, on the screen or
 * off it; the face stays. A gaze is a heading, degrees clockwise from north,
 * as the beam's is.
 */
const gazing = (gazeDeg: number, mood: Mood = 'neutral', f: Face = 'glance'): Story => ({
  args: { haloPx: 0, beamDeg: null, mood, face: f, gazeDeg },
});

/** At a route to the east. */
export const GazesEast = gazing(90);
/** At a route to the west. */
export const GazesWest = gazing(270);
/** At a hintuan to the north. */
export const GazesNorth = gazing(0);
/** At a hintuan to the south-west. */
export const GazesSouthWest = gazing(225);
/** Glad, and gazing: smiling eyes, turned to the route. */
export const GazesWhileHappy = gazing(90, 'happy', 'smile');
/** Cross, and gazing: scowling eyes, turned to the route. */
export const GazesWhileCross = gazing(270, 'angry', 'glare');

const WAYS: [string, number | null][] = [
  ['north-west', 315],
  ['north', 0],
  ['north-east', 45],
  ['west', 270],
  ['wandering', null],
  ['east', 90],
  ['south-west', 225],
  ['south', 180],
  ['south-east', 135],
];

/** Every way it gazes, three times the size, around the wandering eyes it goes back to. */
export const AllGazes: Story = {
  args: { haloPx: 0, beamDeg: null },
  render: () => (
    <div className="grid grid-cols-3 gap-x-10 gap-y-12 p-10">
      {WAYS.map(([name, deg]) => (
        <div key={name} className="flex flex-col items-center gap-8">
          <div className="grid size-24 place-items-center" style={{ scale: 3 }}>
            <LocatorIndicatorOverlay haloPx={0} beamDeg={null} gazeDeg={deg} />
          </div>
          <span className="text-xs text-content-tertiary">{name}</span>
        </div>
      ))}
    </div>
  ),
};

/**
 * Every face gazing one way: a face changes every few seconds, so on a phone
 * each of these is met during a gaze. North is where a face that holds its
 * eyes up (curious) would leave the dot, were the eyes not brought to the
 * middle first.
 */
const facesGazing = (gazeDeg: number): Story => ({
  args: { haloPx: 0, beamDeg: null },
  render: () => (
    <div className="grid grid-cols-4 gap-x-10 gap-y-12 p-10">
      {ALL.map(([m, f]) => (
        <div key={f} className="flex flex-col items-center gap-8">
          <div className="grid size-24 place-items-center" style={{ scale: 3 }}>
            <LocatorIndicatorOverlay
              haloPx={0}
              beamDeg={null}
              mood={m}
              face={f}
              gazeDeg={gazeDeg}
            />
          </div>
          <span className="text-xs text-content-tertiary">
            {m} · {f}
          </span>
        </div>
      ))}
    </div>
  ),
});

/** Every face, gazing east. */
export const AllFacesGazing = facesGazing(90);
/** Every face, gazing north. */
export const AllFacesGazingNorth = facesGazing(0);

/*
 * The way the phone faces (eyesDeg in dot-gaze.ts): with a heading, the beam
 * shows and the eyes look along it; a pick's gaze wins while it lasts.
 */

/** Facing east: the beam and the eyes both point east. */
export const LooksTheWayItFaces: Story = { args: { haloPx: 240, beamDeg: 90 } };

/** Facing east, a hintuan just picked to the north: the gaze wins for its three seconds. */
export const GazeOverHeading: Story = { args: { haloPx: 240, beamDeg: 90, gazeDeg: 0 } };

/** The map at a bearing: the overlay lies on it north up, so it turns with the map, as LocatorOnMap's marker does. */
const onMapAt = (bearing: number, beamDeg: number): Story => ({
  args: { haloPx: 0, beamDeg },
  render: () => (
    <div className="flex flex-col items-center gap-16 p-10">
      <div
        className="grid size-24 place-items-center"
        style={{ rotate: `${-bearing}deg`, scale: 3 }}
      >
        <LocatorIndicatorOverlay haloPx={0} beamDeg={beamDeg} />
      </div>
      <span className="text-xs text-content-tertiary">
        facing {beamDeg}°, the map turned to {bearing}°
      </span>
    </div>
  ),
});

/** Facing east on a map turned to 45°: the beam and the eyes point east on the ground, 45° right of up on the screen. */
export const OnAMapAtABearing = onMapAt(45, 90);

/** The compass view: the map turns with the phone, so the beam and the eyes look up the screen. */
export const InTheCompassView = onMapAt(200, 200);

/** Dozing on a compass phone: the eyes keep their lowered, sleepy place, moved the way the phone faces. */
export const SleepyLooksTheWayItFaces: Story = {
  args: { haloPx: 0, beamDeg: 90, mood: 'neutral', face: 'sleepy' },
};

/** Every face on a compass phone facing east: each keeps its own eyes, moved east. */
export const AllFacesLookingEast: Story = {
  args: { haloPx: 0, beamDeg: 90 },
  render: () => (
    <div className="grid grid-cols-4 gap-x-10 gap-y-12 p-10">
      {ALL.map(([m, f]) => (
        <div key={f} className="flex flex-col items-center gap-8">
          <div className="grid size-24 place-items-center" style={{ scale: 3 }}>
            <LocatorIndicatorOverlay haloPx={0} beamDeg={90} mood={m} face={f} />
          </div>
          <span className="text-xs text-content-tertiary">
            {m} · {f}
          </span>
        </div>
      ))}
    </div>
  ),
};

/*
 * On a computer, the eyes follow the mouse over the map (cursor-gaze.ts),
 * here over the box: toward the cursor, as far as a gaze, straight out with
 * the cursor on the dot, and back to wandering once it leaves.
 */
function FollowingTheCursor() {
  const [look, setLook] = useState<{ x: number; y: number } | null>(null);
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const middle = { x: box.width / 2, y: box.height / 2 };
    const cursor = { x: e.clientX - box.left, y: e.clientY - box.top };
    setLook(cursorOffset(cursorDeg(middle, cursor, 0, 0, DOT_PX / 2)));
  };
  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setLook(null)}
      data-cursor={look ? '' : undefined}
      style={look ? { '--cursor-x': `${look.x}px`, '--cursor-y': `${look.y}px` } : undefined}
      className="grid size-80 place-items-center"
    >
      <LocatorIndicatorOverlay haloPx={0} beamDeg={null} />
    </div>
  );
}

/** Move the mouse over the box: the eyes follow it. */
export const FollowsTheCursor: Story = {
  args: { haloPx: 0, beamDeg: null },
  render: () => <FollowingTheCursor />,
};
