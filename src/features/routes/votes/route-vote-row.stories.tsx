import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RouteVoteRow } from './route-vote-row';

/**
 * "Is this route right?" at the foot of the public map's trip card, on a phone-wide sheet, 16 in.
 * A stand-in look (ADR 0017) until the owner draws it. The trip card's hook does the sending, so
 * here a tap only calls onVote.
 */
const meta = {
  title: 'Features/Routes/RouteVoteRow',
  component: RouteVoteRow,
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-surface px-4 py-4">
        <Story />
      </div>
    ),
  ],
  args: { isSignedIn: true, chosen: null, sending: null, outcome: null, onVote: fn() },
} satisfies Meta<typeof RouteVoteRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Signed in, no answer yet: the three answers, none pressed. A tap sends one. */
export const SignedIn: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const yes = canvas.getByRole('button', { name: 'Yes' });
    await expect(yes).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(canvas.getByRole('button', { name: 'Maybe' }));
    await expect(args.onVote).toHaveBeenCalledWith('maybe');
  },
};

/** No account on this phone: the way to Account, no buttons. */
export const SignedOut: Story = {
  args: { isSignedIn: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Yes' })).toBeNull();
    await expect(canvas.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/contribute/',
    );
  },
};

/** On its way: every answer waits, keeping focus, and the row says which one is going. */
export const Sending: Story = {
  args: { sending: 'yes' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const no = canvas.getByRole('button', { name: 'No' });
    await expect(no).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(no);
    await expect(no).toHaveFocus();
    await expect(args.onVote).not.toHaveBeenCalled();
    await expect(canvas.getByRole('status')).toHaveTextContent('Sending Yes…');
  },
};

/** Taken just now: pressed, with a tick, and how to change it. */
export const Saved: Story = {
  args: { chosen: 'yes', outcome: 'saved' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Yes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('status')).toHaveTextContent('Thanks, you said Yes.');
  },
};

/** Taken earlier on this visit, the trip opened again. */
export const TakenEarlier: Story = { args: { chosen: 'no' } };

/** Offline: not sent, and what to do. The answer taken before stays pressed. */
export const Offline: Story = {
  args: { chosen: 'maybe', outcome: 'offline' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent("You're offline");
  },
};

/** The Worker or the database did not take it. */
export const CouldNotSend: Story = { args: { outcome: 'unavailable' } };

/** Too many answers from this account or this address in a minute. */
export const SlowDown: Story = { args: { outcome: 'slow_down' } };

/** The sign-in has ended since the page read it: the way to Account again. */
export const SignInEnded: Story = {
  args: { outcome: 'signed_out' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Your sign-in has ended/)).toBeVisible();
  },
};
