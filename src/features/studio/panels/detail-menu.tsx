import { MenuButton } from './menu-button';
import { MoreIcon } from './route-line-icons';
import { DeleteIcon } from '../drawing/draw-toolbar-icons';

interface DetailMenuProps {
  onDelete: () => void;
}

/** A route panel's ⋮, at its title's right, with Delete (Figma 50:1022). */
export function DetailMenu({ onDelete }: DetailMenuProps) {
  return (
    <MenuButton
      label="More"
      look="small-icon"
      icon={<MoreIcon />}
      choices={[{ id: 'delete', label: 'Delete', icon: <DeleteIcon />, isDestructive: true }]}
      onChoose={onDelete}
    />
  );
}
