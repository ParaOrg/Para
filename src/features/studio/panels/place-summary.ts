import type { Hotspot } from '@/features/routes/model/hotspots';

/**
 * "terminal + hintuan · 2 mini stops", "hintuan · 2 mini stops" (the owner's
 * wording, kept as is): what a place is made of. A place's hintuan boxes are
 * one hintuan to a rider; each box is a mini hotspot, there for information.
 * The owner's model.
 */
export function placeSummary(boxes: readonly Hotspot[]): string {
  const terminals = boxes.filter((s) => s.kind === 'terminal').length;
  const minis = boxes.length - terminals;
  const parts: string[] = [];
  if (terminals > 0) parts.push(terminals === 1 ? 'terminal' : `${terminals} terminals`);
  if (minis > 0) parts.push(minis === 1 ? 'hintuan' : `hintuan · ${minis} mini stops`);
  return parts.join(' + ');
}
