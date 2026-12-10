// The script elements of a built page, for the build guards that look for index.html's early
// requests (early-map-file.mjs, early-basemap-style.mjs): the tag in any case, with or without
// attributes, its end tag with whitespace or anything after it before `>`. Not a parser: an
// attribute whose value holds a `>` is cut there, which no page the build writes has.
//
//   tests/unit/inline-scripts-test.mjs

const SCRIPT = /<script(?=[\s>])([^>]*)>([\s\S]*?)<\/script(?:\s[^>]*)?>/gi;

/** Each script in `html`, in order: its attributes as written, its text, and where its tag starts. */
export function scriptsIn(html) {
  return [...html.matchAll(SCRIPT)].map((m) => ({
    attributes: m[1].trim(),
    text: m[2],
    index: m.index,
  }));
}

/** The plain inline script (no attributes: a classic script, run as it is read) whose text holds `marker`. */
export function plainScriptWith(html, marker) {
  return scriptsIn(html).find((s) => s.attributes === '' && s.text.includes(marker));
}
