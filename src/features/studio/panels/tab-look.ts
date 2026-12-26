/** A direction's tab: 40 tall, 44 under a finger, its words 16/24 (Figma 50:223). */
export const TAB_WORDS =
  'h-11 max-w-full truncate border-b-2 px-1 text-base/6 whitespace-nowrap @float:h-10';

/** The selected tab's words are darker, over a 2px violet line; the rest get a grey line when pointed at. */
export const TAB = {
  selected: 'border-para-border-selected font-semibold text-para-text-primary',
  rest: 'border-transparent font-medium text-para-text-secondary hover:border-para-border-strong hover:text-para-text-primary',
} satisfies Record<'selected' | 'rest', string>;
