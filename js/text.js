/* =========================================================
   text.js — cinematic words

   Titles : big headlines made of glyph particles that fly in,
            shimmer, then drift away like embers (drawn in the
            same character grid as the tree).
   Say    : crisp HTML text — subtitles that blur in letter by
            letter, a "decoding" role line, the family name, the
            photo frame and the handwritten signature.
   ========================================================= */
const Titles = (() => {
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });
  let rd = null, cur = null, leaving = [];
  const GOLD = [[255, 246, 222], [236, 178, 88]];
  // a heavy, low-contrast font survives being rebuilt out of characters
  const font = (px) => `900 ${px}px "Montserrat", "Arial Black", "Segoe UI", sans-serif`;

  function attach(renderer) { rd = renderer; }

  function colours(c) {
    if (!c) return GOLD;
    const b = U.hexToRgb(c);
    return [[U.lerp(b[0], 255, 0.6), U.lerp(b[1], 255, 0.6), U.lerp(b[2], 255, 0.6)], b];
  }

  // pick a font size (and maybe split into two lines) so the glyph letters
  // stay readable: capital letters should be at least ~6.5 grid rows tall
  function layout(text, o) {
    const W = rd.W, H = rd.H;
    octx.font = font(100);
    const maxW = (o.maxW || 0.8) * W;
    const minCap = rd.ch * 6.5;
    const capMax = Math.max((o.maxH || 0.1) * H, minCap);
    const fit = (w, cap) => Math.min((100 * maxW) / Math.max(1, w), cap / 0.7);
    let lines = [text];
    let size = fit(octx.measureText(text).width, capMax);
    const words = text.split(' ');
    if (size * 0.7 < minCap && words.length > 1) {
      let best = null;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        const w = Math.max(octx.measureText(a).width, octx.measureText(b).width);
        if (!best || w < best.w) best = { a, b, w };
      }
      const s2 = fit(best.w, capMax * 0.8);
      if (s2 > size) { lines = [best.a, best.b]; size = s2; }
    }
    return { lines, size };
  }

  function build(text, o) {
    const { lines, size } = layout(text, o);
    const W = rd.W, H = rd.H;
    const yC = (o.y != null ? o.y : 0.158) * H;
    const capH = size * 0.7, gap = size * 0.32;
    const blockH = lines.length * capH + (lines.length - 1) * gap;
    const top = yC - blockH / 2;
    const pad = Math.ceil(size * 0.35);
    const bandTop = Math.floor(top - pad), bandH = Math.ceil(blockH + pad * 2);
    off.width = Math.max(1, Math.ceil(W));
    off.height = Math.max(1, bandH);
    octx.clearRect(0, 0, off.width, off.height);
    octx.font = font(size);
    octx.textAlign = 'center';
    octx.textBaseline = 'alphabetic';
    octx.fillStyle = '#fff';
    lines.forEach((ln, i) => octx.fillText(ln, W / 2, top - bandTop + capH + i * (capH + gap)));
    const img = octx.getImageData(0, 0, off.width, off.height).data;

    // how much of each cell is covered by the letter → solid glyph inside, lighter at edges
    const heavy = [...'#@%&$8#@&BWM'].map((c) => Glyphs.IDX[c]);
    const mid = [...'%&*+x#'].map((c) => Glyphs.IDX[c]);
    const light = [...'+=:*-'].map((c) => Glyphs.IDX[c]);
    const ow = off.width, oh = off.height;
    const parts = [];
    const r0 = Math.max(0, Math.floor(bandTop / rd.ch)), r1 = Math.min(rd.rows - 1, Math.ceil((bandTop + bandH) / rd.ch));
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < rd.cols; c++) {
        let hit = 0;
        for (let sy = 0; sy < 3; sy++) {
          const ly = Math.round((r + (sy + 0.5) / 3) * rd.ch - bandTop);
          if (ly < 0 || ly >= oh) continue;
          for (let sx = 0; sx < 3; sx++) {
            const lx = Math.round((c + (sx + 0.5) / 3) * rd.cw);
            if (lx < ow && img[(ly * ow + lx) * 4 + 3] > 110) hit++;
          }
        }
        if (hit < 3) continue;
        const cov = hit / 9;
        const cx = (c + 0.5) * rd.cw, cy = (r + 0.5) * rd.ch;
        const set = cov > 0.7 ? heavy : cov > 0.45 ? mid : light;
        const ang = Math.random() * U.TAU, dist = U.rand(40, 300);
        parts.push({
          x: cx, y: cy,
          sx: cx + Math.cos(ang) * dist, sy: cy + Math.sin(ang) * dist * 0.6,
          d: (cx / W) * 0.55 + Math.random() * 0.35,
          g: set[(c * 7 + r * 13) % set.length],
          b: 0.55 + 0.45 * cov,
          v: U.clamp((cy - top) / Math.max(1, blockH)),
          od: Math.random() * 0.45, vx: U.rand(-40, 40),
        });
      }
    }
    return { text, o, parts, t: 0, state: 'in', cols: colours(o.color), top: bandTop, bottom: top + blockH };
  }

  function setRoleTop(T) {
    const y = T ? T.bottom + rd.ch * 2.8 : rd.H * 0.24;
    document.documentElement.style.setProperty('--role-top', `${Math.round(y)}px`);
  }

  function show(text, o = {}) {
    hide();
    if (!text || !rd) return null;
    cur = build(String(text), o);
    setRoleTop(cur);
    return cur;
  }
  function hide() {
    if (cur) { cur.state = 'out'; cur.t = 0; leaving.push(cur); cur = null; }
  }
  function clear() { cur = null; leaving = []; }
  function relayout() {
    if (!cur || !rd) return;
    const keep = cur;
    cur = build(keep.text, keep.o);
    cur.t = 10; // already assembled
    setRoleTop(cur);
  }
  function update(dt) {
    if (cur) cur.t += dt;
    for (let i = leaving.length - 1; i >= 0; i--) {
      leaving[i].t += dt;
      if (leaving[i].t > 1.6) leaving.splice(i, 1);
    }
  }

  function drawOne(T, time) {
    const S = Glyphs.SCRAMBLE, t = T.t, [c0, c1] = T.cols, W = rd.W;
    const sweep = (((time * 0.45) % 1.8) - 0.4) * W;
    for (const p of T.parts) {
      let x, y, a, g = p.g;
      if (T.state === 'in') {
        const k = U.clamp((t - p.d) / 0.95);
        if (k <= 0) continue;
        const e = U.ease.out(k);
        x = U.lerp(p.sx, p.x, e); y = U.lerp(p.sy, p.y, e);
        a = Math.min(1, k * 1.6);
        if (k < 0.85 || Math.random() < 0.004) g = S[(Math.random() * S.length) | 0];
      } else {
        const k = U.clamp((t - p.od) / 0.9);
        a = 1 - k;
        if (a <= 0) continue;
        x = p.x + p.vx * k; y = p.y - k * k * 120;
        if (Math.random() < 0.3) g = S[(Math.random() * S.length) | 0];
      }
      const sh = Math.max(0, 1 - Math.abs(p.x + p.y * 0.6 - sweep) / 70);
      const k2 = a * p.b * (1 + sh * 0.5);
      rd.plot(x, y, 0.01, g,
        U.lerp(c0[0], c1[0], p.v) * k2 + sh * 50 * a,
        U.lerp(c0[1], c1[1], p.v) * k2 + sh * 50 * a,
        U.lerp(c0[2], c1[2], p.v) * k2 + sh * 50 * a);
    }
  }
  function draw(_rd, time) {
    for (const T of leaving) drawOne(T, time);
    if (cur) drawOne(cur, time);
  }

  return { attach, show, hide, clear, relayout, update, draw };
})();

const Say = (() => {
  const $ = (id) => document.getElementById(id);
  const tok = (el) => (el._tok = (el._tok || 0) + 1);

  // wrap each letter so it can blur in on its own
  function letters(el, text, stepMs) {
    el.innerHTML = '';
    let i = 0;
    String(text).split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); return; }
      const w = document.createElement('span');
      w.className = 'w';
      for (const ch of part) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = ch;
        s.style.transitionDelay = `${i++ * stepMs}ms`;
        w.appendChild(s);
      }
      el.appendChild(w);
    });
  }
  function reveal(el, text, stepMs = 22) {
    const t = tok(el);
    el.classList.remove('in', 'out');
    if (!text) { el.innerHTML = ''; return; }
    letters(el, text, stepMs);
    void el.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (el._tok === t) el.classList.add('in'); }));
  }
  function fadeOut(el, clearAfter = true) {
    const t = tok(el);
    if (!el.classList.contains('in')) { if (clearAfter) el.innerHTML = ''; return; }
    el.classList.add('out');
    setTimeout(() => {
      if (el._tok !== t) return;
      el.classList.remove('in', 'out');
      if (clearAfter) el.innerHTML = '';
    }, 750);
  }

  function scramble(el, text, dur = 900) {
    const t = tok(el);
    const chars = '!<>-_\\/[]{}=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const start = performance.now();
    el.classList.remove('out');
    el.classList.add('in');
    const frame = (now) => {
      if (el._tok !== t) return;
      const p = Math.min(1, (now - start) / dur);
      const n = Math.floor(p * text.length);
      let s = text.slice(0, n);
      for (let i = n; i < text.length; i++) s += text[i] === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0];
      el.textContent = s;
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  return {
    // a subtitle; with sub, a second line waits (hidden, its space kept) under it until sub(…) shows it
    caption(text, sub) {
      const el = $('caption');
      reveal(el, text, 20);
      el.classList.toggle('two', !!(text && sub));
      if (text && sub) {
        const s = document.createElement('span');
        s.className = 'sub';
        s._text = String(sub);
        letters(s, s._text, 20);
        el.appendChild(s);
      }
    },
    // show the second line under the caption (the first stays)
    sub(text) {
      const el = $('caption');
      text = String(text || '');
      let s = el.querySelector('.sub');
      if (!s) {
        el.classList.add('two');
        s = document.createElement('span');
        s.className = 'sub';
        el.appendChild(s);
      }
      if (s._text === text && !s.classList.contains('in')) { requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('in'))); return; }
      s._text = text;
      reveal(s, text, 20);
    },
    hideCaption: () => fadeOut($('caption')),
    role: (text) => (text ? scramble($('role'), String(text)) : fadeOut($('role'))),
    hideRole: () => fadeOut($('role')),
    family(text, top) {
      const el = $('family');
      el.style.top = `${Math.round(top)}px`;
      reveal(el, text, 45);
    },
    photo(rect) {
      const el = $('photo');
      Object.assign(el.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
      void el.offsetWidth;
      el.classList.add('in');
    },
    signature(text, top) {
      const el = $('signature');
      el.textContent = text || '';
      el.style.top = `${Math.round(top)}px`;
      el.classList.remove('in');
      void el.offsetWidth;
      el.classList.add('in');
    },
    fine(text) {
      const el = $('fine');
      el.textContent = text || '';
      el.classList.add('in');
    },
    clearFinale() {
      fadeOut($('family'));
      $('photo').classList.remove('in');
      $('signature').classList.remove('in');
      $('fine').classList.remove('in');
    },
    clearAll() {
      this.hideCaption(); this.hideRole(); this.clearFinale();
    },
  };
})();
