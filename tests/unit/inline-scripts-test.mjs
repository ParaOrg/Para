// The build guards' reading of a page's scripts (scripts/checks/build/inline-scripts.mjs), as a
// browser reads them: a tag in any case, with or without attributes, and an end tag with
// whitespace or more before its `>`, so a page written any of those ways is still read right.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/inline-scripts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { plainScriptWith, scriptsIn } from '../../scripts/checks/build/inline-scripts.mjs';

test('a script is read in any case, and its end tag with whitespace or more before the >', () => {
  for (const html of [
    '<script>window.__x=1</script>',
    '<SCRIPT>window.__x=1</SCRIPT>',
    '<Script>window.__x=1</sCrIpT>',
    '<script>window.__x=1</script >',
    '<script>window.__x=1</script\n>',
    '<script>window.__x=1</script foo="bar">',
  ]) {
    const [s] = scriptsIn(html);
    assert.equal(s?.text, 'window.__x=1', html);
    assert.equal(s.attributes, '', html);
    assert.equal(plainScriptWith(html, 'window.__x=')?.index, 0, html);
  }
});

test('only a plain script, with no attributes, is the early script', () => {
  const html =
    '<SCRIPT TYPE="module">window.__x=2</SCRIPT><script src="/a.js"></script><script >window.__x=3</script>';
  const all = scriptsIn(html);
  assert.deepEqual(
    all.map((s) => s.attributes),
    ['TYPE="module"', 'src="/a.js"', ''],
  );
  const plain = plainScriptWith(html, 'window.__x=');
  assert.equal(plain.text, 'window.__x=3');
  assert.equal(plain.index, html.lastIndexOf('<script >'));
});

test('a script does not run into the next one, and none is found where none is', () => {
  const html = '<script>a()</script><p>x</p><script>window.__y=1</script>';
  assert.deepEqual(
    scriptsIn(html).map((s) => s.text),
    ['a()', 'window.__y=1'],
  );
  assert.equal(plainScriptWith(html, 'window.__z='), undefined);
  assert.deepEqual(scriptsIn('<p>no scripts</p>'), []);
});

test('another tag that starts with script is no script, and a script with any attribute is not the plain one', () => {
  assert.deepEqual(scriptsIn('<scripts>window.__x=1</scripts>'), []);
  assert.deepEqual(scriptsIn('<script-x>window.__x=1</script-x>'), []);
  assert.equal(plainScriptWith('<script async>window.__x=1</script>', 'window.__x='), undefined);
  // An end tag that is another element's does not end the script.
  assert.equal(scriptsIn('<script>a()</script-x>b()</script>')[0].text, 'a()</script-x>b()');
});
