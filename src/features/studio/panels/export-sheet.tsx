import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';
import { EXPORT_FORMATS, type ExportFormat } from '../data/route-export';

interface ExportSheetProps {
  onExport: (format: ExportFormat) => void;
  onClose: () => void;
}

/** Export's formats on a phone (Figma 50:643), a sheet at its foot. */
export function ExportSheet({ onExport, onClose }: ExportSheetProps) {
  const titleId = useId();
  const detailId = useId();
  return (
    <StudioDialog labelledBy={titleId} describedBy={detailId} onDismiss={onClose}>
      <DialogTitle id={titleId} title="Export this route" onClose={onClose} />
      <p id={detailId} className="mt-3 mb-3 text-sm/5 text-para-text-secondary">
        Both ways, with every point of the line.
      </p>
      <div className="flex flex-col gap-2">
        {EXPORT_FORMATS.map(({ format, label }) => (
          <Button key={format} variant="secondary" label={label} onClick={() => onExport(format)} />
        ))}
      </div>
    </StudioDialog>
  );
}
