import { LineNotice } from './line-notice';
import { straightNotice } from '../drawing/router-misses';
import type { Drawing } from '../drawing/use-drawing';

interface StraightNoticeProps {
  draw: Pick<Drawing, 'segments' | 'setStretches'>;
}

/** The stretches the router left straight, and one button that asks for all of them again (D11). */
export function StraightNotice({ draw: { segments, setStretches } }: StraightNoticeProps) {
  const notice = straightNotice(segments);
  if (!notice) return null;
  return (
    <LineNotice
      kind="warning"
      text={notice.text}
      action={{
        label: 'Try again',
        onClick: () => void setStretches(notice.retry, 'snapped'),
      }}
      testId="draw-straight"
    />
  );
}
