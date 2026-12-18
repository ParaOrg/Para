import type { VoteResult } from './vote-deps';
import type { ConfidenceLevel } from '../model/confidence-level';
import type { RouteVoteAnswer } from '../model/route-vote-schema';

/** The answers as the buttons and the row's words name them. */
export const ANSWER_LABEL: Record<RouteVoteAnswer, string> = {
  yes: 'Yes',
  maybe: 'Maybe',
  no: 'No',
};

/** Where the contributor page's Account tab signs a commuter in. */
export const ACCOUNT_HREF = '/contribute/';

/** What a tap that did not go through came to, and what to do: said under the buttons. */
export const PROBLEM_MESSAGE: Record<Exclude<VoteResult, 'saved' | 'signed_out'>, string> = {
  offline: "You're offline, so your answer wasn't sent. Try again once you're back online.",
  slow_down: 'Too many answers in a short time. Wait a minute, then try again.',
  busy: 'Lots of riders are answering right now. Try again later.',
  unknown_route: "This route is no longer on the map, so it can't take answers.",
  unavailable: "Your answer couldn't be sent. Try again in a moment.",
};

/** Signed out: why the buttons are not there. */
export const SIGN_IN_MESSAGE = 'Sign in on Account to say whether this route is right.';
/** A sign-in that has ended since the page read it: the Worker or Supabase refused its token. */
export const SIGNED_OUT_MESSAGE = 'Your sign-in has ended. Sign in again on Account to answer.';

/** The answer taken: whether it was just now or earlier on this visit. */
export const takenMessage = (answer: RouteVoteAnswer, isJustNow: boolean): string =>
  isJustNow
    ? `Thanks, you said ${ANSWER_LABEL[answer]}. It counts from the map's next update; tap another answer to change it.`
    : `You said ${ANSWER_LABEL[answer]}. Tap another answer to change it.`;

/** A route's confidence level in words, beside its icon (never its colour alone). */
export const LEVEL_MESSAGE: Record<ConfidenceLevel, string> = {
  high: 'Most riders say this route is right',
  mixed: 'Riders are split on this route',
  low: 'Most riders say this route is wrong',
};

export const votesCount = (votes: number): string => (votes === 1 ? '1 vote' : `${votes} votes`);
