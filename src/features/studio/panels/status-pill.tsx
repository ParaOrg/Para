import { STATUS_LABEL, type LineStatus } from './line-detail';
import { statusClasses, type StatusTone } from '../common/status-look';

const TONE = {
  draft: 'warning',
  published: 'success',
  unsaved: 'warning',
} satisfies Record<LineStatus, StatusTone>;

/**
 * What stands of the sidebar's route or hotspot, beside its heading (Figma 5448:3118): not saved
 * yet, a draft stored, or published. The word is the sign; the colour only goes with it.
 */
export function StatusPill({ status }: { status: LineStatus }) {
  return <span className={statusClasses(TONE[status])}>{STATUS_LABEL[status]}</span>;
}
