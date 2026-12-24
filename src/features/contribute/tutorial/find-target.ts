import type { TutorialTarget } from './tutorial-steps';
import { START_BUTTON_ATTR } from '../common/data-attributes';

/** What a button is called: its label, else the words on it. */
const nameOf = (button: HTMLButtonElement): string | undefined =>
  button.ariaLabel ?? button.textContent?.trim();

/** The step's control on the page, or null while it is not drawn yet. */
export function findTarget(target: TutorialTarget): Element | null {
  if (target.kind === 'start') return document.querySelector(`[${START_BUTTON_ATTR}]`);
  const buttons = [...document.querySelectorAll('button')];
  return buttons.find((button) => nameOf(button) === target.name) ?? null;
}
