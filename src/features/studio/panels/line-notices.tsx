import { LineNotice } from './line-notice';
import type { useSavePanel } from './use-save-panel';

interface LineNoticesProps {
  panel: ReturnType<typeof useSavePanel>;
}

/** What the line being drawn has to say of the route's other way (the studio's Figma, D8). */
export function LineNotices({ panel }: LineNoticesProps) {
  const { sameWay, loopSoFar } = panel.otherWay;
  return (
    <>
      {sameWay && <LineNotice kind="warning" text={sameWay} testId="draw-same-way" />}
      {loopSoFar.map((text) => (
        <LineNotice key={text} kind="info" text={text} testId="draw-gap-notice" />
      ))}
    </>
  );
}
