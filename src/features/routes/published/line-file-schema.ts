import * as z from 'zod/mini';

import { lineStringSchema } from '../model/geojson-schema';

/**
 * A direction's line file, `/data/lines/<id>.json`: its full line, and its
 * orange stretches with the key they were worked out against (line-pass.ts
 * reads those as it will). Shape 2's; shapes 3 and 4 of the index kept it, so every index reads the
 * same files. The publish writes with it (scripts/publish/line-file.mjs), the
 * reader parses with it.
 */
export const LINE_FILE_SCHEMA = 2;

export const lineFileSchema = z.looseObject({
  schema: z.optional(z.number()),
  id: z.string(),
  /** A shape that is not a line string reads as no line: the map keeps the overview. */
  shape: z.catch(z.nullable(lineStringSchema), null),
  pass: z.optional(z.unknown()),
  passKey: z.optional(z.unknown()),
  /**
   * A road direction's stripe breaks, each [where along the line, its place]
   * (model/stripe-breaks.ts). Unreadable reads as none: the stripes keep fixed lanes.
   */
  stripes: z.catch(z.optional(z.array(z.tuple([z.number(), z.number()]))), undefined),
});
