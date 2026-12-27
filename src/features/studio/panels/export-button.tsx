import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { IconButton } from '@/design-system/primitives/icon-button';

import { ExportSheet } from './export-sheet';
import { MenuButton } from './menu-button';
import { ExportIcon } from './route-line-icons';
import { useMedia } from '../contributors/use-media';
import { EXPORT_FORMATS, type ExportFormat } from '../data/route-export';

interface ExportButtonProps {
  onExport: (format: ExportFormat) => void;
  /** A file is being made. */
  isBusy: boolean;
  /** Alone in its row, where the route can only be read: with its word, the row's whole width. */
  isWide: boolean;
}

const isExportFormat = (id: string): id is ExportFormat =>
  EXPORT_FORMATS.some(({ format }) => format === id);

/** Export and its three formats (Figma 50:576): a menu under it, or on a phone a sheet at its foot. */
export function ExportButton({ onExport, isBusy, isWide }: ExportButtonProps) {
  const isPhone = !useMedia('(width >= 40rem)');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  if (!isPhone) {
    return (
      <MenuButton
        label="Export"
        heading="Export both ways as"
        icon={<ExportIcon />}
        look={isWide ? 'word' : 'icon'}
        disabled={isBusy}
        choices={EXPORT_FORMATS.map(({ format, label }) => ({
          id: format,
          label,
          icon: <ExportIcon />,
        }))}
        onChoose={(id) => {
          if (isExportFormat(id)) onExport(id);
        }}
      />
    );
  }
  const opens = {
    label: 'Export',
    disabled: isBusy,
    'aria-haspopup': 'dialog',
    onClick: () => setIsSheetOpen(true),
  } as const;
  return (
    <>
      {isWide ? (
        <Button variant="secondary" firstIcon={<ExportIcon />} {...opens} />
      ) : (
        <IconButton variant="special" tooltip="top" icon={<ExportIcon />} {...opens} />
      )}
      {isSheetOpen && (
        <ExportSheet
          onClose={() => setIsSheetOpen(false)}
          onExport={(format) => {
            setIsSheetOpen(false);
            onExport(format);
          }}
        />
      )}
    </>
  );
}
