import { IconButton } from '@/design-system/primitives/icon-button';
import { CloseIcon } from '@/shared/ui/route-icons';

interface CardTitleProps {
  /** What the card is labelled by. */
  id: string;
  title: string;
  onClose: () => void;
}

/** The heading of a card that opens over the map (Figma 66:5417): its name, and ✕ at its right. */
export function CardTitle({ id, title, onClose }: CardTitleProps) {
  return (
    <div className="flex items-center gap-2">
      <h2 id={id} className="min-w-0 flex-1 text-xl/7 font-bold text-para-text-primary">
        {title}
      </h2>
      <IconButton
        variant="plain"
        size="small"
        icon={<CloseIcon />}
        label="Close"
        tooltip="top"
        onClick={onClose}
      />
    </div>
  );
}

/** The bar at the top of a phone's sheet, which a card becomes there. */
export function SheetHandle() {
  return (
    <span
      aria-hidden
      className="mx-auto block h-1 w-10 shrink-0 rounded-full bg-para-border-strong sm:hidden"
    />
  );
}
