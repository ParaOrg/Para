import type { ConsentChoices } from './agreement';
import { ConsentCard } from './consent-card';
import { ConsentText } from './consent-text';
import type { ConsentRefusal, ConsentView } from './use-consent-view';
import type { Recording } from '../storage/recording-schema';
import { mapPageHref } from '../toolbar/map-page';
import { isNotSent } from '../uploads/upload-rules';
import type { UploadStatus } from '../uploads/upload-state';

interface ConsentStepProps {
  view: Exclude<ConsentView, 'checking'>;
  /** The phone's saved recordings, and where each one's upload stands. */
  recordings: readonly Recording[];
  statusOf: (recording: Recording) => UploadStatus;
  /** Throws if the phone refuses to keep the answer. */
  onAgree: (choices: ConsentChoices) => void;
  onRefuse: (refusal: ConsentRefusal) => void;
  onReadAgain: () => void;
}

/** Record until the account has agreed to be recorded: the text, or the card after a refusal. */
export function ConsentStep({
  view,
  recordings,
  statusOf,
  onAgree,
  onRefuse,
  onReadAgain,
}: ConsentStepProps) {
  if (view === 'text') return <ConsentText onAgree={onAgree} onRefuse={onRefuse} />;
  return (
    // By its own key: from one card to the other, focus starts at the new heading.
    <ConsentCard
      key={view}
      refusal={view}
      waitingCount={recordings.filter((recording) => isNotSent(statusOf(recording))).length}
      mapHref={mapPageHref()}
      onReadAgain={onReadAgain}
    />
  );
}
