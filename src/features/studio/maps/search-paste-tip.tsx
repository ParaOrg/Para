import { LinkIcon } from '../osm-routes/osm-drawer-icons';

/** Before anything is typed: a pasted spot works too (Figma 65:6). */
export function SearchPasteTip() {
  return (
    <p className="flex gap-2 p-2 text-sm/5 text-para-text-secondary">
      <span aria-hidden className="mt-px size-4.5 shrink-0 *:size-full">
        <LinkIcon />
      </span>
      Paste coordinates, or a Google Maps or OpenStreetMap link, to go to a spot.
    </p>
  );
}
