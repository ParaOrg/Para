/** What a pick or a drop splits into: the files that are SVG, and one line about the others. */
export interface PickedSvgs {
  svgs: File[];
  notice: string | null;
}

/** A file counts as SVG by its type or its name: a drop skips the input's `accept`, and some systems give no type. */
export function isSvgFile(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
}

/** Keeps the SVGs and names the first skipped file, with how many more were skipped. */
export function pickSvgs(files: readonly File[]): PickedSvgs {
  const svgs = files.filter(isSvgFile);
  const skipped = files.filter((f) => !isSvgFile(f));
  if (!skipped.length) return { svgs, notice: null };
  const more = skipped.length > 1 ? ` +${skipped.length - 1} more` : '';
  return {
    svgs,
    notice: `Only SVG files can be signboards — skipped ${skipped[0].name}${more}. Export it as SVG and try again.`,
  };
}
