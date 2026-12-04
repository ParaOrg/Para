// Injected before the page's own scripts: stamps the load's milestones in window.__cl.
(() => {
  const cl = (window.__cl = { marks: {}, longTasks: [], loafs: [], gl: { compileMs: 0, compiles: 0, firstDraws: [] }, geo: [], frames: 0 });
  const t = () => performance.now();
  const mark = (name, at = t()) => {
    if (cl.marks[name] === undefined) cl.marks[name] = Math.round(at);
  };
  cl.mark = mark;

  // Paint, long tasks, long animation frames (scripts named, for stacks).
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) mark(e.name === 'first-contentful-paint' ? 'fcp' : e.name, e.startTime);
    }).observe({ type: 'paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) cl.longTasks.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.duration < 50) continue;
        cl.loafs.push({
          start: Math.round(e.startTime),
          dur: Math.round(e.duration),
          block: Math.round(e.blockingDuration),
          render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
          style: Math.round(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0),
          scripts: e.scripts.map((s) => ({
            dur: Math.round(s.duration),
            inv: s.invoker,
            type: s.invokerType,
            fn: s.sourceFunctionName,
            url: s.sourceURL,
            pos: s.sourceCharPosition,
          })),
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}

  cl.events = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (['pointerdown', 'click', 'touchend', 'keydown'].includes(e.name)) cl.events.push({ name: e.name, start: Math.round(e.startTime), delay: Math.round(e.processingStart - e.startTime), proc: Math.round(e.processingEnd - e.processingStart), dur: Math.round(e.duration) });
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  } catch {}

  // GL: time spent in shader compile/link calls, and each program's first draw (where a lazy
  // compile is waited for).
  const wrapGl = (proto) => {
    if (!proto) return;
    for (const name of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter']) {
      const orig = proto[name];
      proto[name] = function (...a) {
        const s = t();
        const r = orig.apply(this, a);
        const d = t() - s;
        cl.gl.compileMs += d;
        if (name === 'linkProgram') cl.gl.compiles++;
        return r;
      };
    }
    const use = proto.useProgram;
    const drawn = new WeakSet();
    let current = null;
    proto.useProgram = function (p) {
      current = p;
      return use.call(this, p);
    };
    for (const name of ['drawElements', 'drawArrays']) {
      const orig = proto[name];
      proto[name] = function (...a) {
        if (current && !drawn.has(current)) {
          drawn.add(current);
          const s = t();
          const r = orig.apply(this, a);
          // A sync read forces the program's real compile to be waited for here, as a phone's first use does.
          cl.gl.firstDraws.push({ at: Math.round(s), ms: +(t() - s).toFixed(1) });
          return r;
        }
        return orig.apply(this, a);
      };
    }
  };
  wrapGl(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype);
  wrapGl(window.WebGLRenderingContext && WebGLRenderingContext.prototype);

  // GPS: when the app asks, and the first answer.
  if (navigator.geolocation) {
    const g = navigator.geolocation;
    for (const name of ['getCurrentPosition', 'watchPosition']) {
      const orig = g[name].bind(g);
      g[name] = (ok, err, opts) => {
        mark('gpsAsked');
        cl.geo.push({ name, at: Math.round(t()) });
        return orig(
          (p) => {
            mark('gpsFix');
            ok(p);
          },
          err,
          opts,
        );
      };
    }
  }

  for (const type of ['touchstart', 'pointerdown']) addEventListener(type, (e) => mark('tapAt', e.timeStamp), { capture: true, passive: true });

  // The app's DOM milestones.
  const watchDom = () => {
    const root = document.getElementById('root');
    if (!root) return;
    const check = () => {
      if (root.querySelector('[data-dock-host]')) mark('appRendered');
      const host = root.querySelector('[data-directions]');
      if (host && Number(host.getAttribute('data-directions')) > 0) mark('dataIn');
      if (cl.marks.appRendered !== undefined && !/Loading map…/.test(root.textContent ?? '')) mark('loadingGone');
      if (root.querySelector('[data-testid=install-prompt]')) mark('installPrompt');
      if (root.querySelector('[data-testid=card]:not([hidden]), [data-testid=chooser]:not([hidden])')) mark('cardShown');
    };
    new MutationObserver(check).observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    check();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchDom);
  else watchDom();

  // The map's milestones, from the moment it is made (window.__mapEarly, VITE_EXPOSE_MAP=1).
  const hookMap = (m) => {
    mark('mapMade');
    m.once('style.load', () => mark('styleLoaded'));
    m.once('load', () => mark('mapLoad'));
    m.once('idle', () => mark('firstIdle'));
    const hasLayer = (id) => {
      try {
        return !!m.getLayer(id);
      } catch {
        return false;
      }
    };
    const symbolLayers = (pred) => {
      try {
        return (m.getStyle()?.layers ?? []).filter((l) => l.type === 'symbol' && pred(l)).map((l) => l.id);
      } catch {
        return [];
      }
    };
    let basemapSymbols = null;
    let hotspotSymbols = null;
    const onRender = () => {
      cl.frames++;
      const at = t();
      mark('firstFrame', at);
      try {
        const tm = m.style?.tileManagers?.openmaptiles;
        if (cl.marks.basemapDrawn === undefined && tm && tm.getRenderableIds().length > 0) mark('basemapDrawn', at);
        if (cl.marks.basemapComplete === undefined && cl.marks.basemapDrawn !== undefined && m.isSourceLoaded('openmaptiles')) mark('basemapComplete', at);
      } catch {}
      if (cl.marks.routesDrawn === undefined) {
        try {
          if (m.getSource('saved-routes') && hasLayer('saved-routes-line') && m.isSourceLoaded('saved-routes') && m.querySourceFeatures('saved-routes').length > 0)
            mark('routesDrawn', at);
        } catch {}
      }
      if (cl.marks.hotspotsDrawn === undefined) {
        try {
          if (m.getSource('saved-stops') && m.isSourceLoaded('saved-stops') && m.querySourceFeatures('saved-stops').length > 0) mark('hotspotsDrawn', at);
        } catch {}
      }
      if (cl.marks.labelsPlaced === undefined && cl.marks.basemapDrawn !== undefined) {
        basemapSymbols ??= symbolLayers((l) => l.source === 'openmaptiles');
        try {
          if (basemapSymbols.length && m.queryRenderedFeatures({ layers: basemapSymbols }).length > 0) mark('labelsPlaced', at);
        } catch {}
      }
      if (cl.marks.hotspotNames === undefined && cl.marks.hotspotsDrawn !== undefined) {
        hotspotSymbols ??= symbolLayers((l) => l.source === 'saved-stops');
        try {
          if (hotspotSymbols.length && m.queryRenderedFeatures({ layers: hotspotSymbols }).length > 0) mark('hotspotNames', at);
        } catch {}
      }
    };
    m.on('render', onRender);
    cl.zoomAtMade = m.getZoom();
  };
  let early;
  Object.defineProperty(window, '__mapEarly', {
    configurable: true,
    get: () => early,
    set: (m) => {
      early = m;
      if (m) hookMap(m);
    },
  });
})();
