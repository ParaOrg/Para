import { ArrowRightIcon } from '@/shared/ui/route-icons';

/** The arrow of a way back: the map's own arrow, turned round. */
export function BackArrow() {
  return (
    <span className="block rotate-180 *:size-full">
      <ArrowRightIcon />
    </span>
  );
}
