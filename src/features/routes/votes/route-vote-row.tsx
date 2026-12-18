import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';

import type { VoteResult } from './vote-deps';
import { TickIcon } from './vote-icons';
import {
  ACCOUNT_HREF,
  ANSWER_LABEL,
  PROBLEM_MESSAGE,
  SIGN_IN_MESSAGE,
  SIGNED_OUT_MESSAGE,
  takenMessage,
} from './vote-messages';
import { ROUTE_VOTE_ANSWERS, type RouteVoteAnswer } from '../model/route-vote-schema';

export interface RouteVoteRowProps {
  /** An account is signed in on this phone's contributor page (useVoterId). */
  isSignedIn: boolean;
  /** The answer taken on this visit, shown pressed; null before one is. */
  chosen: RouteVoteAnswer | null;
  /** The answer on its way, while every button waits (aria-disabled, so focus stays put). */
  sending: RouteVoteAnswer | null;
  /** What the last tap came to; null before one, and while one is on its way. */
  outcome: VoteResult | null;
  onVote: (answer: RouteVoteAnswer) => void;
}

/** What the row says under its buttons, by what has happened. */
function statusOf({
  chosen,
  sending,
  outcome,
}: Pick<RouteVoteRowProps, 'chosen' | 'sending' | 'outcome'>): string {
  if (sending) return `Sending ${ANSWER_LABEL[sending]}…`;
  if (outcome && outcome !== 'saved' && outcome !== 'signed_out') return PROBLEM_MESSAGE[outcome];
  if (chosen) return takenMessage(chosen, outcome === 'saved');
  return '';
}

/**
 * "Is this route right?" on the trip card (ADR 0017): Yes, Maybe or No for a signed-in commuter,
 * the answer taken pressed and another tap replacing it; signed out, the way to Account instead.
 * A stand-in look built from the design system's buttons, until the owner draws it.
 */
export function RouteVoteRow({ isSignedIn, chosen, sending, outcome, onVote }: RouteVoteRowProps) {
  const headingId = useId();
  const heading = (
    <h3 id={headingId} className="font-sn-pro text-sm/5 font-medium text-text-primary">
      Is this route right?
    </h3>
  );

  if (!isSignedIn || outcome === 'signed_out') {
    return (
      <div data-testid="route-vote" className="flex flex-col items-start gap-2">
        {heading}
        <p className="font-sn-pro text-sm/5 text-text-tertiary">
          {isSignedIn ? SIGNED_OUT_MESSAGE : SIGN_IN_MESSAGE}
        </p>
        <ButtonLink variant="secondary" size="small" href={ACCOUNT_HREF} label="Sign in" />
      </div>
    );
  }

  return (
    <div data-testid="route-vote" className="flex flex-col items-start gap-2">
      {heading}
      <div
        role="group"
        aria-labelledby={headingId}
        className="flex gap-2 *:aria-disabled:opacity-60"
      >
        {ROUTE_VOTE_ANSWERS.map((answer) => {
          const isChosen = answer === chosen;
          // Not `disabled`: that would drop focus from the button just tapped while it sends.
          const shared = {
            label: ANSWER_LABEL[answer],
            'aria-pressed': isChosen,
            'aria-disabled': sending !== null,
            onClick: () => {
              if (sending === null) onVote(answer);
            },
          };
          return isChosen ? (
            <Button
              key={answer}
              variant="primary"
              size="small"
              firstIcon={<TickIcon />}
              {...shared}
            />
          ) : (
            <Button key={answer} variant="secondary" size="small" {...shared} />
          );
        })}
      </div>
      <p role="status" className="min-h-5 font-sn-pro text-sm/5 text-text-tertiary">
        {statusOf({ chosen, sending, outcome })}
      </p>
    </div>
  );
}
