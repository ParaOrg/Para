interface TripNotesProps {
  /** A line's own fixed words (LINE_NOTES): the ferry's days and where to check for a suspension. */
  note?: string;
}

/** The words under a trip's stops (TimelineRouteDetailCard): the line's note. */
export function TripNotes({ note }: TripNotesProps) {
  if (!note) return null;
  return (
    <p data-testid="trip-note" className="w-full px-4 font-sn-pro text-sm/5 text-text-tertiary">
      {note}
    </p>
  );
}
