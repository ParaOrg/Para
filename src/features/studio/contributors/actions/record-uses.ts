import { recordContributionUses, type ContributionUse } from '../../data/contributions-write';
import { drawnIn, drawnInDraftsOf, forgetDraftUses } from '../../data/draft-recordings';
import type { DraftUse, StoredSave } from '../../panels/save-source';

/** The save is recorded, but not that it no longer comes from where an earlier one did. */
export class UsesLeftError extends Error {}

const isSame = (a: ContributionUse, b: ContributionUse) =>
  a.contributionId === b.contributionId && a.subjectId === b.subjectId;

/** `uses` remembered with the rest, each once. */
export const withUses = (
  remembered: readonly DraftUse[],
  uses: readonly DraftUse[],
): readonly DraftUse[] => [
  ...remembered.filter((was) => !uses.some((use) => isSame(use, was))),
  ...uses,
];

/**
 * Records what a stored draft was drawn from, `uses`, and settles what the form remembers of its
 * other saves by one rule: while a stored draft may hold a recording's line, its use is recorded or
 * is sent again, and it is taken back only once the draft is known to be stored without that line.
 * So a use of another draft that is still stored, one the form saved before its ends were changed
 * onto another route, is sent again each time: its own request, or the draft's answer, may have
 * been lost. One of this draft that it is no longer from is taken back: said not to be from a
 * recording since, its box made smaller, or its line turned round onto the other direction. A
 * contributor is told how many routes their recordings helped, and these did not.
 */
export async function recordUses(
  uses: readonly DraftUse[],
  { subjectId, draft, remembered }: Pick<StoredSave, 'subjectId' | 'draft' | 'remembered'>,
): Promise<void> {
  // Before the answer, which may be all that is lost.
  remembered.current = withUses(remembered.current, uses);
  const others = remembered.current.filter((was) => !uses.includes(was));
  const isOfThis = (was: DraftUse) => was.draftOf === draft?.subject_id;
  const elsewhere = others.filter((was) => !isOfThis(was)).map((was) => was.draftOf);
  const drawn = [...(draft ? drawnIn(draft) : []), ...(await drawnInDraftsOf(elsewhere))];
  const held = others.filter((was) => was.subjectId !== subjectId && drawn.includes(was.subjectId));
  await recordContributionUses([...uses, ...held]);
  const left = others.filter((was) => isOfThis(was) && !held.includes(was));
  if (left.length === 0 || !draft) return;
  try {
    for (const id of new Set(left.map((use) => use.subjectId)))
      await forgetDraftUses(
        draft,
        [id],
        left.filter((use) => use.subjectId === id).map((use) => use.contributionId),
      );
  } catch (err) {
    throw new UsesLeftError(err instanceof Error ? err.message : String(err), { cause: err });
  }
  remembered.current = remembered.current.filter((was) => !left.includes(was));
}
