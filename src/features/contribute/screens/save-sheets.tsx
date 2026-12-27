import { DescriptionSheet } from './description-sheet';
import { DiscardSheet } from './discard-sheet';
import { FareSheet } from './fare-sheet';
import { NamesSheet } from './names-sheet';
import { RideSheet } from './ride-sheet';
import type { SaveDetails } from './use-save-details';
import type { RecordingFigures } from '../recorder/recording-figures';
import { StopNotesView, type StopNotesData } from '../stop-notes/stop-notes-view';

/** What opens over the Save form: a row's sheet, the Stops notes page, or Discard's question. */
export type SaveSheet = 'names' | 'ride' | 'fare' | 'stops' | 'description' | 'discard';

interface SaveSheetsProps {
  open: SaveSheet;
  saveDetails: SaveDetails;
  stopNotes: StopNotesData;
  figures: RecordingFigures;
  onClose: () => void;
  onDiscard: () => void;
}

/** The one open over the Save form. */
export function SaveSheets({
  open,
  saveDetails,
  stopNotes,
  figures,
  onClose,
  onDiscard,
}: SaveSheetsProps) {
  const { details, names } = saveDetails;
  switch (open) {
    case 'names':
      return <NamesSheet names={names} onChange={saveDetails.setName} onClose={onClose} />;
    case 'ride':
      return (
        <RideSheet
          rideKind={details.rideKind}
          onPick={(picked) => {
            saveDetails.setRideKind(picked);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'fare':
      return (
        <FareSheet
          typed={saveDetails.fareText}
          onChange={saveDetails.setFareText}
          onClose={onClose}
        />
      );
    case 'stops':
      return <StopNotesView view={{ kind: 'screen' }} stopNotes={stopNotes} onClose={onClose} />;
    case 'description':
      return (
        <DescriptionSheet
          description={details.description}
          onChange={saveDetails.setDescription}
          onClose={onClose}
        />
      );
    case 'discard':
      return <DiscardSheet figures={figures} onKeep={onClose} onDiscard={onDiscard} />;
  }
}
