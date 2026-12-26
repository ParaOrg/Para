import { SearchBox } from './search-box';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface OsmSearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

/** The table's search: as wide as Figma's 440 on a computer, 360 on a tablet, a phone's own width. */
export function OsmSearchField({ value, onChange }: OsmSearchFieldProps) {
  const isPhone = useIsPhoneScreen();
  return (
    <div className="w-full sm:w-90 lg:w-110">
      <SearchBox
        aria-label="Search OSM routes"
        placeholder={
          isPhone ? 'Name, ref or place' : 'Name, ref, from or to, operator, relation id'
        }
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
