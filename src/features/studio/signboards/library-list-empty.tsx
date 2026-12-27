import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';

import { PanelEmpty } from '../common/panel-empty';
import { StudioIcon } from '../common/studio-icon';

type LibraryListEmptyProps =
  { reason: 'no-signboards'; onAdd: () => void } | { reason: 'no-match' };

/** Why the library lists nothing (Figma 186:2230). */
export function LibraryListEmpty(props: LibraryListEmptyProps) {
  switch (props.reason) {
    case 'no-signboards':
      return (
        <PanelEmpty
          icon={<StudioIcon sign="picture" />}
          title="No signboards yet"
          detail="Add the first one."
          action={{ label: 'Add a signboard', onPress: props.onAdd }}
        />
      );
    case 'no-match':
      return (
        <PanelEmpty
          icon={<MagnifierIcon />}
          title="No signboard by that name"
          detail="Check the spelling, or add it as a new signboard."
        />
      );
  }
}
