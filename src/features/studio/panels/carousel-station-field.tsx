import { CAROUSEL_LINE } from '@/features/routes/model/busway';

interface CarouselStationFieldProps {
  /** The hintuan's station line: null for a jeep hintuan. */
  line: string | null;
  onChange: (line: string | null) => void;
}

/**
 * Whether a hintuan is an EDSA Carousel station (the studio's Figma, G3): the one line that stops
 * at it is the Carousel's, and a road route still does where its line passes it (servedBy). A
 * train's or the ferry's station comes in by its import with its line fixed, so it shows none.
 */
export function CarouselStationField({ line, onChange }: CarouselStationFieldProps) {
  if (line !== null && line !== CAROUSEL_LINE) return null;
  const isStation = line === CAROUSEL_LINE;
  return (
    <div className="flex flex-col gap-1">
      <label className="flex cursor-pointer items-center gap-2 text-base">
        <input
          type="checkbox"
          className="size-5"
          checked={isStation}
          onChange={(e) => onChange(e.target.checked ? CAROUSEL_LINE : null)}
        />
        EDSA Carousel station
      </label>
      {isStation && (
        <p className="text-sm/5 text-para-text-secondary">Only the Carousel stops here.</p>
      )}
    </div>
  );
}
