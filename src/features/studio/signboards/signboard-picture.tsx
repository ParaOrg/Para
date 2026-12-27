import { cn } from '@/shared/utils/cn';

type PictureSize = 'row' | 'card';

const SIZE = {
  row: 'h-10 w-20',
  card: 'h-16.5 w-full sm:h-20',
} satisfies Record<PictureSize, string>;

interface SignboardPictureProps {
  src: string;
  /** `row`: 80 by 40, beside its name. `card`: as wide as the card it heads. */
  size?: PictureSize;
}

/** A signboard's picture on a small white card, with its name by it, which says it. */
export function SignboardPicture({ src, size = 'row' }: SignboardPictureProps) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      className={cn(
        'shrink-0 rounded-md border border-para-border-default bg-para-surface-default object-contain',
        SIZE[size],
      )}
    />
  );
}
