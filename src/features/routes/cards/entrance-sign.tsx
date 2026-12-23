import { cn } from '@/shared/utils/cn';

import { entranceSignUrl, entranceSignWidth, type EntranceSignSize } from './entrance-sign-svg';
import { entranceName, type Entrance } from '../model/entrance';

interface EntranceSignProps {
  entrance: Entrance;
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
export function EntranceSign({ entrance, size = 24, isDecorative = false }: EntranceSignProps) {
  return (
    <img
      src={entranceSignUrl(entrance)}
      alt={isDecorative ? '' : entranceName(entrance)}
      // The picture's own shape, so the sign's room is kept before it loads.
      width={entranceSignWidth(entrance)}
      height={24}
      draggable={false}
      className={cn('block w-auto max-w-none shrink-0 rounded-lg shadow-sm', HEIGHT_CLASS[size])}
    />
  );
}
