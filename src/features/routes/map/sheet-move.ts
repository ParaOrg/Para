/** What a camera move made to follow a sheet carries on its events (sheet-follow.ts). */
export interface SheetMove {
  /**
   * The middle of the map in sight above the sheet, in px down the map: where the subject is kept.
   * Null where nothing on screen moves, the padding alone brought right (restOnPadding).
   */
  sheetMiddleY: number | null;
}

/** Whether a move of the map is the sheet's: what is looked at stays where it was in sight. */
export const isSheetMove = (event: object): event is SheetMove => 'sheetMiddleY' in event;

/** Carried by the moves that keep the camera on the commuter: the sheet's may take over from them. */
export const COMMUTER_MOVE = { commuterMove: true } as const;

export const isCommuterMove = (event: object): boolean => 'commuterMove' in event;
