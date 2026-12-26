import { LineNotice } from './line-notice';
import type { Drawing } from '../drawing/use-drawing';

interface BroughtBackNoticeProps {
  draw: Pick<Drawing, 'broughtBack' | 'waiting'>;
}

/**
 * That the drawing was brought back after the page was closed, how old it is, and what of it still
 * waits for the router (the studio's Figma, D12). Gone once its points are changed.
 */
export function BroughtBackNotice({ draw: { broughtBack, waiting } }: BroughtBackNoticeProps) {
  if (!broughtBack) return null;
  const { ago } = broughtBack;
  const text = `Your unsaved drawing is back.${ago ? ` You last changed it ${ago}.` : ''}`;
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <LineNotice kind="info" text={text} testId="draw-brought-back" />
      {waiting > 0 && (
        <LineNotice kind="waiting" text={waitingWords(waiting)} testId="draw-waiting" />
      )}
    </div>
  );
}

function waitingWords(count: number): string {
  return count === 1
    ? '1 stretch is waiting for the router.'
    : `${count} stretches are waiting for the router.`;
}
