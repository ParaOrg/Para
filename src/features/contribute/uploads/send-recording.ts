import { packRecording } from './packing/pack-recording';
import { FAILED, problemOfError } from './upload-failures';
import type { UploadStatus } from './upload-state';
import { currentSession } from '../api/account-session';
import { uploadContribution } from '../api/contribution-requests';
import { UploadError } from '../api/upload-problem';
import { sentConsentVersion } from '../consent/consent-version';
import { fixOfRow } from '../recorder/recording-fixes';
import type { Recording } from '../storage/recording-schema';
import { loadFixes, updateRecording } from '../storage/recording-store';

export interface SendRecordingEvents {
  /**
   * The recording's account is no longer the one signed in, or withdrew its consent on another
   * phone: Para took nothing, and the recording waits.
   */
  onAccountChanged: () => void;
  /** Para refused the person check's token: a fresh check must come first. */
  onCheckRefused: () => void;
}

/**
 * Sends one recording to Para, whole, and says where its upload then stands. It goes under its own
 * account or not at all: who is signed in is asked just before it leaves, since another tab may
 * have signed in someone else since the page last heard, and it leaves with that session's token.
 */
export async function sendRecording(
  recording: Recording,
  { onAccountChanged, onCheckRefused }: SendRecordingEvents,
): Promise<UploadStatus> {
  try {
    const rows = await loadFixes(recording.id);
    const packed = packRecording(
      recording,
      rows.map(fixOfRow),
      // Sent under the terms it was made with, never under later ones.
      sentConsentVersion(recording.consentVersion),
      Date.now(),
    );
    if (!packed.ok) return { state: 'failed', ...FAILED[packed.reason] };
    const session = await currentSession();
    if (!session || session.accountId !== recording.owner) {
      onAccountChanged();
      return { state: 'waiting' };
    }
    await uploadContribution(session, packed.payload);
    const mark = { state: 'uploaded', at: Date.now(), by: session.accountId } as const;
    // The answer arrived; if keeping the mark fails, the next send answers 'already saved'.
    await updateRecording(recording.id, (stored) => ({ ...stored, upload: mark }));
    return mark;
  } catch (error) {
    if (!(error instanceof UploadError)) console.error('An upload failed.', error);
    const problem = problemOfError(error);
    if (problem === 'withdrawn') {
      onAccountChanged();
      return { state: 'waiting' };
    }
    if (problem !== 'check-failed') return { state: 'failed', ...FAILED[problem] };
    onCheckRefused();
    return { state: 'checking' };
  }
}
