import { roundImage } from '@/features/routes/map/round-pin';

/** text-xs in semibold, as a canvas takes it. */
const FONT = "600 12px 'Livvic', system-ui, sans-serif";
/** The icons' own grid. */
const ICON_GRID = 20;

export interface PillLook {
  words: string;
  height: number;
  /** The room at its two sides, and between its icon and its words, in CSS pixels. */
  side: number;
  gap?: number;
  icon?: { paths: readonly string[]; size: number };
  fill?: string;
  colour: string;
  border: { colour: string; width: number };
}

function widthOf(words: string): number {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return 0;
  context.font = FONT;
  return Math.ceil(context.measureText(words).width);
}

/** A pill on the map with its border, an icon at its left and its words. */
export function pillImage({
  words,
  height,
  side,
  gap = 0,
  icon,
  fill,
  colour,
  border,
}: PillLook): ImageData | null {
  const iconRoom = icon ? icon.size + gap : 0;
  const width = widthOf(words) + iconRoom + 2 * side;
  return roundImage(width, height, (context) => {
    const inset = border.width / 2;
    context.beginPath();
    context.roundRect(
      -width / 2 + inset,
      -height / 2 + inset,
      width - border.width,
      height - border.width,
      height / 2,
    );
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    context.lineWidth = border.width;
    context.strokeStyle = border.colour;
    context.stroke();
    context.fillStyle = colour;
    context.font = FONT;
    const { fontBoundingBoxAscent: above, fontBoundingBoxDescent: below } =
      context.measureText(words);
    context.fillText(words, -width / 2 + side + iconRoom, (above - below) / 2);
    if (!icon) return;
    context.translate(-width / 2 + side, -icon.size / 2);
    context.scale(icon.size / ICON_GRID, icon.size / ICON_GRID);
    for (const path of icon.paths) context.fill(new Path2D(path));
  });
}
