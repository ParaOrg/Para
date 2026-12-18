import { cn } from '@/shared/utils/cn';

import { LevelIcon } from './vote-icons';
import { LEVEL_MESSAGE, votesCount } from './vote-messages';
import type { ConfidenceLevel, RouteConfidence } from '../model/confidence-level';

/** Each level's colour, a second signal beside its words and its mark. */
const LEVEL_TONE: Record<ConfidenceLevel, string> = {
  high: 'text-content-success',
  mixed: 'text-content-warning',
  low: 'text-content-error',
};

interface RouteConfidenceLineProps {
  /** What the route's votes say (confidenceOf); null under 5 votes, and the line with it. */
  confidence: RouteConfidence | null;
}

/**
 * A route's confidence level, for everyone, once it has 5 votes (ADR 0017): a mark, the level in
 * words and how many votes it stands on. A stand-in look, token only, until the owner draws it.
 */
export function RouteConfidenceLine({ confidence }: RouteConfidenceLineProps) {
  if (!confidence) return null;
  const { level, votes } = confidence;
  return (
    <p
      data-testid="route-confidence"
      data-level={level}
      className="flex items-center gap-2 font-sn-pro text-sm/5 text-text-primary"
    >
      <span className={cn('size-5 shrink-0', LEVEL_TONE[level])}>
        <LevelIcon level={level} />
      </span>
      <span>
        {LEVEL_MESSAGE[level]}
        <span className="text-text-tertiary"> · {votesCount(votes)}</span>
      </span>
    </p>
  );
}
