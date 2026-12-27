import { useShowAgain } from './actions/use-show-again';
import { manilaTime } from './contribution-format';
import type { ContributorsNotice } from './contributors-notice';
import { PanelNote } from '../common/panel-note';

interface HiddenNoticeProps {
  id: string;
  hiddenAt: number;
  hiddenNote: string | null;
  onNotice: (notice: ContributorsNotice) => void;
}

/** On a hidden recording (the studio's Figma, J3): since when, why, and the way to undo it. */
export function HiddenNotice({ id, hiddenAt, hiddenNote, onNotice }: HiddenNoticeProps) {
  const showAgain = useShowAgain(id, onNotice);
  return (
    <PanelNote tone="hidden" action={{ label: 'Show again', onPress: showAgain }}>
      Hidden {manilaTime(hiddenAt)}
      {hiddenNote && `: ${hiddenNote}`}
    </PanelNote>
  );
}
