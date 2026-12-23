import { InformationIcon } from '@/shared/ui/route-icons';

interface MapStyleCreditsRowProps {
  onOpen: () => void;
}

/**
 * The Map Style card's last row on the public map, which has no ⓘ of its own: the way to the
 * map's credits, the Map Data Source sheet. It looks as the switch rows over it do
 * (MapStyleSwitchRow), the whole of it one button.
 */
export function MapStyleCreditsRow({ onOpen }: MapStyleCreditsRowProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-2 rounded-xl bg-surface-secondary px-3 py-2.5 text-left text-sm leading-5 font-medium text-content-primary"
    >
      <span aria-hidden className="size-5 shrink-0 text-content-quaternary *:size-full">
        <InformationIcon />
      </span>
      Map data sources
    </button>
  );
}
