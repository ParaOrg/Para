import { useEffect, type RefObject } from 'react';

/** Where a "/" is the editor's own text: a field, a text box, a list to choose from, an editor. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * "/" puts the caret in the search field (Studio search proposal, question 4), as on GitHub and
 * YouTube; not while the editor is typing somewhere else, nor with Ctrl, ⌘ or Alt held. A field
 * hidden (a phone's width) or out of reach (inert, under a sheet) takes no focus, and the key is
 * then left to the page.
 */
export function useSlashToFocus(fieldRef: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented || isTyping(event.target)) return;
      const field = fieldRef.current;
      if (!field) return;
      field.focus();
      if (document.activeElement === field) event.preventDefault();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [fieldRef]);
}
