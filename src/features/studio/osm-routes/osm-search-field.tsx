import { cn } from '@/shared/utils/cn';

import { SearchIcon } from './osm-table-icons';
import { FIELD_BOX } from '../common/field-look';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface OsmSearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

/** The table's search: as wide as Figma's 440 on a computer, 360 on a tablet, a phone's own width. */
export function OsmSearchField({ value, onChange }: OsmSearchFieldProps) {
  const isPhone = useIsPhoneScreen();
  return (
    <div
      className={cn(
        FIELD_BOX,
        'flex h-(--studio-field-height) w-full items-center gap-2 rounded-xl px-3 sm:w-90 lg:w-110',
      )}
    >
      <span aria-hidden className="size-5 shrink-0 text-para-icon-primary *:size-full">
        <SearchIcon />
      </span>
      <input
        type="search"
        aria-label="Search OSM routes"
        placeholder={
          isPhone ? 'Name, ref or place' : 'Name, ref, from or to, operator, relation id'
        }
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary"
      />
    </div>
  );
}
