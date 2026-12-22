import { cn } from '@/shared/utils/cn';

import { entranceSignUrl, entranceSignWidth } from './entrance-sign-svg';
import { entranceName, type EntranceLine, type EntranceWay } from '../model/entrance';

/** The sign's heights on the map: with a station's trip open, as usual, and close in. */
export type EntranceSignSize = 20 | 24 | 28;

export interface EntranceSignProps {
  line: EntranceLine;
  /** The way the entrance serves. The ferry's sign shows a boat whichever it is. */
  way: EntranceWay;
  size?: EntranceSignSize;
  /** The words beside the sign already say which entrance it is, so it is not named again. */
  isDecorative?: boolean;
}

const HEIGHT_CLASS = {
  20: 'h-5',
  24: 'h-6',
  28: 'h-7',
} satisfies Record<EntranceSignSize, string>;

/**
 * Figma's EntranceSign (5417:3987, version A): where people go into a station and the way it
 * serves, on its line's colour. The same picture the map draws (entrance-sign-svg.ts), named by the
 * full words for a screen reader.
 */
export function EntranceSign({ line, way, size = 24, isDecorative = false }: EntranceSignProps) {
  return (
    <img
      src={entranceSignUrl(line, way)}
      alt={isDecorative ? '' : entranceName(line, way)}
      // The picture's own shape, so the sign's room is kept before it loads.
      width={entranceSignWidth(line, way)}
      height={24}
      draggable={false}
      className={cn('block w-auto max-w-none shrink-0 rounded-lg shadow-sm', HEIGHT_CLASS[size])}
    />
  );
}
