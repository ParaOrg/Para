import jeepney from './jeepney.svg?raw';
import { mapLoaderMarkup } from './map-loader-markup';

import './map-loader.css';

/**
 * The map's loader for a page whose HTML draws none: the studio's, whose map is made only after
 * its sign-in. MapView's `loader`, called as its map is made; MapView puts it over the map. Only
 * the studio imports this, so the drawing and its words stay out of the public page's script (its
 * own index.html draws them).
 */
export function makeMapLoader(): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = mapLoaderMarkup(jeepney);
  const loader = template.content.firstElementChild;
  if (!(loader instanceof HTMLElement)) throw new Error('The map loader markup made no element.');
  return loader;
}
