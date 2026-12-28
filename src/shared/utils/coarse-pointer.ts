/** Whether the page is worked with a finger (a coarse pointer) rather than a mouse. */
export const isCoarsePointer =
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
