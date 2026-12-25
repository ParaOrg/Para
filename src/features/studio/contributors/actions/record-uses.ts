import { recordContributionUses, type ContributionUse } from '../../data/contributions-write';
import { forgetDraftUses } from '../../data/draft-recordings';
import type { StoredSave } from '../../panels/save-source';

/** The save is recorded, but not that it no longer comes from where an earlier one did. */
export class UsesLeftError extends Error {}

const isSame = (a: ContributionUse, b: ContributionUse) =>
  a.contributionId === b.contributionId && a.subjectId === b.subjectId;

/**
 * Records what a stored draft was drawn from, `uses`, and takes back what an earlier save of the
 * same form recorded that this one is not from: said not to be from a recording since, its box made
 * smaller, or its line turned round onto the other direction. A contributor is told how many
 * routes their recordings helped, and these did not.
 */
export async function recordUses(
  uses: readonly ContributionUse[],
  { draft, recorded }: Pick<StoredSave, 'draft' | 'recorded'>,
): Promise<void> {
  const left = recorded.current.filter((was) => !uses.some((use) => isSame(use, was)));
  // Before the answer, which may be all that is lost.
  recorded.current = [...left, ...uses];
  await recordContributionUses(uses);
  if (left.length === 0 || !draft) return;
  try {
    for (const subjectId of new Set(left.map((use) => use.subjectId)))
      await forgetDraftUses(
        draft,
        [subjectId],
        left.filter((use) => use.subjectId === subjectId).map((use) => use.contributionId),
      );
  } catch (err) {
    throw new UsesLeftError(err instanceof Error ? err.message : String(err), { cause: err });
  }
  recorded.current = uses;
}
