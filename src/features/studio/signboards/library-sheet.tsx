import type { ComponentProps } from 'react';

import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { LibraryList } from './library-list';
import { PanelEmpty } from '../common/panel-empty';
import { ReadingSheet } from '../common/reading-sheet';
import { RowsLoading } from '../common/rows-loading';
import { counted } from '../common/small-words';
import type { Signboard } from '../data/signboard-library-read';
import { AddIcon } from '../panels/new-menu-icons';

interface LibrarySheetProps extends Omit<ComponentProps<typeof LibraryList>, 'signboards'> {
  /** Those in the library; null until they are read. */
  signboards: readonly Signboard[] | null;
  /** Given once the library could not be read. */
  onRetry?: () => void;
  /** Kept as it was left, behind the signboard opened from it. */
  hidden: boolean;
  onBack: () => void;
}

/** The library's own panel: its list, or that it is being read or can't be (Figma 69:765, 69:1247). */
export function LibrarySheet({ signboards, onRetry, hidden, onBack, ...list }: LibrarySheetProps) {
  const unread = onRetry ? 'Couldn’t read the signboards' : 'Loading signboards…';
  return (
    <ReadingSheet
      testId="card"
      label="Signboards"
      title="Signboards"
      smallLine={signboards ? counted(signboards.length, 'signboard') : unread}
      backLabel="Back"
      onBack={onBack}
      hidden={hidden}
      // Three quarters of a phone's map, the boards on the rest of it (Figma 69:959).
      opensAt={0.75}
      menu={
        signboards && (
          <Button
            variant="primary"
            size="small"
            label="Add"
            firstIcon={<AddIcon />}
            onClick={list.onAdd}
          />
        )
      }
    >
      {signboards && <LibraryList {...list} signboards={signboards} />}
      {!signboards && onRetry && (
        <PanelEmpty
          icon={<AlertCircleIcon />}
          tone="danger"
          title="Couldn’t read the signboards"
          detail="Check your connection, then try again."
          action={{ label: 'Try again', onPress: onRetry }}
        />
      )}
      {!signboards && !onRetry && <RowsLoading words="Loading signboards…" rows={4} />}
    </ReadingSheet>
  );
}
