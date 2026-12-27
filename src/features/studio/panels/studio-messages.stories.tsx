import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { boxesLeftMessage } from './boxes-left-message';
import { saveMessage } from './save-toast';
import { StudioMessages } from './studio-messages';
import { useMessage, type StudioMessage } from '../common/messages';

interface SaidProps {
  message: StudioMessage | null;
  /** Said after it, a second word. */
  next?: StudioMessage | null;
}

/** The studio's one place for messages, over the foot of a map, with what is said there. */
function Said({ message, next = null }: SaidProps) {
  useMessage('first', message, message);
  useMessage('second', next, next);
  return (
    <div data-map-box className="@container relative h-60 bg-para-surface-sunken">
      <StudioMessages isDocked={false} />
    </div>
  );
}

const onDismiss = fn();
const onRetry = fn();

const meta = {
  title: 'Features/Studio/StudioMessages',
  component: Said,
  parameters: { layout: 'fullscreen' },
  args: { message: null },
  beforeEach: () => {
    onDismiss.mockClear();
    onRetry.mockClear();
  },
} satisfies Meta<typeof Said>;

export default meta;
type Story = StoryObj<typeof meta>;

const PUBLISHED =
  'Published. The Studio map shows it now; the public map changes at the next publish.';

/** Something done: heard politely, no alert, and gone by itself after 5 seconds. */
export const Done: Story = {
  args: { message: saveMessage({ kind: 'success', text: PUBLISHED }, onDismiss) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent(/^Published\./);
    await expect(canvas.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(canvas.queryByTestId('toast')).toBeNull(), { timeout: 7000 });
    await expect(onDismiss).toHaveBeenCalledOnce();
  },
};

/** A problem: red, announced at once, there until it is closed. */
export const Problem: Story = {
  args: {
    message: saveMessage(
      {
        kind: 'problem',
        text: '"Novaliches Bayan" is where Novaliches Bayan – SM Fairview – Lagro via Quirino Highway ends, and where two more routes start. Delete those routes first.',
      },
      onDismiss,
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toBeVisible();
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(onDismiss).toHaveBeenCalledOnce();
  },
};

const boxesLeft = (why: 'draft' | 'failed') =>
  boxesLeftMessage({
    left: ['Philcoa 1', 'Philcoa 2'].map((name) => ({
      id: name,
      name,
      why,
      again: { check: [name], place: [name] },
    })),
    isUpdated: false,
    isRetrying: false,
    onRetry,
  });

/** The boxes a publish left at their place, a line each, and Try again. */
export const BoxesLeft: Story = {
  args: { message: boxesLeft('draft') },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }));
    await expect(onRetry).toHaveBeenCalledOnce();
  },
};

/** Try again pressed: said until it is known whether it worked. */
export const BoxesBeingChecked: Story = {
  args: {
    message: boxesLeftMessage({
      left: [
        {
          id: 'philcoa',
          name: 'Philcoa',
          why: 'unchecked',
          again: { check: ['philcoa'], place: ['philcoa'] },
        },
      ],
      isUpdated: false,
      isRetrying: true,
      onRetry,
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Checking the boxes of Philcoa…')).toBeVisible();
  },
};

/** Try again worked. */
export const BoxesChecked: Story = {
  args: { message: boxesLeftMessage({ left: [], isUpdated: true, isRetrying: false, onRetry }) },
};

/** The newest alone; closed, a problem still true is said again. */
export const TwoInARow: Story = {
  args: { message: boxesLeft('failed'), next: { tone: 'done', text: 'Draft published.' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByTestId('toast')).toHaveLength(1);
    await expect(canvas.getByTestId('toast')).toHaveTextContent('Draft published.');
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
    await expect(canvas.getByRole('alert')).toHaveTextContent('Boxes not updated');
  },
};

/** Under way: a spinner, and no ✕. */
export const Busy: Story = {
  args: { message: { tone: 'busy', text: 'Publishing 2 routes…' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};

/** What the locator has to say. */
export const Note: Story = {
  args: {
    message: {
      tone: 'note',
      text: 'Location is off for this site',
      detail: 'Allow it in your browser settings, then try again.',
    },
  },
};

export const Offline: Story = {
  args: {
    message: { tone: 'offline', text: 'You’re offline. Keep drawing, and save once you’re back.' },
  },
};

/** On a phone, at the top and as wide as the screen. */
export const Phone: Story = {
  args: Problem.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    if (window.matchMedia('(width >= 40rem)').matches) return;
    const { width } = within(canvasElement).getByTestId('toast').getBoundingClientRect();
    await expect(width).toBe(window.innerWidth - 24);
  },
};

/** Nothing to say: nothing shown. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('toast')).toBeNull();
  },
};
