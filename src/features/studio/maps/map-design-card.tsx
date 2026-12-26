import { useId } from 'react';

import { Switch } from '@/design-system/primitives/switch';
import type { Basemap } from '@/features/routes/map/basemap';
import { cn } from '@/shared/utils/cn';

import { ToolCard } from './tool-card';

interface MapDesignCardProps {
  basemaps: readonly Basemap[];
  /** Each design's picture, by its id. */
  thumbnails: Readonly<Record<string, string>>;
  /** The design the map shows now. */
  selectedId: string;
  onSelect: (basemap: Basemap) => void;
  areLabelsShown: boolean;
  onLabelsToggle: () => void;
  areFootbridgesShown: boolean;
  onFootbridgesToggle: () => void;
  onClose: () => void;
}

/**
 * The map's designs as pictures, then the two things that can be switched off (Figma B3,
 * 66:5417). The map changes behind the card as an editor picks, and the card stays until they
 * leave it.
 */
export function MapDesignCard({
  basemaps,
  thumbnails,
  selectedId,
  onSelect,
  areLabelsShown,
  onLabelsToggle,
  areFootbridgesShown,
  onFootbridgesToggle,
  onClose,
}: MapDesignCardProps) {
  return (
    <ToolCard title="Map design" testId="basemap-menu" onClose={onClose}>
      <div className="sm:max-tools-foot:gap-x-2 grid grid-cols-3 justify-items-center gap-x-3 gap-y-3 first:*:justify-self-start">
        {basemaps.map((basemap) => (
          <DesignTile
            key={basemap.id}
            label={basemap.label}
            thumbnail={thumbnails[basemap.id]}
            isSelected={basemap.id === selectedId}
            onSelect={() => onSelect(basemap)}
          />
        ))}
      </div>
      <hr className="shrink-0 border-para-border-subtle" />
      <SwitchRow
        label="Location Labels"
        detail="Names of streets, areas and places"
        isOn={areLabelsShown}
        onToggle={onLabelsToggle}
      />
      <SwitchRow
        label="Footbridges"
        detail="Where people can cross above the road"
        isOn={areFootbridgesShown}
        onToggle={onFootbridgesToggle}
      />
    </ToolCard>
  );
}

interface DesignTileProps {
  label: string;
  thumbnail: string | undefined;
  isSelected: boolean;
  onSelect: () => void;
}

/** One design: its picture and its name, the whole of it one button. */
function DesignTile({ label, thumbnail, isSelected, onSelect }: DesignTileProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className="group/tile flex flex-col items-center gap-1.5 rounded-xl text-sm/5 outline-none"
    >
      <span
        className={cn(
          'block size-24 rounded-[0.8125rem] border p-0.5 group-focus-visible/tile:outline-2 group-focus-visible/tile:outline-offset-2 group-focus-visible/tile:outline-para-border-focus',
          isSelected
            ? 'border-para-border-selected inset-ring inset-ring-para-border-selected'
            : 'border-para-border-subtle group-hover/tile:border-para-border-control',
        )}
      >
        {thumbnail && (
          <img src={thumbnail} alt="" className="size-full rounded-[0.625rem] object-cover" />
        )}
      </span>
      <span
        className={cn(
          'whitespace-nowrap',
          isSelected ? 'font-semibold text-para-text-action' : 'font-medium',
        )}
      >
        {label}
      </span>
    </button>
  );
}

interface SwitchRowProps {
  label: string;
  /** What the switch shows or hides, for someone who does not know the word. */
  detail: string;
  isOn: boolean;
  onToggle: () => void;
}

/** A switch and its words, a press on them flipping it too. */
function SwitchRow({ label, detail, isOn, onToggle }: SwitchRowProps) {
  const labelId = useId();
  const detailId = useId();
  const switchId = useId();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={switchId} className="flex min-w-0 flex-1 flex-col">
        <span id={labelId} className="text-base/6 font-medium">
          {label}
        </span>
        <span id={detailId} className="text-sm/5 text-para-text-secondary">
          {detail}
        </span>
      </label>
      <Switch
        id={switchId}
        state={isOn ? 'on' : 'rest'}
        labelledBy={labelId}
        aria-describedby={detailId}
        onClick={onToggle}
      />
    </div>
  );
}
