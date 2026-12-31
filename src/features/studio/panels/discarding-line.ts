import type { useSavePanel } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';

type StoredDraft = ReturnType<typeof useStoredDraft>;

/**
 * The stored draft, as a route's form offers it. On a return trip Discard drops the line being
 * drawn and leaves the draft, which has the route's other way. Once the line is in the draft too
 * (its publish was refused), there is no Discard here: it would take both ways.
 */
export function discardingLine(
  stored: StoredDraft,
  {
    routeLocked: isReturnTrip,
    isStored,
  }: Pick<ReturnType<typeof useSavePanel>, 'routeLocked' | 'isStored'>,
  discardLine: () => void,
): StoredDraft {
  if (!isReturnTrip || !stored.footer.onDiscard) return stored;
  // As the draft's own Discard is typed: its press has no answer to wait for.
  const onDiscard = isStored ? undefined : () => void discardLine();
  return { ...stored, footer: { ...stored.footer, onDiscard } };
}
