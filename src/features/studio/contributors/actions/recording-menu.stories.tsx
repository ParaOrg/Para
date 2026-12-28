import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { RecordingMenu } from './recording-menu';
import type { PhoneRead } from '../phone-words';

const READ: PhoneRead = {
  info: { uploadCount: 4, blockedAt: null, blockNote: '' },
  isFetching: false,
  hasFailed: false,
};
const BLOCKED: PhoneRead = {
  ...READ,
  info: {
    uploadCount: 4,
    blockedAt: Date.UTC(2026, 0, 26, 4),
    blockNote: 'Sends rides that are walks',
  },
};

const open: Story['play'] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'More' }));
  await motionAtRest(canvasElement);
};

const meta = {
  title: 'Features/Studio/RecordingMenu',
  component: RecordingMenu,
  args: { isHidden: false, phone: { code: 'a697d4', read: READ }, onChoose: fn() },
  decorators: [
    (Story) => (
      <div className="flex h-60 w-96 justify-end bg-para-surface-raised p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RecordingMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The arrows move between the choices, and a choice hands the focus back to ⋮. */
export const Default: Story = {
  play: async (context) => {
    await open(context);
    const canvas = within(context.canvasElement);
    await expect(canvas.getByRole('menuitem', { name: 'Hide this recording' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('menuitem', { name: /^Block phone a697d4/ })).toHaveFocus();
  },
};

export const Choosing: Story = {
  play: async (context) => {
    await open(context);
    await userEvent.keyboard('{End}{Enter}');
    await expect(context.args.onChoose).toHaveBeenCalledWith('delete');
    await expect(within(context.canvasElement).getByRole('button', { name: 'More' })).toHaveFocus();
  },
};

/** Hidden, and its phone blocked: each undoes itself. */
export const HiddenAndBlocked: Story = {
  args: { isHidden: true, phone: { code: 'a697d4', read: BLOCKED } },
  play: async (context) => {
    await open(context);
    const canvas = within(context.canvasElement);
    await expect(canvas.getByRole('menuitem', { name: 'Show again' })).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: /^Unblock phone a697d4/ })).toBeVisible();
  },
};

/** The phone still being read: Block waits for how many it has sent. */
export const ReadingPhone: Story = {
  args: {
    phone: { code: 'a697d4', read: { info: undefined, isFetching: true, hasFailed: false } },
  },
  play: async (context) => {
    await open(context);
    await userEvent.click(
      within(context.canvasElement).getByRole('menuitem', { name: /Reading the phone/ }),
    );
    await expect(context.args.onChoose).not.toHaveBeenCalled();
  },
};

/** It could not be read: reading it again keeps the menu open to see. */
export const PhoneFailed: Story = {
  args: {
    phone: { code: 'a697d4', read: { info: undefined, isFetching: false, hasFailed: true } },
  },
  play: async (context) => {
    await open(context);
    const canvas = within(context.canvasElement);
    await userEvent.click(canvas.getByRole('menuitem', { name: /could not be read/ }));
    await expect(context.args.onChoose).toHaveBeenCalledWith('retry');
    await expect(canvas.getByRole('menu')).toBeVisible();
  },
};

/** A later read failed: what was last read stays, and says so. */
export const PhoneStale: Story = {
  args: { phone: { code: 'a697d4', read: { ...READ, hasFailed: true } } },
  play: open,
};

/** A recording no longer linked to its phone has no phone to block. */
export const NoPhone: Story = { args: { phone: null }, play: open };
