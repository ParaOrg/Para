import jeepney from './jeepney.svg?raw';
import { mapLoaderMarkup } from './map-loader-markup';

import './map-loader.css';

/**
 * The public map's loader as an element, for its stories: the page itself has it from its own
 * index.html, so the drawing and its words stay out of the page's script.
 */
export function makeMapLoader(): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = mapLoaderMarkup(jeepney);
  const loader = template.content.firstElementChild;
  if (!(loader instanceof HTMLElement)) throw new Error('The map loader markup made no element.');
  return loader;
}
