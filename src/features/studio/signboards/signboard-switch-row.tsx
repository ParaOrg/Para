import { useId, type ReactNode } from 'react';

import { Switch } from '@/design-system/primitives/switch';
import { cn } from '@/shared/utils/cn';

import { SignboardPicture } from './signboard-picture';
import { SIGNBOARD_ROW } from './use-switch-focus';

interface SignboardSwitchRowProps {
  /** What its switch is found by once it is switched (useSwitchFocus). */
  id: string;
  src: string;
  name: string;
  /** Under the name: where it is offered, or why it has nowhere. */
  detail: string;
  isOn: boolean;
  onSwitch: () => void;
  /** Pointed at or holding the focus, or no longer: the map shows its board over its hotspot. */
  onPoint: (isPointed: boolean) => void;
  /** What an on row is put in order by; its room is kept on a row with none. */
  handle?: ReactNode;
  /** While a row is dragged: how far this one stands from its place, in px. */
  offset?: number;
  isDragged?: boolean;
}

/** One signboard on the route card (Figma 5485:10213): its picture, name, places and switch. */
export function SignboardSwitchRow({
  id,
  src,
  name,
  detail,
  isOn,
  onSwitch,
  onPoint,
  handle,
  offset = 0,
  isDragged = false,
}: SignboardSwitchRowProps) {
  const nameId = useId();
  return (
    <li
      {...{ [SIGNBOARD_ROW]: id }}
      data-testid="signboard-row"
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      onFocus={() => onPoint(true)}
      onBlur={() => onPoint(false)}
      style={offset ? { transform: `translateY(${offset}px)` } : undefined}
      className={cn(
        'flex h-13.5 w-full items-center gap-3 rounded-lg hover:bg-bg-surface-secondary',
        isDragged && 'relative z-10 bg-bg-surface-secondary shadow-large',
      )}
    >
      <span className="flex w-2 shrink-0 justify-center">{handle}</span>
      <SignboardPicture src={src} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={nameId} className="truncate text-sm/5 font-semibold text-text-primary">
          {name}
        </span>
        <span className="truncate text-xs/4 text-text-tertiary">{detail}</span>
      </span>
      <Switch state={isOn ? 'on' : 'rest'} labelledBy={nameId} onClick={onSwitch} />
    </li>
  );
}
