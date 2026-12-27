import * as z from 'zod/mini';

import { MESSAGE_MAX } from '../utils/error-scrub';
import { STACK_MAX } from '../utils/error-stack';

/**
 * An error report as a page sends it to /api/errors and as the Worker there checks it: one schema
 * for both. The page imports its types alone, so it carries no Zod for it. It holds nothing about
 * the person: no location, route, words typed, address or account (docs/adr/0020).
 */

export const ERROR_PAGES = ['public-map', 'studio'] as const;

export const ERROR_KINDS = [
  'error',
  'rejection',
  'boundary',
  'preload',
  'webgl-none',
  'map-style',
  'webgl-lost',
  'map-timeout',
  'data',
  'query',
] as const;

export const GPU_FAMILIES = [
  'Adreno',
  'Mali',
  'PowerVR',
  'Intel',
  'AMD',
  'NVIDIA',
  'Apple',
  'SwiftShader',
  'other',
  'unknown',
] as const;

const SECONDS_A_DAY = 86_400;

/** The device in coarse sizes, never its model. */
const deviceSchema = z.object({
  pixelRatio: z.enum(['1', '1.5', '2', '3']),
  pointer: z.enum(['coarse', 'fine']),
  /** In GB, where the browser says. */
  memory: z.enum(['≤2', '4', '≥8', 'unknown']),
  gpu: z.enum(GPU_FAMILIES),
  isInstalled: z.boolean(),
  /** Whether the browser's zoom changed since the page opened: the map's failures alone say. */
  zoomed: z.optional(z.boolean()),
});

export const errorNoteSchema = z.object({
  page: z.enum(ERROR_PAGES),
  kind: z.enum(ERROR_KINDS),
  /** An identifier, `TypeError`: an alarm's title is made of it, so it can hold no free text. */
  name: z.string().check(z.regex(/^[A-Za-z_$][A-Za-z0-9_$.]{0,59}$/)),
  message: z.string().check(z.maxLength(MESSAGE_MAX)),
  stack: z.optional(z.string().check(z.maxLength(STACK_MAX))),
  /** The commit the page was built from, short. */
  build: z.string().check(z.regex(/^[0-9a-z-]{1,16}$/)),
  /** How many times it happened in the visit. */
  count: z.int().check(z.gte(1), z.lte(50)),
  /** Seconds from the page's opening to the first time. */
  firstAfterS: z.number().check(z.gte(0), z.lte(SECONDS_A_DAY)),
  device: deviceSchema,
});

export const errorReportBatchSchema = z.object({
  notes: z.array(errorNoteSchema).check(z.minLength(1), z.maxLength(5)),
});

export type ErrorNote = z.infer<typeof errorNoteSchema>;
export type ErrorReportBatch = z.infer<typeof errorReportBatchSchema>;
