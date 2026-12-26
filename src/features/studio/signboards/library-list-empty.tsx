import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';

import { PanelEmpty } from '../common/panel-empty';
import { StudioIcon } from '../common/studio-icon';

type LibraryListEmptyProps =
  | { reason: 'no-signboards'; onAdd: () => void }
  | { reason: 'no-match'; search: string }
  | { reason: 'all-have-hotspots' };

/** Why the library lists nothing (Figma 69:1124). */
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
          title={`No signboard matches “${props.search}”`}
          detail="Try another name, or a place it belongs to."
        />
      );
    case 'all-have-hotspots':
      return (
        <PanelEmpty
          icon={<StudioIcon sign="picture" />}
          title="Every signboard has a hotspot"
          detail="So every one is offered on the routes that pass it."
        />
      );
  }
}
