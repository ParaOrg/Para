import { contributionName, namedEnds } from './contribution-format';
import type { Contribution } from '../data/contributions-read';

interface RecordingNameProps {
  contribution: Contribution;
}

/** A recording's name: its two ends with an arrow between, read out as "to". */
export function RecordingName({ contribution }: RecordingNameProps) {
  const [start, end] = namedEnds(contribution);
  if (!start || !end) return contributionName(contribution);
  return (
    <>
      {start}
      <span aria-hidden> → </span>
      <span className="sr-only"> to </span>
      {end}
    </>
  );
}
