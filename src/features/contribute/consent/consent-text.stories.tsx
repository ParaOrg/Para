import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ConsentText } from './consent-text';
import { CONSENT_PROBLEMS, CONSENT_TEXT } from './consent-words';

const meta = {
  title: 'Features/Contribute/ConsentText',
  component: ConsentText,
  args: { onAgree: fn(), onRefuse: fn() },
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ConsentText>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing ticked beforehand; Agree is faded until "I am 18 or older" is. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    for (const box of within(canvasElement).getAllByRole('checkbox')) {
      await expect(box).not.toBeChecked();
    }
  },
};

/** The tick alone is enough to agree: both choices stay a no. */
export const Ticked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: CONSENT_TEXT.isAdult }));
    await userEvent.click(canvas.getByRole('button', { name: CONSENT_TEXT.agree }));
    await expect(args.onAgree).toHaveBeenCalledWith({ maySell: false, mayTrain: false });
  },
};

/** Each choice goes with the yes as it was ticked. */
export const ChoicesTicked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: CONSENT_TEXT.choices.mayTrain }));
    await userEvent.click(canvas.getByRole('checkbox', { name: CONSENT_TEXT.isAdult }));
    await userEvent.click(canvas.getByRole('button', { name: CONSENT_TEXT.agree }));
    await expect(args.onAgree).toHaveBeenCalledWith({ maySell: false, mayTrain: true });
  },
};

/** Agree without the tick: words beside it, and focus on what is missing. */
export const NotTicked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: CONSENT_TEXT.agree }));
    await expect(canvas.getByRole('alert')).toHaveTextContent(CONSENT_PROBLEMS.notTicked);
    await expect(canvas.getByRole('checkbox', { name: CONSENT_TEXT.isAdult })).toHaveFocus();
    await expect(args.onAgree).not.toHaveBeenCalled();
  },
};

/** The phone cannot keep the answer: nothing is agreed, and it says so. */
export const CouldNotKeep: Story = {
  args: {
    onAgree: fn(() => {
      throw new Error('The phone is full.');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: CONSENT_TEXT.isAdult }));
    await userEvent.click(canvas.getByRole('button', { name: CONSENT_TEXT.agree }));
    await expect(canvas.getByRole('alert')).toHaveTextContent(CONSENT_PROBLEMS.notKept);
  },
};

/** With the policy's address known, its link follows the text. */
export const WithPolicyLink: Story = { args: { policyUrl: 'https://example.com/privacy' } };

/** A short, narrow phone: the text scrolls to its last choice, and the tick and Agree stay in view. */
export const ShortPhone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const isSeen = (element: HTMLElement) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const drawn = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      return element.contains(drawn);
    };
    const lastChoice = canvas.getByRole('checkbox', { name: CONSENT_TEXT.choices.mayTrain });
    await expect(isSeen(lastChoice)).toBe(false);
    lastChoice.scrollIntoView({ block: 'nearest' });
    await expect(isSeen(lastChoice)).toBe(true);
    await expect(isSeen(canvas.getByRole('checkbox', { name: CONSENT_TEXT.isAdult }))).toBe(true);
    await expect(isSeen(canvas.getByRole('button', { name: CONSENT_TEXT.agree }))).toBe(true);
  },
  decorators: [
    (Story) => (
      <div className="relative h-[560px] w-[360px] overflow-hidden bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
};
