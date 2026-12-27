import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { expect, fireEvent, userEvent, waitFor } from 'storybook/test';

import { EntryPointMarks } from './entry-point-marks';
import {
  sampleEntryPoints,
  sampleStation,
  STATION_MIDDLE,
  STATION_RING,
} from './entry-points-story-data';
import type { EntryPoints } from './use-entry-points';

import 'maplibre-gl/dist/maplibre-gl.css';

interface OnAnEmptyMapProps {
  entryPoints: EntryPoints;
}

/** The signs on a real map with an empty inline style, so the story fetches no tiles. */
function OnAnEmptyMap({ entryPoints }: OnAnEmptyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const made = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      center: STATION_MIDDLE,
      zoom: 18,
      attributionControl: false,
      validateStyle: false,
    });
    made.once('load', () => setMap(made));
    return () => made.remove();
  }, []);
  return (
    <div className="relative h-100 w-full bg-para-surface-pressed">
      <div ref={containerRef} className="h-full w-full" />
      <EntryPointMarks map={map} draw={{ controlPoints: STATION_RING, entryPoints }} />
    </div>
  );
}

const station = sampleStation('MRT-3', [
  ['Northbound', 44, 0],
  ['Southbound', -44, 0],
]);
const NORTH = 'Northbound entry point, 44 m east of the middle';

const meta = {
  title: 'Features/Studio/EntryPointMarks',
  component: OnAnEmptyMap,
  parameters: { layout: 'fullscreen' },
  args: { entryPoints: sampleEntryPoints({ station }) },
} satisfies Meta<typeof OnAnEmptyMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At rest: each sign a button, named by its way and where it stands. A click selects it. */
export const AtRest: Story = {
  play: async ({ args, canvas }) => {
    const mark = await canvas.findByRole('button', { name: NORTH });
    await expect(mark).toHaveAccessibleDescription(/^Arrow keys move it 1 m/);
    await userEvent.click(mark);
    await expect(args.entryPoints.select).toHaveBeenCalledWith('1');
  },
};

/** One selected, in the brand's frame, and its last move said. */
export const Selected: Story = {
  args: { entryPoints: sampleEntryPoints({ station, selectedId: '1', spoken: NORTH }) },
  play: async ({ canvas }) => {
    const mark = await canvas.findByRole('button', { name: NORTH });
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('status')).toHaveTextContent(NORTH);
  },
};

/** From the keyboard: arrows step 1 m, with Shift 10, and Delete removes. */
export const Keyboard: Story = {
  play: async ({ args, canvas }) => {
    (await canvas.findByRole('button', { name: NORTH })).focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(args.entryPoints.step).toHaveBeenLastCalledWith('1', 0, 1, false);
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    await expect(args.entryPoints.step).toHaveBeenLastCalledWith('1', -10, 0, false);
    await expect(args.entryPoints.stopStepping).toHaveBeenCalledTimes(2);
    await userEvent.keyboard('{Delete}');
    await expect(args.entryPoints.remove).toHaveBeenCalledWith('1');
  },
};

/** Mid-drag: where it was, a dashed line from there, and how far from the middle it is now. */
export const Dragged: Story = {
  play: async ({ args, canvas }) => {
    const mark = await canvas.findByRole('button', { name: NORTH });
    // No real pointer is down to capture.
    mark.setPointerCapture = () => undefined;
    const box = mark.getBoundingClientRect();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const mouse = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 };
    await fireEvent.pointerDown(mark, { ...mouse, clientX: x, clientY: y });
    await fireEvent.pointerMove(mark, { ...mouse, clientX: x + 60, clientY: y });
    await expect(await canvas.findByText(/^44 m to \d+ m$/)).toBeVisible();
    await expect(await canvas.findByTestId('entry-point-dragged-from')).toBeVisible();
    await expect(args.entryPoints.hold).toHaveBeenLastCalledWith(true);
    // Not let go: the story shows the drag itself.
    await expect(args.entryPoints.move).not.toHaveBeenCalled();
  },
};

/** A drag whose release never came, the window left: the sign is back where it was, and stays. */
export const DragLost: Story = {
  play: async (context) => {
    await Dragged.play?.(context);
    const { args, canvas } = context;
    await fireEvent(window, new Event('blur'));
    await waitFor(() => expect(canvas.queryByTestId('entry-point-dragged-from')).toBeNull());
    await expect(args.entryPoints.hold).toHaveBeenLastCalledWith(false);
    await expect(args.entryPoints.move).not.toHaveBeenCalled();
  },
};

/** While another is being placed, a tap goes through the signs to the map. */
export const Placing: Story = {
  args: { entryPoints: sampleEntryPoints({ station, isPlacing: true }) },
  play: async ({ canvas }) => {
    const mark = await canvas.findByRole('button', { name: NORTH });
    await expect(getComputedStyle(mark).pointerEvents).toBe('none');
  },
};
