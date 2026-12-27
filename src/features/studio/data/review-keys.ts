import type { DraftKind } from './review-schema';

export const reviewKeys = {
  all: ['studio-review'] as const,
  publication: () => [...reviewKeys.all, 'publication'] as const,
  drafts: () => [...reviewKeys.all, 'drafts'] as const,
  /** Every subject's draft as read for its card and its Edit: what a draft save makes stale. */
  draftsOf: () => [...reviewKeys.all, 'draft-of'] as const,
  draftOf: (kind: DraftKind, subjectId: string) =>
    [...reviewKeys.all, 'draft-of', kind, subjectId] as const,
  /** A direction's approved drawing, as Edit route read it: what its form compares the line with. */
  approvedDrawingOf: (directionId: string) =>
    [...reviewKeys.all, 'approved-drawing-of', directionId] as const,
  /** A direction's line as published now, to compare a draft with. */
  publishedLineOf: (directionId: string) =>
    [...reviewKeys.all, 'published-line-of', directionId] as const,
};
