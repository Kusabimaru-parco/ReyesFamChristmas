/* =========================================================
   util.js — small helpers shared by every module
   ========================================================= */
const U = {
  TAU: Math.PI * 2,
  clamp: (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a = 0, b = 1) => a + Math.random() * (b - a),
  pick: (arr) => arr[(Math.random() * arr.length) | 0],
  wrapAngle(a) {
    a = (a + Math.PI) % U.TAU;
    if (a < 0) a += U.TAU;
    return a - Math.PI;
  },
  hexToRgb(hex) {
    if (Array.isArray(hex)) return hex;
    let h = String(hex || '#ffffff').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  ease: {
    linear: (t) => t,
    in: (t) => t * t * t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outBack: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outBounce: (t) => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
  },
};

/* Timers — like setTimeout, but on the animation clock, so the story
   script and the visuals never drift apart (even on slow machines). */
const Timers = (() => {
  let list = [];
  function after(ms, fn) {
    const t = { left: ms, fn };
    list.push(t);
    return () => { list = list.filter((x) => x !== t); };
  }
  function update(dtMs) {
    if (!list.length) return;
    const due = [];
    for (const t of list) { t.left -= dtMs; if (t.left <= 0) due.push(t); }
    if (!due.length) return;
    list = list.filter((t) => t.left > 0);
    due.forEach((t) => t.fn());
  }
  return { after, update };
})();

/* Tween — animate numbers on any object over time.
   Tween.to(obj, { key: target }, ms, ease) returns a Promise
   that resolves when the animation ends (or is replaced). */
const Tween = (() => {
  let list = [];
  function to(obj, props, ms, ease = U.ease.inOut) {
    return new Promise((resolve) => {
      // a newer tween on the same key wins
      for (const t of list) if (t.obj === obj) for (const k in props) delete t.to[k];
      const from = {};
      for (const k in props) from[k] = obj[k];
      list.push({ obj, from, to: Object.assign({}, props), ms: Math.max(1, ms), t: 0, ease, resolve });
    });
  }
  function update(dtMs) {
    for (let i = list.length - 1; i >= 0; i--) {
      const tw = list[i];
      tw.t += dtMs;
      const p = Math.min(1, tw.t / tw.ms);
      const e = tw.ease(p);
      let n = 0;
      for (const k in tw.to) { tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e; n++; }
      if (p >= 1 || n === 0) { list.splice(i, 1); tw.resolve(); }
    }
  }
  function killAll() {
    const old = list;
    list = [];
    old.forEach((t) => t.resolve());
  }
  return { to, update, killAll };
})();
