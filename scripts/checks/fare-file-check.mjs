// The data check's part on the fares file, for check-map-data.mjs: whether the commuter apps can
// read it, and whether it says what the website's own fare tables do. Either one wrong stops the
// publish: an app that prices a ride by it must never differ from the website.
import { readFileSync } from 'node:fs';
import { readFareFile } from '../../src/features/routes/published/fare-file.ts';
import { fareFileText } from '../publish/fare-file.mjs';

/** What is wrong with the fares file at `path`; empty when nothing is. */
export function fareFileProblems(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
    readFareFile(JSON.parse(text));
  } catch (error) {
    return [`the fares file cannot be read: ${error.message}`];
  }
  return text === fareFileText()
    ? []
    : ['the fares file is not what the fare tables say: run `npm run fares:write`'];
}
