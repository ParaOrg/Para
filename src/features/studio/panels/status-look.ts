import { cn } from '@/shared/utils/cn';

export type StatusTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

const TONE: Record<StatusTone, string> = {
  success: 'bg-para-status-success text-para-text-success',
  warning: 'bg-para-status-warning text-para-text-warning',
  info: 'bg-para-status-info text-para-text-info',
  danger: 'bg-para-status-danger text-para-text-danger',
  neutral: 'bg-para-surface-sunken text-para-text-secondary',
};

/** A status label, 22 tall (the studio's Figma, 10:72). Its word is the sign; the colour goes with it. */
export function statusClasses(tone: StatusTone): string {
  return cn('rounded-md px-2 py-0.75 text-xs/4 font-medium whitespace-nowrap', TONE[tone]);
}

/** A notice inside a panel, in the same colours. */
export function noticeClasses(tone: StatusTone): string {
  return cn('rounded-xl px-3 py-2.5', TONE[tone]);
}
