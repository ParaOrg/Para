// A first and a return visit with MapLibre's worker profiled over raw CDP, to size its work.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices } from '/home/user/Para/node_modules/playwright/index.mjs';
import { LINK, startSite, startTiles } from './servers.mjs';
import { execSync } from 'node:child_process';
const SPKI = execSync('openssl x509 -in cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64').toString().trim();
const s1 = await startSite('site', 4185), s2 = await startTiles('tiles-cache', 4186, 'https://localhost:4186');
LINK.rttMs = 165; LINK.bytesPerSecond = 1_012_500;
const dir = mkdtempSync(join(tmpdir(), 'wp-'));
const d = devices['Pixel 7'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const kind of ['first', 'return']) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--ignore-certificate-errors-spki-list=${SPKI}`, '--remote-debugging-port=9333'], viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: d.userAgent });
  await ctx.addInitScript(readFileSync('instr.js', 'utf8'));
  const page = ctx.pages()[0];
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(); const sessions = [];
  const send = (method, params = {}, sessionId) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  ws.onmessage = async (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result ?? msg.error); pending.delete(msg.id); return; }
    if (msg.method === 'Target.targetCreated' && msg.params.targetInfo.type === 'worker') {
      const { sessionId } = await send('Target.attachToTarget', { targetId: msg.params.targetInfo.targetId, flatten: true });
      sessions.push({ sessionId, url: msg.params.targetInfo.url, at: Date.now() });
      const thr = await send('Emulation.setCPUThrottlingRate', { rate: 4 }, sessionId); console.log('worker throttle answer', JSON.stringify(thr));
      await send('Profiler.enable', {}, sessionId);
      await send('Profiler.setSamplingInterval', { interval: 200 }, sessionId);
      await send('Profiler.start', {}, sessionId);
    }
  };
  await send('Target.setDiscoverTargets', { discover: true });
  const t0 = Date.now();
  await page.goto('https://localhost:4185/', { waitUntil: 'commit' });
  for (;;) { await sleep(250); const m = await page.evaluate(() => window.__cl.marks); if ((m.firstIdle && Date.now() - t0 > 6000) || Date.now() - t0 > 30000) break; }
  const marks = await page.evaluate(() => window.__cl.marks);
  for (const s of sessions) {
    const r = await send('Profiler.stop', {}, s.sessionId);
    if (!r?.profile) continue;
    const f = `results/worker-${kind}-${sessions.indexOf(s)}.cpuprofile`;
    writeFileSync(f, JSON.stringify(r.profile));
    const p = r.profile; const byId = new Map(p.nodes.map((n) => [n.id, n]));
    let busy = 0; const start = p.startTime; const busyIn = [];
    for (let i = 0; i < p.samples.length; i++) { const n = byId.get(p.samples[i]); const dt = p.timeDeltas[i + 1] ?? 0; if (n.callFrame.functionName !== '(idle)') busy += dt; }
    console.log(kind, s.url.split('/').pop(), 'worker busy', Math.round(busy / 1000), 'ms (unthrottled), attached', s.at - t0, 'ms after goto', f);
  }
  console.log(kind, 'marks', JSON.stringify(marks));
  ws.close(); await ctx.close();
}
s1.close(); s2.close(); process.exit(0);
