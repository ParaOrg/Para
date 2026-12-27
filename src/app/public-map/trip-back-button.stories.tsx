import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { cn } from '@/shared/utils/cn';

import { TripBackButton } from './trip-back-button';
import { tripBackRoom } from './trip-back-room';
import type { TripBacksTo } from './use-public-route-cards';

interface CornerProps {
  backsTo: TripBacksTo;
  onBack: () => void;
  /** The update card is up, its 76 at the map's top. */
  isUnderUpdate: boolean;
  /** The map's width: a phone's, or a wide one with the trip docked at its left. */
  width: string;
}

/** The map's top with a trip open: the button over what the trip covers, and the trip gone once pressed. */
function Corner({ backsTo, onBack, isUnderUpdate, width }: CornerProps) {
  const [isOpen, setIsOpen] = useState(true);
  const handleBack = () => {
    setIsOpen(false);
    onBack();
  };
  return (
    <div
      className={cn(
        '@container relative h-80 overflow-clip bg-surface-secondary',
        width,
        tripBackRoom(isOpen, isUnderUpdate, false),
      )}
    >
      <div className="contents">
        <button type="button" className="absolute top-6 left-4 size-12">
          A row
        </button>
        <TripBackButton map={null} backsTo={isOpen ? backsTo : null} onBack={handleBack} />
      </div>
    </div>
  );
}

const meta = {
  title: 'App/PublicMap/TripBackButton',
  component: Corner,
  parameters: { layout: 'fullscreen' },
  args: {
    backsTo: 'map',
    onBack: fn(),
    isUnderUpdate: false,
    width: 'w-98.25',
  },
} satisfies Meta<typeof Corner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Where `el` stands in the map: from its left and its top. */
const placeOf = (el: HTMLElement) => {
  const host = el.closest('.relative.overflow-clip')?.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  return [Math.round(box.left - (host?.left ?? 0)), Math.round(box.top - (host?.top ?? 0))];
};

/** A trip opened from its line, on a phone: 16 in and 24 down. */
export const ToTheMap: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(placeOf(canvas.getByRole('button', { name: 'Back to the map' }))).toEqual([
      16, 24,
    ]);
  },
};

/** Opened from the route list. Pressed once, it goes, and what was under it is in reach. */
export const ToTheRouteList: Story = {
  args: { backsTo: 'list' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Back to the route list' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
    await expect(canvas.queryByTestId('trip-back')).toBeNull();
    const row = canvas.getByRole('button', { name: 'A row' });
    // Covered for a moment, so a double tap's second tap opens nothing; then in reach.
    const isOnTop = () => {
      const box = row.getBoundingClientRect();
      return row.contains(
        document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
      );
    };
    await expect(isOnTop()).toBe(false);
    await waitFor(() => expect(isOnTop()).toBe(true));
  },
};

/** Opened from a hintuan's card. */
export const ToThePlace: Story = { args: { backsTo: 'place' } };

/** Opened from Routes near, whose sheet comes back. */
export const ToTheRoutesNearby: Story = { args: { backsTo: 'near' } };

/** Opened from a way on Go here's list, which comes back as it was. */
export const ToGoHere: Story = { args: { backsTo: 'go-here' } };

/** Under the update card: 12 below its folded 76. */
export const UnderTheUpdateCard: Story = {
  args: { isUnderUpdate: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(placeOf(canvas.getByTestId('trip-back'))).toEqual([16, 112]);
  },
};

/** On a wide map: 16 right of the docked trip's 384 and 16 down. */
export const Wide: Story = {
  args: { width: 'w-280' },
  play: async ({ canvasElement }) => {
    await expect(placeOf(within(canvasElement).getByTestId('trip-back'))).toEqual([400, 16]);
  },
};
