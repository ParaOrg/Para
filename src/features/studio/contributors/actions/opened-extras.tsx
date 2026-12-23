import type { ContributionStart } from './contribution-start';
import { HintoList } from './hinto-list';
import { PhoneBlock } from './phone-block';
import type { Contribution, ContributionDetail } from '../../data/contributions-read';

interface OpenedExtrasProps {
  contribution: Contribution;
  /** Undefined while read, when the read failed, and once the upload is no longer available. */
  detail: ContributionDetail | undefined;
  /** The database is being asked whether the upload may still be drawn from. */
  isStarting: boolean;
  onStart: (start: ContributionStart) => void;
}

/** The opened upload's hintos, with Draw a hintuan here, and its phone, with Block. */
export function OpenedExtras({ contribution: c, detail, isStarting, onStart }: OpenedExtrasProps) {
  return (
    <>
      {detail && (
        <HintoList
          contributionId={c.id}
          hintos={detail.hintos}
          parts={detail.parts}
          isStarting={isStarting}
          onStart={onStart}
        />
      )}
      {c.contributorId ? (
        <PhoneBlock contributorId={c.contributorId} phoneCode={c.phoneCode ?? 'unknown'} />
      ) : (
        <p>The phone is no longer linked to this upload.</p>
      )}
    </>
  );
}
