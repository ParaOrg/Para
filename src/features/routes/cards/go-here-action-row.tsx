import { ChevronLeftIcon } from '@/shared/ui/route-icons';

interface GoHereActionRowProps {
  label: string;
  onPress: () => void;
}

/**
 * One of the plain rows that end Go here's trip (Figma frame 11, 5392:3816): its words in the brand
 * colour and a chevron, under a hairline, the whole row one button.
 */
export function GoHereActionRow({ label, onPress }: GoHereActionRowProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex w-full items-center border-t border-stroke-secondary px-4 py-3 text-left text-base-lower text-brand-surface outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset"
    >
      <span className="min-w-0 flex-1 wrap-break-word">{label}</span>
      {/* Figma's chevron-right is its chevron-left turned round: the sprite's one drawing does both. */}
      <span aria-hidden className="size-5 shrink-0 rotate-180 text-text-primary *:size-full">
        <ChevronLeftIcon />
      </span>
    </button>
  );
}
