import type { DeleteStanding } from './delete-standing';
import { PanelNote } from '../common/panel-note';

const TONE = { busy: 'busy', stopped: 'problem', blocked: 'locked' } as const;

interface DeleteNoteProps {
  /** The last delete asked for, whatever it was of. */
  standing: DeleteStanding | null;
  /** What the panel shows. */
  subjectId: string;
}

/** A delete under way, stopped or refused, over the panel's buttons (Figma 50:1524). */
export function DeleteNote({ standing, subjectId }: DeleteNoteProps) {
  if (standing?.subjectId !== subjectId) return null;
  const { state, text, onRetry } = standing;
  return (
    <PanelNote tone={TONE[state]} action={onRetry && { label: 'Try again', onPress: onRetry }}>
      {text}
    </PanelNote>
  );
}
