import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AgreementChoices } from './agreement-choices';
import { AgreementScreen } from './agreement-screen';
import type { HeldChoice } from './use-held-choices';
import { AccountError } from '../api/account-problem';
import { waitForHeadingFocus } from '../common/heading-focus-play';
import type { ConsentFacts } from '../consent/consent-facts';
import { CONSENT_TEXT } from '../consent/consent-words';
import {
  AGREEMENT_WORDS,
  CONSENT_CHANGE_PROBLEMS,
  DELETE_RIDES_QUESTION,
  WITHDRAW_QUESTION,
} from '../consent/withdrawal-words';

const DAY = Date.UTC(2026, 11, 23, 3, 0, 0);
const AGREED: ConsentFacts = {
  state: 'agreed',
  at: DAY,
  choices: { maySell: true, mayTrain: false },
};
const WITHDRAWN: ConsentFacts = { state: 'withdrawn', at: DAY };

const held = (isOn: boolean, more: Partial<HeldChoice> = {}): HeldChoice => ({
  isOn,
  error: null,
  isSaved: false,
  isChecking: false,
  isUnconfirmed: false,
  checkAgain: fn(),
  change: fn(),
  ...more,
});

const meta = {
  title: 'Features/Contribute/AgreementScreen',
  component: AgreementScreen,
  parameters: { layout: 'fullscreen' },
  args: {
    facts: AGREED,
    isAsking: false,
    choices: (
      <AgreementChoices choices={{ maySell: held(true), mayTrain: held(false) }} isAsking={false} />
    ),
    isBusy: false,
    error: null,
    areRidesDeleted: false,
    onTryAgain: fn(),
    onAsked: fn(),
    onWithdraw: fn(),
    onDeleteRides: fn(),
    onReadAgreement: fn(),
    onBack: fn(),
  },
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgreementScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The question's own button: the one that opened it, inert under it, has the same words. */
async function confirmWithdrawal(
  canvasElement: HTMLElement,
  answer: string = WITHDRAW_QUESTION.confirm,
) {
  const question = within(canvasElement).getByRole('alertdialog', {
    name: WITHDRAW_QUESTION.title,
  });
  await userEvent.click(within(question).getByRole('button', { name: answer }));
}

/** Agreed (Figma 5425:3632), with the two choices, and the text to read again in place. */
export const Agreed: Story = {
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.readText }));
    await expect(canvas.getByText(CONSENT_TEXT.sections[0].title)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.hideText }));
    await expect(canvas.queryByText(CONSENT_TEXT.sections[0].title)).toBeNull();
  },
};

/**
 * The question (Figma 5425:3676): focus on the safe answer, the box empty, and back to the button.
 * Ticked, the red answer says that the rides go too.
 */
export const Withdraws: Story = {
  play: async ({ canvasElement, args }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    const asker = canvas.getByRole('button', { name: AGREEMENT_WORDS.withdraw.button });
    await userEvent.click(asker);
    const question = within(canvas.getByRole('alertdialog', { name: WITHDRAW_QUESTION.title }));
    const keep = question.getByRole('button', { name: WITHDRAW_QUESTION.cancel });
    await waitFor(() => expect(keep).toHaveFocus());
    await userEvent.click(keep);
    await waitFor(() => expect(asker).toHaveFocus());
    await userEvent.click(asker);
    const tick = canvas.getByRole('checkbox', { name: WITHDRAW_QUESTION.deleteRides });
    await expect(tick).not.toBeChecked();
    await userEvent.click(tick);
    const reopened = within(canvas.getByRole('alertdialog', { name: WITHDRAW_QUESTION.title }));
    await expect(reopened.queryByRole('button', { name: WITHDRAW_QUESTION.confirm })).toBeNull();
    await confirmWithdrawal(canvasElement, WITHDRAW_QUESTION.confirmWithRides);
    await expect(args.onWithdraw).toHaveBeenCalledWith(true);
  },
};

/** The question with a withdrawal that did not go through. */
export const NoSignal: Story = {
  args: { error: CONSENT_CHANGE_PROBLEMS.offline },
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.withdraw.button }));
    await expect(canvas.getByRole('alert')).toHaveTextContent(CONSENT_CHANGE_PROBLEMS.offline);
  },
};

/** Answered, the question goes and focus is on the line that says so. */
export const Answered: Story = {
  render: function Render(args) {
    const [facts, setFacts] = useState<ConsentFacts>(AGREED);
    return <AgreementScreen {...args} facts={facts} onWithdraw={() => setFacts(WITHDRAWN)} />;
  },
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.withdraw.button }));
    await confirmWithdrawal(canvasElement);
    await waitFor(() => expect(canvas.getByRole('heading', { level: 2 })).toHaveFocus());
    await expect(canvas.queryByRole('alertdialog')).toBeNull();
  },
};

/** After withdrawing (Figma 5425:3814): what holds now, the way back, and the rides to delete. */
export const Withdrawn: Story = {
  args: { facts: WITHDRAWN },
  play: async ({ canvasElement, args }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.deleteRides }));
    const question = within(canvas.getByRole('alertdialog', { name: DELETE_RIDES_QUESTION.title }));
    await userEvent.click(question.getByRole('button', { name: DELETE_RIDES_QUESTION.confirm }));
    await expect(args.onDeleteRides).toHaveBeenCalled();
    await userEvent.click(question.getByRole('button', { name: DELETE_RIDES_QUESTION.cancel }));
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.readAgain }));
    await expect(args.onReadAgreement).toHaveBeenCalled();
  },
};

/** The rides sent are gone from Para: said, and no longer offered. */
export const RidesDeleted: Story = { args: { facts: WITHDRAWN, areRidesDeleted: true } };

/** An account that has not agreed can still withdraw for the rides it sent before. */
export const NotAgreed: Story = { args: { facts: { state: 'none' } } };

/** Para is being asked. */
export const Asking: Story = { args: { facts: { state: 'unknown' }, isAsking: true } };

/** Para did not answer, and the phone keeps nothing to go by. */
export const NoAnswer: Story = {
  args: { facts: { state: 'unknown' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.tryAgain }));
    await expect(args.onTryAgain).toHaveBeenCalled();
  },
};

/** A choice Para did not take: the box is as it was, and the line under it says why. */
export const ChoiceNotSaved: Story = {
  args: {
    choices: (
      <AgreementChoices
        choices={{
          maySell: held(true, { error: new AccountError('offline', 'No answer.') }),
          mayTrain: held(false),
        }}
        isAsking={false}
      />
    ),
  },
};

const boxOf = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('checkbox', { name: CONSENT_TEXT.choices.maySell });

/** No answer came, and Para is being asked what it has: the box as tapped, and closed to a tap. */
export const ChoiceChecking: Story = {
  args: {
    choices: (
      <AgreementChoices
        choices={{ maySell: held(false, { isChecking: true }), mayTrain: held(false) }}
        isAsking
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const box = boxOf(canvasElement);
    await userEvent.click(box);
    await expect(box).toHaveAttribute('aria-disabled', 'true');
    await expect(box).toHaveFocus();
    await expect(box).toHaveAccessibleDescription(AGREEMENT_WORDS.checking);
    await expect(within(canvasElement).queryByRole('alert')).toBeNull();
  },
};

/** Para could not be asked either: the box as Para last had it, and Check again, which sends no choice. */
export const ChoiceUnconfirmed: Story = {
  render: function Render(args) {
    const [isUnconfirmed, setIsUnconfirmed] = useState(true);
    return (
      <AgreementScreen
        {...args}
        choices={
          <AgreementChoices
            choices={{
              maySell: held(true, { isUnconfirmed, checkAgain: () => setIsUnconfirmed(false) }),
              mayTrain: held(false),
            }}
            isAsking={false}
          />
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent(AGREEMENT_WORDS.unconfirmed);
    await userEvent.click(canvas.getByRole('button', { name: AGREEMENT_WORDS.checkAgain }));
    // The button goes once it is known, and leaves the focus on the box it was about.
    await waitFor(() => expect(boxOf(canvasElement)).toHaveFocus());
  },
};

/** Check again pressed, and Para being asked: the button stays, with the focus, and does no more. */
export const ChoiceCheckingAgain: Story = {
  args: {
    choices: (
      <AgreementChoices
        choices={{ maySell: held(true, { isUnconfirmed: true }), mayTrain: held(false) }}
        isAsking
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const button = within(canvasElement).getByRole('button', { name: AGREEMENT_WORDS.checkAgain });
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveFocus();
    await expect(boxOf(canvasElement)).toHaveAccessibleDescription(AGREEMENT_WORDS.checking);
  },
};

/** A frame too short for either question, which then scrolls from its hand to its last answer. */
const SHORT_FRAME: NonNullable<Story['decorators']> = [
  (Story) => (
    <div className="relative h-[400px] w-[320px] overflow-hidden">
      <Story />
    </div>
  ),
];

/** The question up is taller than its frame, and both its top and its last answer can be reached. */
async function expectQuestionScrolls(canvasElement: HTMLElement, cancel: string) {
  const question = within(canvasElement).getByRole('alertdialog');
  const isInFrame = (element: Element) => {
    const frame = question.getBoundingClientRect();
    const { top, bottom } = element.getBoundingClientRect();
    return top >= frame.top && bottom <= frame.bottom;
  };
  await expect(question.scrollHeight).toBeGreaterThan(question.clientHeight);
  question.scrollTop = 0;
  await expect(isInFrame(within(question).getByAltText(''))).toBe(true);
  question.scrollTop = question.scrollHeight;
  await expect(isInFrame(within(question).getByRole('button', { name: cancel }))).toBe(true);
}

/** The withdrawal's question on a small phone. */
export const WithdrawsOnAShortPhone: Story = {
  decorators: SHORT_FRAME,
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const asker = within(canvasElement).getByRole('button', {
      name: AGREEMENT_WORDS.withdraw.button,
    });
    await userEvent.click(asker);
    await expectQuestionScrolls(canvasElement, WITHDRAW_QUESTION.cancel);
  },
};

/** The question before deleting the rides sent, on a small phone. */
export const DeletesRidesOnAShortPhone: Story = {
  args: { facts: WITHDRAWN },
  decorators: SHORT_FRAME,
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const asker = within(canvasElement).getByRole('button', { name: AGREEMENT_WORDS.deleteRides });
    await userEvent.click(asker);
    await expectQuestionScrolls(canvasElement, DELETE_RIDES_QUESTION.cancel);
  },
};
