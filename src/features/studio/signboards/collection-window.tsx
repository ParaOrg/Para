import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { IconButton } from '@/design-system/primitives/icon-button';
import { CloseIcon } from '@/shared/ui/route-icons';

import { CollectionBoards, type CollectionBoardsProps } from './collection-boards';
import { CollectionLoading } from './collection-loading';
import { CollectionWayNote } from './collection-way-note';
import { LibraryListEmpty } from './library-list-empty';
import { LibrarySearchField } from './library-search-field';
import { BackArrow } from '../common/back-arrow';
import { PanelEmpty } from '../common/panel-empty';
import { StudioDialog } from '../common/studio-dialog';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import type { Signboard } from '../data/signboard-library-read';
import type { CitiesRead } from '../data/use-cities-query';
import { AddIcon } from '../panels/new-menu-icons';

interface CollectionWindowProps extends Omit<
  CollectionBoardsProps,
  'signboards' | 'cities' | 'startsAtRef'
> {
  /** Those in the library; null until they are read. */
  signboards: readonly Signboard[] | null;
  /** Given once the library could not be read. */
  onRetry?: () => void;
  cities: CitiesRead;
  onAdd: () => void;
  onClose: () => void;
}

/**
 * The signboard collection (Figma 183:543): every board of the library by city, in a window over
 * the map, or a sheet over nearly all of a phone's. Opened from a route's card, each board has a
 * switch for the way on show.
 */
export function CollectionWindow({
  signboards,
  onRetry,
  cities,
  onAdd,
  onClose,
  ...boards
}: CollectionWindowProps) {
  const titleId = useId();
  const lastOpenedRef = useRef<HTMLButtonElement>(null);
  const isPhone = useIsPhoneScreen();
  const { view, way } = boards;
  const hasBoards = signboards !== null && signboards.length > 0;
  const isLoading = hasBoards ? cities.status === 'loading' : !signboards && !onRetry;
  return (
    <StudioDialog
      labelledBy={titleId}
      onDismiss={onClose}
      startsAtRef={lastOpenedRef}
      place="collection"
      testId="signboard-collection"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-3 px-4 pb-3 sm:gap-x-3 sm:border-b sm:border-para-border-subtle sm:py-5 sm:pr-5 sm:pl-6">
        {isPhone && (
          <IconButton
            variant="plain"
            size="small"
            label="Back"
            tooltip="bottom"
            icon={<BackArrow />}
            onClick={onClose}
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-xl/7 font-bold">
            Signboards
          </h2>
          {way && <p className="text-sm/5 text-para-text-secondary">{way.title}</p>}
        </div>
        {hasBoards && (
          <div className="order-last w-full sm:order-none sm:w-60 lg:w-80">
            <LibrarySearchField value={view.search} onChange={view.setSearch} />
          </div>
        )}
        {hasBoards && (
          <Button
            variant="primary"
            size="small"
            label="Add"
            firstIcon={<AddIcon />}
            onClick={onAdd}
          />
        )}
        {!isPhone && (
          <IconButton
            variant="plain"
            size="small"
            label="Close"
            tooltip="bottom"
            icon={<CloseIcon />}
            onClick={onClose}
          />
        )}
      </div>
      {way && (
        <div className="flex shrink-0 flex-col gap-2 px-4 pb-3 empty:hidden sm:px-5 sm:pt-3">
          <CollectionWayNote way={way} />
        </div>
      )}
      {hasBoards && cities.status !== 'loading' && (
        <CollectionBoards
          {...boards}
          signboards={signboards}
          cities={cities}
          startsAtRef={lastOpenedRef}
        />
      )}
      {isLoading && <CollectionLoading />}
      {!hasBoards && !isLoading && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:justify-center">
          {signboards && <LibraryListEmpty reason="no-signboards" onAdd={onAdd} />}
          {!signboards && onRetry && (
            <PanelEmpty
              icon={<AlertCircleIcon />}
              tone="danger"
              title="Couldn’t read the signboards"
              detail="Check your connection, then try again."
              action={{ label: 'Try again', onPress: onRetry }}
            />
          )}
        </div>
      )}
    </StudioDialog>
  );
}
