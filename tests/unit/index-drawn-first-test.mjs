// A return visit draws the copy of the published index kept from the last visit at once, and
// asks the network all the same (src/features/routes/published/fetch-index.ts): a commuter on a
// weak signal no longer waits for the worker's answer, up to its 3 s timeout, before the routes
// are drawn (index-to-draw.ts). What the network says after that comes through onIndexUpdate: a
// newer file to draw in place of the copy, a file this app cannot read, or nothing but the copy,
// which is then "Not refreshed". A first visit, with nothing kept, waits for the network.
// The contributor page's fetchIndex is the network's answer alone.
//
// The reader keeps its load for the page's life, and index-to-draw.ts reads that one reader, so
// each case runs in a process of its own: this file runs itself with the case's name.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/index-drawn-first-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as fetched from '../../src/features/routes/published/fetch-index.ts';
import * as drawing from '../../src/features/routes/published/index-to-draw.ts';
import { MAP_FILE_TOO_NEW, MAP_FILE_URL } from '../../src/features/routes/published/map-file.ts';
import { cacheStorageMapFiles } from '../../src/features/routes/map/map-file-store.ts';

const text = readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8');
const published = JSON.parse(text);
const NEWER = '2099-01-01T00:00:00Z';

/** The reader as the public map has it (main.tsx gives the store), in this case's own process. */
const fresh = async () => {
  fetched.setMapFileStore(cacheStorageMapFiles);
  return { ...fetched, ...drawing };
};

/** The network: `answer()` gives the index `body` with `headers`, or `fail()` no answer at all. */
function slowNetwork(body, headers = {}) {
  let answer;
  let fail;
  const asked = [];
  const gate = new Promise((done, refuse) => {
    answer = done;
    fail = () => refuse(new TypeError('Failed to fetch'));
  });
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    await gate;
    return new Response(body, { headers: { 'content-type': 'application/json', ...headers } });
  };
  return { answer, fail, asked };
}

/** The worker's store holding `body` for the index; nothing kept with `body` null. */
const kept = (body) => {
  globalThis.caches = {
    match: async (url, { cacheName }) =>
      body !== null && cacheName === 'map-file' && url === MAP_FILE_URL
        ? new Response(body)
        : undefined,
  };
};

/** Every update told while `run` runs, and a moment after. */
async function updatesDuring(run) {
  const told = [];
  const stop = drawing.onIndexUpdate((update) => told.push(update));
  try {
    await run();
    await new Promise((done) => setTimeout(done, 10));
  } finally {
    stop();
  }
  return told;
}

const cleanUp = () => {
  delete globalThis.caches;
  delete globalThis.fetch;
};

const CASES = {};
/** A case, run in a process of its own (see the top). */
const drawnTest = (name, run) => {
  CASES[name] = run;
};

drawnTest(
  'a return visit draws the kept copy before the network answers, and stays with it when the answer is that copy',
  async () => {
    const network = slowNetwork(text);
    kept(text);
    try {
      const reader = await fresh();
      const told = await updatesDuring(async () => {
        const drawn = await reader.indexToDraw();
        assert.equal(drawn.publishedAt, published.published_at);
        assert.equal(reader.indexIsStale(), false, 'not said stale while the network may answer');
        assert.deepEqual(network.asked, [MAP_FILE_URL], 'the network asked all the same');
        network.answer();
      });
      assert.deepEqual(told, [], 'the same file: nothing to redraw');
      assert.equal(reader.indexIsStale(), false);
    } finally {
      cleanUp();
    }
  },
);

drawnTest('a newer file answered after the copy was drawn takes its place', async () => {
  const network = slowNetwork(JSON.stringify({ ...published, published_at: NEWER }));
  kept(text);
  try {
    const reader = await fresh();
    let drawn;
    const told = await updatesDuring(async () => {
      drawn = await reader.indexToDraw();
      network.answer();
    });
    assert.deepEqual(told, ['file']);
    const now = await reader.indexToDraw();
    assert.equal(now.publishedAt, NEWER);
    assert.notEqual(now, drawn);
    assert.equal(reader.indexIsStale(), false);
    assert.equal(network.asked.length, 1, 'read from the answer, not asked again');
  } finally {
    cleanUp();
  }
});

drawnTest(
  'the worker\'s own copy, after its 3 s with no answer, makes the copy drawn "Not refreshed"',
  async () => {
    const network = slowNetwork(text, { 'x-para-served-from': 'cache' });
    kept(text);
    try {
      const reader = await fresh();
      const told = await updatesDuring(async () => {
        await reader.indexToDraw();
        assert.equal(reader.indexIsStale(), false);
        network.answer();
      });
      assert.deepEqual(told, ['age']);
      assert.equal(reader.indexIsStale(), true);
    } finally {
      cleanUp();
    }
  },
);

drawnTest('no answer at all keeps the copy drawn, "Not refreshed", read once', async () => {
  const network = slowNetwork(text);
  kept(text);
  const parse = JSON.parse;
  let parses = 0;
  JSON.parse = (s, ...rest) => {
    if (s === text) parses += 1;
    return parse(s, ...rest);
  };
  try {
    const reader = await fresh();
    let drawn;
    const told = await updatesDuring(async () => {
      drawn = await reader.indexToDraw();
      network.fail();
    });
    assert.deepEqual(told, ['age']);
    assert.equal(await reader.indexToDraw(), drawn);
    assert.equal(reader.indexIsStale(), true);
    assert.equal(parses, 1);
  } finally {
    JSON.parse = parse;
    cleanUp();
  }
});

drawnTest(
  'a file this app cannot read, answered after the copy was drawn, is said to the reloads it starts, and the network is not asked again',
  async () => {
    const network = slowNetwork(JSON.stringify({ ...published, schema: 99 }));
    kept(text);
    try {
      const reader = await fresh();
      // The hooks' reload, run inside the update as useMapFreshness runs it.
      const reloads = [];
      const stop = reader.onIndexUpdate(() => reloads.push(reader.indexToDraw()));
      await reader.indexToDraw();
      network.answer();
      await new Promise((done) => setTimeout(done, 50));
      stop();
      assert.equal(reloads.length, 1, 'told once, not a loop');
      await assert.rejects(reloads[0], { message: MAP_FILE_TOO_NEW });
      assert.equal(network.asked.length, 1, 'the refusal read, the network not asked again');
      // The banner's Try again or Reload: a load of its own.
      void reader.indexToDraw().catch(() => {});
      assert.equal(network.asked.length, 2);
    } finally {
      cleanUp();
    }
  },
);

drawnTest(
  'a weak signal: the same file, its body coming after the copy was read, is that copy, told nothing',
  async () => {
    kept(text);
    // The answer's headers at once, its body after the copy has been read and drawn.
    globalThis.fetch = async () => {
      const body = new globalThis.ReadableStream({
        async start(controller) {
          await new Promise((done) => setTimeout(done, 40));
          controller.enqueue(new TextEncoder().encode(text));
          controller.close();
        },
      });
      return new Response(body, { headers: { 'content-type': 'application/json' } });
    };
    try {
      const reader = await fresh();
      let drawn;
      const told = await updatesDuring(async () => {
        drawn = await reader.indexToDraw();
        await new Promise((done) => setTimeout(done, 80));
      });
      assert.deepEqual(told, []);
      assert.equal(await reader.indexToDraw(), drawn);
      assert.equal(await reader.fetchIndex(), drawn, 'the answer is the copy, read once');
    } finally {
      cleanUp();
    }
  },
);

drawnTest(
  'a first visit, with nothing kept, waits for the network and tells nothing after',
  async () => {
    const network = slowNetwork(text);
    kept(null);
    try {
      const reader = await fresh();
      let settled = false;
      const told = await updatesDuring(async () => {
        const loading = reader.indexToDraw().then((file) => {
          settled = true;
          return file;
        });
        await new Promise((done) => setTimeout(done, 10));
        assert.equal(settled, false, 'nothing to draw before the answer');
        network.answer();
        assert.equal((await loading).publishedAt, published.published_at);
      });
      assert.deepEqual(told, []);
    } finally {
      cleanUp();
    }
  },
);

/** A server that refuses the first `times` requests (429), then answers the index. */
function busyNetwork(times) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    return asked.length <= times
      ? new Response('Too many requests.', { status: 429, headers: { 'retry-after': '0.02' } })
      : new Response(text, { headers: { 'content-type': 'application/json' } });
  };
  Math.random = () => 0;
  return asked;
}

drawnTest('refused for now with a copy kept: the copy stays, "Not refreshed"', async () => {
  const asked = busyNetwork(1);
  kept(text);
  const reader = await fresh();
  const told = await updatesDuring(async () => {
    assert.equal((await reader.indexToDraw()).publishedAt, published.published_at);
    await new Promise((done) => setTimeout(done, 60));
  });
  assert.equal(reader.indexIsStale(), true);
  assert.ok(!told.includes('file'));
  assert.equal(asked.length, 1);
});

drawnTest(
  'refused for now on a first visit: said as a failed load, then loaded by itself',
  async () => {
    const asked = busyNetwork(2);
    kept(null);
    const reader = await fresh();
    // The hooks' reload, as useMapFreshness runs it.
    const reloads = [];
    reader.onIndexUpdate(() => reloads.push(reader.indexToDraw().catch((e) => e)));
    await assert.rejects(reader.indexToDraw(), /HTTP 429/);
    await new Promise((done) => setTimeout(done, 150));
    assert.equal(asked.length, 3, 'asked again after each refusal, and no more once answered');
    assert.match((await reloads[0]).message, /HTTP 429/);
    assert.equal((await reloads[1]).publishedAt, published.published_at);
  },
);

drawnTest('Try again before the wait is over: no second reload on top of it', async () => {
  const asked = busyNetwork(1);
  kept(null);
  const reader = await fresh();
  const told = await updatesDuring(async () => {
    await assert.rejects(reader.indexToDraw());
    await reader.indexToDraw();
    await new Promise((done) => setTimeout(done, 60));
  });
  assert.deepEqual(told, []);
  assert.equal(asked.length, 2);
});

// The contributor page's read is the network's answer: no copy drawn first.
drawnTest(
  "fetchIndex, the contributor page's read, is the network's answer, not the copy",
  async () => {
    const network = slowNetwork(JSON.stringify({ ...published, published_at: NEWER }));
    kept(text);
    try {
      const reader = await fresh();
      const loading = reader.fetchIndex();
      await new Promise((done) => setTimeout(done, 10));
      network.answer();
      assert.equal((await loading).publishedAt, NEWER);
    } finally {
      cleanUp();
    }
  },
);

const only = process.env.DRAWN_FIRST_CASE;
if (only) {
  await CASES[only]();
} else {
  for (const name of Object.keys(CASES)) {
    test(name, () => {
      const run = spawnSync(
        process.execPath,
        [...process.execArgv, fileURLToPath(import.meta.url)],
        {
          env: { ...process.env, DRAWN_FIRST_CASE: name },
          encoding: 'utf8',
        },
      );
      assert.equal(run.status, 0, run.stderr);
    });
  }
}
