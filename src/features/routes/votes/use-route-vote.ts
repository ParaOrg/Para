import { useState } from 'react';

import { browserVoteDeps } from './browser-vote-deps';
import { sendVote } from './send-vote';
import { useVoterId } from './use-voter-id';
import type { VoteResult } from './vote-deps';
import type { RouteVoteAnswer } from '../model/route-vote-schema';

/**
 * The answers taken on this page, by account and route, so a trip opened again shows its own.
 * Kept for the visit only: nothing reads an account's votes back, and the phone keeps no record
 * of how its owner voted.
 */
const takenThisVisit = new Map<string, RouteVoteAnswer>();

/**
 * The trip card's vote on `routeId`: who is signed in, the answer taken, the one on its way, and
 * what the last tap came to. One tap at a time; another answer once taken replaces it.
 */
export function useRouteVote(routeId: string) {
  const voterId = useVoterId();
  const key = `${voterId ?? ''}:${routeId}`;
  const [chosen, setChosen] = useState(() => takenThisVisit.get(key) ?? null);
  const [sending, setSending] = useState<RouteVoteAnswer | null>(null);
  const [outcome, setOutcome] = useState<VoteResult | null>(null);

  const handleVote = (answer: RouteVoteAnswer) => {
    if (sending) return;
    setSending(answer);
    setOutcome(null);
    void sendVote({ routeId, answer }, browserVoteDeps).then((result) => {
      setSending(null);
      setOutcome(result);
      if (result !== 'saved') return;
      takenThisVisit.set(key, answer);
      setChosen(answer);
    });
  };

  return {
    isSignedIn: voterId !== null,
    chosen: voterId === null ? null : chosen,
    sending,
    outcome,
    onVote: handleVote,
  };
}
