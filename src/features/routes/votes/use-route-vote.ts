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

/** What a tap came to, for the account and route it was made with. */
interface Tapped {
  key: string;
  result: VoteResult;
}

/**
 * The trip card's vote on `routeId`: who is signed in, the answer taken, the one on its way, and
 * what the last tap came to. One tap at a time; another answer once taken replaces it. Both are
 * kept by account, so signing in or out in another tab shows that account's own.
 */
export function useRouteVote(routeId: string) {
  const voterId = useVoterId();
  const key = `${voterId ?? ''}:${routeId}`;
  const [sending, setSending] = useState<RouteVoteAnswer | null>(null);
  const [tapped, setTapped] = useState<Tapped | null>(null);
  // Read during render: a saved answer is stored before setTapped asks for the render.
  const chosen = takenThisVisit.get(key) ?? null;
  const outcome = tapped?.key === key ? tapped.result : null;

  const handleVote = (answer: RouteVoteAnswer) => {
    if (sending) return;
    setSending(answer);
    setTapped(null);
    void sendVote({ routeId, answer }, browserVoteDeps).then((result) => {
      if (result === 'saved') takenThisVisit.set(key, answer);
      setSending(null);
      setTapped({ key, result });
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
