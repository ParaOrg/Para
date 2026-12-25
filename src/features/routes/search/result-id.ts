/** The id of one result row, so the field can say which is active (aria-activedescendant). */
export const resultId = (listId: string, index: number): string => `${listId}-${index}`;
