import { cn } from '@/shared/utils/cn';

import { RecordingIcon } from '../common/recording-icon';

const SHAPE = {
  /** Over the recording card, on the map (1f, 5448:5990). */
  map: {
    box: 'rounded-2xl-upper px-3.5 py-3 shadow-sm',
    title: 'text-base-lower/6',
    icon: 'size-5.5',
  },
  /** On the Save form (2c, 5449:7516). */
  form: { box: 'rounded-2xl p-3', title: 'text-sm/5', icon: 'size-5' },
} as const;

interface AmberNoticeProps {
  place: keyof typeof SHAPE;
  icon: 'noLocation' | 'info';
  title: string;
  body?: string;
}

/** Something the contributor should know about the recording, where it happens: not an error, and nothing to press. */
export function AmberNotice({ place, icon, title, body }: AmberNoticeProps) {
  const shape = SHAPE[place];
  return (
    <div className={cn('flex gap-2.5 bg-amber-100 font-sn-pro text-amber-800', shape.box)}>
      <RecordingIcon name={icon} className={shape.icon} />
      <div className="min-w-0 flex-1">
        <p className={cn('font-bold', shape.title)}>{title}</p>
        {body && <p className="text-sm/5">{body}</p>}
      </div>
    </div>
  );
}
