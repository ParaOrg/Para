import { useSyncExternalStore } from 'react';
import * as z from 'zod/mini';

import { transportModeSchema } from '@/features/routes/model/direction-schema';

const KEY = 'para.studio.drawing-defaults.v1';

/** How a new route's first stretches run: along the streets, or straight from point to point. */
export type NewRouteLine = 'streets' | 'straight';

// Each kept on its own: one that can't be read falls back alone.
const drawingDefaultsSchema = z.object({
  line: z.catch(z.enum(['streets', 'straight']), 'streets'),
  mode: z.catch(transportModeSchema, 'jeepney'),
});

/** What a new route begins with, as this device's editor chose it in Settings. */
export type DrawingDefaults = z.infer<typeof drawingDefaultsSchema>;

function readKept(): DrawingDefaults {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return drawingDefaultsSchema.parse(kept);
  } catch (error) {
    // Blocked storage, or words that are not Para's: the studio's own defaults.
    console.warn('The drawing defaults could not be read.', error);
    return drawingDefaultsSchema.parse({});
  }
}

// One for the page: a drawing reads it as it begins, wherever Settings last changed it.
let defaults: DrawingDefaults | null = null;
const listeners = new Set<() => void>();

export function readDrawingDefaults(): DrawingDefaults {
  defaults ??= readKept();
  return defaults;
}

/** What a new route begins with now, kept up with Settings. */
export function useDrawingDefaults(): DrawingDefaults {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, readDrawingDefaults);
}

/** Changes what a new route begins with. False when this browser keeps nothing, so it lasts for this visit. */
export function changeDrawingDefaults(change: Partial<DrawingDefaults>): boolean {
  defaults = { ...readDrawingDefaults(), ...change };
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(KEY, JSON.stringify(defaults));
    return true;
  } catch {
    return false;
  }
}
