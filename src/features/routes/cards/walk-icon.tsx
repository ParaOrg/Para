// Temaki's pedestrian.svg, as published (CC0 1.0, https://github.com/rapideditor/temaki), beside
// the card that draws it rather than with the map's Temaki glyphs, so the cards need nothing of
// the map.
import pedestrian from './temaki-pedestrian.svg';

/**
 * Temaki's pedestrian at 20, the trip card's step icons' size: before "Walk … to board" on Go
 * here's option rows and on its trip's two walk steps (open question 9). Decoration: the words
 * beside it say the walk.
 */
export function WalkIcon() {
  return <img src={pedestrian} alt="" className="size-5 shrink-0" />;
}
