import { AuthNotice, type AuthNoticeSign } from './auth-notice';
import type { AuthProblem, AuthProblemKind } from './auth-problem';

const SIGN: Record<AuthProblemKind, AuthNoticeSign> = {
  refused: 'alert',
  busy: 'clock',
  bot: 'alert',
  offline: 'offline',
  link: 'alert',
  other: 'alert',
};

interface ProblemNoticeProps {
  problem: AuthProblem | null;
}

/** A failed Auth call on a line of its own, unless it is about what was typed: its field says that. */
export function ProblemNotice({ problem }: ProblemNoticeProps) {
  if (!problem || problem.kind === 'refused') return null;
  return <AuthNotice sign={SIGN[problem.kind]} message={problem.message} />;
}
