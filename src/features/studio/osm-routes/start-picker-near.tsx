import { Button } from '@/design-system/primitives/button';
import { PinIcon } from '@/features/routes/search/search-icons';

interface StartPickerNearProps {
  isDisabled: boolean;
  onPress: () => void;
}

/** Lists the routes that pass where the map is centred, in place of a search. */
export function StartPickerNear({ isDisabled, onPress }: StartPickerNearProps) {
  return (
    <div>
      <Button
        variant="secondary"
        size="small"
        label="Routes near the map’s centre"
        firstIcon={<PinIcon />}
        disabled={isDisabled}
        onClick={onPress}
      />
    </div>
  );
}
