// Writes the parity cases, which hold the commuter apps' Kotlin core to this repository's rules
// (docs/adr/0023; scripts/parity/README.md).
//
//   npm run parity:export            into tests/parity-cases/
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PARITY_DIR, parityFiles } from './parity-files.mjs';

const directory = new URL(`../../${PARITY_DIR}/`, import.meta.url);
mkdirSync(directory, { recursive: true });
for (const [name, text] of parityFiles()) {
  writeFileSync(new URL(name, directory), text);
  console.log(`${fileURLToPath(new URL(name, directory))}  ${Math.round(text.length / 1000)} kB`);
}
