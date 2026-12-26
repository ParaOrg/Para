/** A route line detail tab's words: Medium 14/20 (4905:28977). */
export const TAB_WORDS = 'px-2 py-1.5 text-sm/5 font-medium whitespace-nowrap';

/** The selected tab's words are darker, over a 2px violet line; the rest get a grey line when pointed at. */
export const TAB = {
  selected: 'border-b-2 border-para-border-selected text-para-text-primary',
  rest: 'border-b-2 border-transparent text-para-text-secondary hover:border-para-border-strong hover:text-para-text-primary',
} satisfies Record<'selected' | 'rest', string>;
