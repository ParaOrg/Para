import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';

import { BASEMAPS } from '@/features/routes/map/basemap';
import { BASEMAP_THUMBNAILS } from '@/features/routes/map/basemap-thumbnails';
import { BottomSheet } from '@/shared/ui/bottom-sheet';
import type { Snap } from '@/shared/ui/sheet-gesture';

import { Locator } from './locator';
import type { LocatorNote } from './locator-note';
import type { Locator as State } from './use-locator';

/** A hand-made hook state: the Locator is pure display over it. */
const locator = (over: Partial<State> = {}): State => ({
  status: 'on',
  fix: { at: [121.0467, 14.7478], accuracy: 12, speed: 0, time: 0 },
  heading: null,
  compass: true,
  camera: 'free',
  mode: 'TrackOwnLocation',
  noFix: false,
  isHushed: false,
  isTurnRefused: false,
  tap: fn(),
  look: fn(),
  taps: 0,
  ...over,
});

interface Args {
  snap: Snap | null;
  /** What the page stands in the corner, as the studio's New buttons say it: the pill keeps above. */
  dockFootPx?: number;
  /** Locator's dockCap: `top` over a fitted sheet, the contributor's ride. */
  dockCap?: 'framed' | 'top';
  state: State;
  wide?: boolean;
  isMapLoaded?: boolean;
  /** What the locator has to say: the page's toast says it. */
  onNote?: (note: LocatorNote | null) => void;
}

/**
 * Figma's 393 × 852 frame, a page as the app's root is: the sheet says
 * where its top is here. `wide`: 1280 × 800, past `@float:`, the card
 * floating in the corner.
 */
function Specimen({
  snap,
  state,
  wide = false,
  isMapLoaded = true,
  dockFootPx,
  dockCap,
  onNote,
}: Args) {
  return (
    <div
      data-dock-host
      className={
        '@container relative overflow-clip bg-neutral-200 ' +
        (wide ? 'h-[800px] w-[1280px]' : 'h-[852px] w-[393px]')
      }
      // Set on the host at runtime, as the studio's workshop sets it for NewMenu.
      ref={(host) => {
        if (host && dockFootPx !== undefined)
          host.style.setProperty('--dock-foot', `${dockFootPx}px`);
      }}
    >
      <Locator
        locator={state}
        map={null}
        isMapLoaded={isMapLoaded}
        basemaps={BASEMAPS}
        basemapThumbnails={BASEMAP_THUMBNAILS}
        labelsPlace="map"
        docked={snap !== null}
        dockCap={dockCap}
        onNote={onNote}
      />
      {snap !== null && (
        <BottomSheet
          label="A trip"
          testId="card"
          header={<p className="px-4 pb-3 font-bold">Novaliches</p>}
          onClose={fn()}
          height={{ snap, onSnap: fn() }}
        >
          <p className="px-4 text-sm">The trip's card.</p>
        </BottomSheet>
      )}
    </div>
  );
}

const meta = {
  title: 'Features/Locator/Locator',
  component: Specimen,
  parameters: { layout: 'fullscreen' },
  args: { snap: 0.55, state: locator(), onNote: fn() },
} satisfies Meta<typeof Specimen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ScreenLocationBehavior (3870:5941): 12 above the sheet, raised to the framed height. */
export const AtFramedHeight: Story = {};

/** Following the sheet down to Low. */
export const AtLow: Story = { args: { snap: 'low' } };

/** The sheet let go higher: the button stays at the framed height, under the sheet. */
export const AboveFramedHeight: Story = { args: { snap: 0.8 } };

/** At full height: the sheet covers it. */
export const AtFull: Story = { args: { snap: 'full' } };

/** Over a fitted sheet raised past the framed height (`dockCap` top): it rides on the sheet, in sight. */
export const AboveFramedHeightOverFitted: Story = { args: { snap: 0.8, dockCap: 'top' } };

/** Over a fitted sheet at full height: it stops at DOCK_TOP_CSS, room for it under the status bar, and the sheet covers it. */
export const AtFullOverFitted: Story = { args: { snap: 'full', dockCap: 'top' } };

/** Wide, the card in the corner: bottom right, clear of the credit line, wherever the card is. */
export const Wide: Story = {
  args: {
    wide: true,
    state: locator({ camera: 'tracked', mode: 'TrackedLocation', compass: false }),
  },
};

/** No card: at the map's foot. */
export const NoCard: Story = {
  args: { snap: null, state: locator({ camera: 'tracked', mode: 'TrackedLocation', heading: 30 }) },
};

/** Location on, a fix in: nothing to say. */
export const NothingToSay: Story = {
  play: async ({ args }) => {
    await expect(args.onNote).not.toHaveBeenCalled();
  },
};

/** The browser said no: the page is told, for its toast, and the button stays as it was. */
export const Denied: Story = {
  args: { state: locator({ status: 'denied', fix: null, mode: 'LocationOff' }) },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onNote).toHaveBeenCalledWith({
        id: 'location',
        title: 'Location is off for this site',
        body: 'Allow it in your browser settings, then try again.',
      }),
    );
  },
};

/** This browser has no location to give. */
export const Unavailable: Story = {
  args: { state: locator({ status: 'unavailable', fix: null, mode: 'LocationOff' }) },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onNote).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'location', title: 'Can’t get a location' }),
      ),
    );
  },
};

/** Still asking, and the browser has said "no fix" with none yet. */
export const NoFixYet: Story = {
  args: { state: locator({ status: 'asking', noFix: true, fix: null, mode: 'LocationOff' }) },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onNote).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'location', title: 'No fix yet' }),
      ),
    );
  },
};

/** An iPhone asked for its compass, and they said no: the map stays north up. */
export const TurnRefused: Story = {
  args: {
    state: locator({
      camera: 'tracked',
      mode: 'TrackedLocation',
      compass: false,
      isTurnRefused: true,
    }),
  },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onNote).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'location', title: 'Can’t turn the map' }),
      ),
    );
  },
};

function Tapped() {
  const [mode, setMode] = useState<State['mode']>('TrackOwnLocation');
  const tap = () =>
    setMode(mode === 'TrackedLocation' ? 'TracksTheMapBasedOnCompassFacing' : 'TrackedLocation');
  return <Specimen snap={0.55} state={locator({ mode, tap })} />;
}

/** Each change is said once to a screen reader, whose name for the button says what comes next. */
export const SaidAloud: Story = {
  render: () => <Tapped />,
  play: async ({ canvas, userEvent }) => {
    const aloud = canvas.getByTestId('where-aloud');
    await expect(aloud).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole('button', { name: 'Show where I am' }));
    await expect(aloud).toHaveTextContent('Following you');
    await userEvent.click(canvas.getByRole('button', { name: 'Turn the map the way I face' }));
    await expect(aloud).toHaveTextContent('Map turns with you');
    await userEvent.click(canvas.getByRole('button', { name: 'Put north up' }));
    await expect(aloud).toHaveTextContent('North is up');
  },
};

/** The map-style half tapped: the Map Style card opens up from the pill, the sheet below it. */
export const MapStyleOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Map design' }));
    // It pops in from clear (map-style.css): visible once the pop is under way.
    await waitFor(() => expect(canvas.getByRole('dialog', { name: 'Map Style' })).toBeVisible());
  },
};

/** A tap on the LocatorButton while the card is open closes the card. */
export const LocatorTapClosesMapStyle: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Map design' }));
    // It pops in from clear (map-style.css): visible once the pop is under way.
    await waitFor(() => expect(canvas.getByRole('dialog', { name: 'Map Style' })).toBeVisible());
    await userEvent.click(canvas.getByRole('button', { name: 'Show where I am' }));
    await waitFor(() => expect(canvas.queryByRole('dialog', { name: 'Map Style' })).toBeNull());
  },
};

/** The map still opening, or failed: the map-style half is disabled, the locator still works. */
export const MapNotLoaded: Story = {
  args: { isMapLoaded: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Map design' })).toBeDisabled();
  },
};

/**
 * The studio, no card: its New + stands 88 tall in the corner (--dock-foot,
 * NEW_MENU_DOCK_FOOT's 5.5rem), and the pill stands 12 above it.
 */
export const AboveStudioButtons: Story = {
  args: {
    snap: null,
    dockFootPx: 88,
  },
};
