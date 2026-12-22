import { createContext, useContext } from 'react';

import { useAccountGate, type AccountGateState } from './account/use-account-gate';
import { useOtherAccountWatch } from './account/use-other-account-watch';
import { isAccountConfirmed, useAccountQuery } from './api/use-account-query';
import type { EarlierQuestion } from './consent/earlier-recordings-panel';
import { useEarlierQuestion } from './consent/use-earlier-question';
import type { RecordingState } from './recorder/recording-state';
import { useRecording } from './recorder/use-recording';
import { useUploads, type Uploads } from './uploads/use-uploads';

/** What goes on whichever screen shows: the ride, its uploads, and whose they are. */
export interface RecorderHostState {
  /** The recorder, with its GPS watch and its wake lock. */
  recording: RecordingState;
  accountGate: AccountGateState;
  uploads: Uploads;
  /** The question about earlier recordings for the Ready screen, or null when none is open. */
  earlierQuestion: EarlierQuestion | null;
}

export const RecorderHostContext = createContext<RecorderHostState | null>(null);

/** Runs the recorder, its uploads and the account's checks. Called once, by RecorderHost. */
export function useRecorderHostState(): RecorderHostState {
  const recording = useRecording();
  const accountQuery = useAccountQuery();
  const accountGate = useAccountGate();
  useOtherAccountWatch();
  // Having an account is the agreement (CONSENT_VERSION 4): nothing is sent until one is signed
  // in, and recordings made before wait on the phone. Start shows on the session the phone
  // stored; nothing is sent until the session check has its answer (use-account-query.ts), and a
  // send never signs in anonymously.
  const canSend = accountGate === 'ready';
  const canSendNow = canSend && isAccountConfirmed(accountQuery);
  const earlier = useEarlierQuestion(recording.saved, canSend, accountQuery.data?.id ?? null);
  const uploads = useUploads(recording.saved, {
    hasConsent: canSendNow,
    earlier: earlier.choice,
  });
  return { recording, accountGate, uploads, earlierQuestion: earlier.question };
}

/** The recorder and what goes with it, from the RecorderHost around the page. */
export function useRecorderHost(): RecorderHostState {
  const host = useContext(RecorderHostContext);
  if (!host) throw new Error('The recorder is read outside RecorderHost.');
  return host;
}
