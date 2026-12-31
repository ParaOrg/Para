// How a parity case is written: numbers rounded the same way everywhere, and one case to a line, so
// a change in one answer is one line of a diff.

/** Metres to the centimetre: finer than any rule reads, and coarser than two languages' last digits. */
export const cm = (metres) => Math.round(metres * 100) / 100;

/** A coordinate to 6 decimals, about 0.1 m, as the publish writes one. */
export const at6 = (point) => point.map((n) => Math.round(n * 1e6) / 1e6);

/** A file of cases as text: what it covers, the functions that gave the answers, and the cases. */
export function caseFileText({ about, functions, cases }) {
  const head = JSON.stringify({ about, functions }, null, 2).replace(/\n\}$/, '');
  return `${head},\n  "cases": [\n${cases.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`;
}
