import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { ShownSignboard } from './shown-signboards';
import { SAMPLE_HOTSPOTS, SAMPLE_SIGNBOARDS, sampleSrc } from './signboard-story-data';
import { SignboardSwitches } from './signboard-switches';

const [FAIRVIEW, BAYAN, LITEX, BUENDIA] = SAMPLE_SIGNBOARDS;

const shown = (...signboards: typeof SAMPLE_SIGNBOARDS): ShownSignboard[] =>
  signboards.map((signboard) => ({
    key: signboard.fileName,
    signboard,
    fileNames: signboard.fileNames,
    src: signboard.src,
  }));

const boards = {
  shown: shown(FAIRVIEW, BAYAN),
  offered: [LITEX, BUENDIA],
  problem: null,
  lockedReason: null,
  switchOn: fn(),
  switchOff: fn(),
  moveBy: fn(() => 0),
};

const meta = {
  title: 'Features/Studio/SignboardSwitches',
  component: SignboardSwitches,
  // At the trip card's width inside its edges; `phone` at a handset's.
  decorators: [
    (Story, ctx) => (
      <div
        className={
          ctx.parameters.phone
            ? 'w-[358px] bg-para-surface-default'
            : 'w-88 bg-para-surface-default'
        }
      >
        <Story />
      </div>
    ),
  ],
  args: {
    boards,
    hotspots: SAMPLE_HOTSPOTS,
    shownTo: 'Shown to commuters going northbound',
    onOpenLibrary: fn(),
    onAdd: fn(),
    onPoint: fn(),
  },
} satisfies Meta<typeof SignboardSwitches>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each board is a switch with its name; pointing at one says which. */
export const ShownAndOffered: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('switch', { name: /SM Fairview/ })).toBeChecked();
    const litex = canvas.getByRole('switch', { name: /Litex Philcoa/ });
    await expect(litex).not.toBeChecked();
    await userEvent.hover(litex);
    await expect(args.onPoint).toHaveBeenLastCalledWith(LITEX);
    await userEvent.click(litex);
    await expect(args.boards.switchOn).toHaveBeenCalledWith(LITEX);
  },
};

/** The order changes without a mouse: the handle's arrow keys, and what they did is said. */
export const MovedByKeyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: 'Move Bayan Simbahan' }).focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(args.boards.moveBy).toHaveBeenCalledWith(args.boards.shown[1], -1);
    await expect(canvas.getByRole('status')).toHaveTextContent('Bayan Simbahan, 1 of 2');
  },
};

/** One board has no order to change. */
export const OneShown: Story = { args: { boards: { ...boards, shown: shown(FAIRVIEW) } } };

export const OnlyOffered: Story = { args: { boards: { ...boards, shown: [] } } };

export const NothingFromItsPlaces: Story = {
  args: { boards: { ...boards, shown: [], offered: [] } },
};

/** Another editor holds the route: what is on is there to read, and why it can't be switched. */
export const RouteHeldByAnother: Story = {
  args: {
    boards: {
      ...boards,
      lockedReason: 'This route is being changed by Ana, so its signboards can’t be switched.',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('switch')).toHaveLength(2);
    for (const toggle of canvas.getAllByRole('switch')) await expect(toggle).toBeDisabled();
    await expect(canvas.queryByRole('button', { name: 'Add a signboard' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'All signboards' })).toBeEnabled();
  },
};

/** A listed file the library does not know is there to be switched off. */
export const NotInTheLibrary: Story = {
  args: {
    boards: {
      ...boards,
      shown: [
        ...shown(FAIRVIEW),
        {
          key: 'old.svg',
          signboard: null,
          fileNames: ['old.svg'],
          src: sampleSrc('OLD', 'BOARD'),
        },
      ],
    },
  },
};

export const Refused: Story = {
  args: {
    boards: {
      ...boards,
      problem: 'It was not switched on. Check your connection and try again.',
    },
  },
};

export const LongNamesPhone: Story = {
  args: {
    boards: {
      ...boards,
      shown: shown({
        ...BUENDIA,
        name: 'MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel',
        hotspotIds: ['sm', 'bayan', 'litex', 'philcoa', 'quiapo'],
      }),
    },
  },
  parameters: { phone: true },
};
