import { cn } from '@/shared/utils/cn';

import './icons/recording-icons.css';

const ICON = {
  walk: 'recording-icon-walk',
  jeep: 'recording-icon-jeep',
  route: 'recording-icon-route',
  description: 'recording-icon-description',
  info: 'recording-icon-info',
  noLocation: 'recording-icon-no-location',
  others: 'recording-icon-others',
} as const;

interface RecordingIconProps {
  name: keyof typeof ICON;
  /** Its size, as a class: `size-5`. In a Button's icon slot, `size-full`. */
  className: string;
}

/** One of the recording screens' icons, in the colour of the words around it. */
export function RecordingIcon({ name, className }: RecordingIconProps) {
  return <span aria-hidden className={cn('recording-icon', ICON[name], className)} />;
}
