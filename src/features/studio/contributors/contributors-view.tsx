import { useCallback, useId, useState } from 'react';

import { SelectField } from '@/design-system/primitives/select-field';

import { OpenedActions } from './actions/opened-actions';
import { OpenedExtras } from './actions/opened-extras';
import { useAvailableStart } from './actions/use-available-start';
import { ContributionDetails } from './contribution-details';
import { ContributionList } from './contribution-list';
import { ContributorsPanelBody } from './contributors-panel-body';
import type { StudioContributorsProps } from './contributors-props';
import { useContributionLayers } from './use-contribution-layers';
import { useRideHighlight } from './use-ride-highlight';
import { CONTRIBUTION_PERIODS, type ContributionPeriod } from '../data/contributions-read';
import { useContributionDetailQuery, useContributionsQuery } from '../data/use-contributions-query';

const PANEL =
  'absolute inset-x-0 bottom-0 z-10 flex max-h-[55%] flex-col overflow-hidden rounded-t-2xl bg-surface shadow-lg ring-1 ring-content-primary/10 sm:inset-y-4 sm:right-auto sm:left-4 sm:max-h-none sm:w-96 sm:rounded-2xl';

/**
 * The Contributors map: the uploads of a period on the studio's map and in a
 * list beside it, both from the one query, and one upload opened with its
 * whole trail. Provisional layout until the owner's design.
 */
export function ContributorsView({
  map,
  isSignedIn,
  onSignIn,
  onOpenPlayground,
  onStart,
}: StudioContributorsProps) {
  const headingId = useId();
  const periodId = useId();
  const hiddenId = useId();
  const [showHidden, setShowHidden] = useState(false);
  const [days, setDays] = useState<ContributionPeriod>(30);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const list = useContributionsQuery(days, showHidden, isSignedIn);
  const contributions = list.data?.contributions ?? [];
  const opened = contributions.find((c) => c.id === openedId) ?? null;
  const isWithdrawn = !!opened && opened.consentWithdrawnAt !== null;
  const read = useContributionDetailQuery(opened && !isWithdrawn ? opened.id : null);
  // The list may be older than this read: either one saying no is a no.
  const isAvailable = !isWithdrawn && read.data?.isAvailable !== false;
  const detail = isAvailable ? read.data : undefined;
  const startFrom = useAvailableStart({ onStart, onRefused: setNotice });
  const { highlightedPiece, highlightRide, clearRideHighlight } = useRideHighlight(openedId);
  // Closed, the upload's ride highlight goes with it: reopened, it starts with none.
  const handleClose = () => {
    setOpenedId(null);
    clearRideHighlight();
  };
  const handleOpen = useCallback((id: string) => {
    setOpenedId(id);
    setNotice('');
  }, []);
  useContributionLayers(
    map,
    contributions,
    opened?.id ?? null,
    detail ?? null,
    handleOpen,
    highlightedPiece,
  );

  return (
    <section aria-labelledby={headingId} className={PANEL}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-primary p-4">
        <h2 id={headingId} className="text-base font-bold text-content-primary">
          Contributors
        </h2>
        <div className="w-44">
          <SelectField
            id={periodId}
            label="Uploaded in the last"
            value={days}
            onChange={(event) => {
              const next = CONTRIBUTION_PERIODS.find((d) => String(d) === event.target.value);
              if (next) setDays(next);
              handleClose();
            }}
          >
            {CONTRIBUTION_PERIODS.map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </SelectField>
        </div>
        <label
          htmlFor={hiddenId}
          className="flex items-center gap-2 text-sm text-content-secondary"
        >
          <input
            id={hiddenId}
            type="checkbox"
            checked={showHidden}
            onChange={(event) => setShowHidden(event.target.checked)}
          />
          Show hidden
        </label>
      </header>
      <p role="status" className="px-4 pt-2 text-sm text-content-primary empty:hidden">
        {notice}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ContributorsPanelBody
          isSignedIn={isSignedIn}
          onSignIn={onSignIn}
          onOpenPlayground={onOpenPlayground}
          isLoading={list.isPending}
          error={list.error?.message ?? null}
          onRetry={() => void list.refetch()}
          count={contributions.length}
          isCut={list.data?.isCut ?? false}
          days={days}
        >
          {opened ? (
            <ContributionDetails
              contribution={opened}
              detail={detail}
              isDetailLoading={read.isPending}
              detailError={read.error?.message ?? null}
              isAvailable={isAvailable}
              onClose={handleClose}
              actions={
                <OpenedActions
                  contribution={opened}
                  detail={detail}
                  isDetailLoading={read.isPending}
                  isAvailable={isAvailable}
                  showHidden={showHidden}
                  onClose={handleClose}
                  onNotice={setNotice}
                  onStart={startFrom}
                  onHighlightRide={highlightRide}
                />
              }
              extras={<OpenedExtras contribution={opened} detail={detail} onStart={startFrom} />}
            />
          ) : (
            <ContributionList
              contributions={contributions}
              openedId={openedId}
              onOpen={handleOpen}
            />
          )}
        </ContributorsPanelBody>
      </div>
    </section>
  );
}
