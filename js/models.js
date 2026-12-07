/* =========================================================
   models.js — what's inside the gifts

   Little 3D models made of points, drawn as glyphs by world.js
   when a gift opens (see "gifts" in world.js):
     fish     an eye-catching long-finned fish in a bubble of water
     book     a hardcover that leans back, opens, and turns its pages
     artset   a wooden art case: the lid opens, the pencils fan out
     pen      a fountain pen that uncaps and writes loops and a star
     clapper  a film clapperboard that opens and snaps shut
     bone     a dog bone with a bow, tossed end over end (a dog's present)
     ball     a tennis ball that drops onto its box and bounces (a dog's present)
     jack     the jack-in-the-box sign that pops up first (gift.tease)

   A model = points in its own space (y up, +z faces the camera
   while it's shown, about 1 unit across) + pose(t, st): one
   matrix per part at time t (seconds since it started rising out
   of its box); st goes 0 → 1 as it settles onto its box after
   the message. Everything is a pure function of t and st, so any
   moment can be frozen (?gift=2&at=7). Models are built the first
   time they're needed and kept.
   ========================================================= */
const Models = (() => {
  const { TAU, clamp, lerp } = U;
  const IDX = Glyphs.IDX;
  const G = (ch) => (IDX[ch] !== undefined ? IDX[ch] : IDX['*']);
  // how world.js turns a point into a glyph
  const MAT = { SOLID: 0, THIN: 1, STROKE: 2, METAL: 3, GLOW: 4, SCALE: 5, DARK: 6, PAPER: 7 };
  const { SOLID, THIN, STROKE, METAL, GLOW, SCALE, PAPER } = MAT;
  const RISE = 1.35; // seconds a model takes to rise out of its box
  // the jack-in-the-box (seconds after it springs out): it flips to the second word, laughs, and ducks back in
  const TEASE = { spin: 2.4, laugh: 3.0, ret: [2.4, 4.6], out: 0.5 };
  const TEXTG = [...'#%&@$8B'].map(G); // letters look like the glowing titles

  /* ---- 3×4 matrices [3×3 row-major, then tx ty tz]: p' = A·p + t ---- */
  const M = {
    T: (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z],
    S: (k, ky = k, kz = k) => [k, 0, 0, 0, ky, 0, 0, 0, kz, 0, 0, 0],
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c, 0, 0, 0]; },
    ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c, 0, 0, 0]; },
    rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1, 0, 0, 0]; },
    mul(a, b) {
      return [
        a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
        a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
        a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
        a[0] * b[9] + a[1] * b[10] + a[2] * b[11] + a[9],
        a[3] * b[9] + a[4] * b[10] + a[5] * b[11] + a[10],
        a[6] * b[9] + a[7] * b[10] + a[8] * b[11] + a[11],
      ];
    },
    // chain(A, B, C) = A·B·C: C acts first
    chain(...m) { let r = m[0]; for (let i = 1; i < m.length; i++) r = M.mul(r, m[i]); return r; },
    apply: (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]],
  };

  /* ---- helpers ---- */
  function pt(list, x, y, z, nx, ny, nz, c, mat, part = 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    const q = { x, y, z, nx: nx / l, ny: ny / l, nz: nz / l, dx: 0, dy: 1, dz: 0, r: c[0], g: c[1], b: c[2], ci: null, mat, part, gl: 0, fl: Math.random(), lit: 0, def: 0 };
    list.push(q);
    return q;
  }
  const dir = (q, dx, dy, dz) => { const l = Math.hypot(dx, dy, dz) || 1; q.dx = dx / l; q.dy = dy / l; q.dz = dz / l; return q; };
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hsl = (h, s, l) => {
    const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    return [f(0), f(8), f(4)];
  };

  // where the letters of `text` are (the titles' heavy font), scaled to fit maxW × maxH
  const FONT = (px) => `900 ${px}px "Montserrat", "Arial Black", "Segoe UI", sans-serif`;
  function ink(text, maxW, maxH) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), F = 160;
    x.font = FONT(F);
    const m = x.measureText(text);
    const asc = m.actualBoundingBoxAscent || F * 0.72, des = m.actualBoundingBoxDescent || 0;
    const l = m.actualBoundingBoxLeft || 0, r = m.actualBoundingBoxRight || m.width;
    const iw = Math.max(1, Math.ceil(l + r) + 6), ih = Math.max(1, Math.ceil(asc + des) + 6);
    c.width = iw; c.height = ih;
    x.font = FONT(F);
    x.fillStyle = '#fff';
    x.fillText(text, 3 + l, 3 + asc);
    const a = x.getImageData(0, 0, iw, ih).data, sc = Math.min(maxW / iw, maxH / ih);
    return {
      w: iw * sc, h: ih * sc,
      at(px, py) {
        const i = Math.floor(px / sc + iw / 2), j = Math.floor(ih / 2 - py / sc);
        return i >= 0 && j >= 0 && i < iw && j < ih ? a[(j * iw + i) * 4 + 3] / 255 : 0;
      },
    };
  }
  // glowing letters on a flat face at depth z (nz = which way the face looks); mirror = for a back face
  function letters(list, text, maxW, maxH, cx, cy, z, nz, col, part, st, mirror) {
    if (!text) return;
    const k = ink(text, maxW, maxH);
    for (let y = -k.h / 2; y <= k.h / 2; y += st) {
      for (let x = -k.w / 2; x <= k.w / 2; x += st * 0.8) {
        if (k.at(x, y) < 0.5) continue;
        pt(list, cx + (mirror ? -x : x), cy + y, z, 0, 0, nz, col, GLOW, part).gl = TEXTG[(Math.random() * TEXTG.length) | 0];
      }
    }
  }
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  // a line glyph for a direction in a model's own xy (y up), as it looks facing us: - / | \
  const SL = { h: G('-'), v: G('|'), up: G('/'), dn: G('\\') };
  function slantM(dx, dy) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay < 0.414 * ax) return SL.h;
    if (ax < 0.25 * ay) return SL.v;
    return dx * dy > 0 ? SL.up : SL.dn;
  }
  // a rotation that turns +y toward (dx, dy, dz), with +z turned as near to us (+z) as it can be
  function orient(dx, dy, dz) {
    let l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    let zx = -dz * dx, zy = -dz * dy, zz = 1 - dz * dz;
    l = Math.hypot(zx, zy, zz);
    if (l < 1e-4) { zx = 1; zy = 0; zz = 0; l = 1; }
    zx /= l; zy /= l; zz /= l;
    return [dy * zz - dz * zy, dx, zx, dz * zx - dx * zz, dy, zy, dx * zy - dy * zx, dz, zz, 0, 0, 0];
  }

  /* ================= the fish ================= */
  // A long-finned fancy fish (betta-like): royal-blue body with turquoise scales, violet → red → pink fins.
  // It swims in place inside a bubble of water, turns round now and then, and blows bubbles.
  function fish() {
    const pts = [];
    const X0 = 0.34, X1 = -0.28, st = 0.012, sf = 0.0135; // nose, tail root, point spacing
    const hh = (u) => (u < 0.34 ? 0.13 * Math.sqrt(Math.max(0, 1 - Math.pow((0.34 - u) / 0.34, 2))) : lerp(0.13, 0.042, Math.pow((u - 0.34) / 0.66, 1.15)));
    const ht = (u) => Math.max(0.006, hh(u) * 0.52);
    const uAt = (x) => clamp((X0 - x) / (X0 - X1));
    const BLUE = [40, 92, 255], TEAL = [60, 230, 255], HEAD = [120, 74, 238], BELLY = [160, 178, 255];
    const FIN = [[56, 100, 246], [152, 72, 255], [255, 58, 130], [255, 182, 216]];
    const finCol = (f) => (f < 0.3 ? mix(FIN[0], FIN[1], f / 0.3) : f < 0.78 ? mix(FIN[1], FIN[2], (f - 0.3) / 0.48) : mix(FIN[2], FIN[3], (f - 0.78) / 0.22));
    const fin = (x, y, z, rx, ry, f) => { const q = dir(pt(pts, x, y, z, 0, 0, 1, finCol(clamp(f)), STROKE), rx, ry, 0); q.fin = 1; q.fr = clamp(f); q.def = 1; return q; };

    // the body: an oval cross-section that swells behind the head and narrows to the tail
    for (let x = X0; x >= X1 - 1e-6; x -= st) {
      const u = uAt(x), a = Math.max(0.004, hh(u)), b = ht(u);
      const slope = (hh(uAt(x + 0.01)) - hh(uAt(x - 0.01))) / 0.02;
      const n = Math.max(6, Math.round((Math.PI * (a + b)) / st));
      for (let j = 0; j < n; j++) {
        const ph = (j / n) * TAU, sy = Math.sin(ph), cz = Math.cos(ph);
        let c = mix(HEAD, BLUE, smooth(0.1, 0.42, u));
        c = mix(c, TEAL, 0.6 * Math.max(0, Math.sin(u * 52 + ph * 3) * Math.sin(ph * 8 - u * 20)));
        if (sy < -0.5) c = mix(c, BELLY, 0.35);
        pt(pts, x, a * sy, b * cz, -0.52 * slope, 0.52 * sy, cz, c, SCALE).def = 1;
      }
    }
    // eyes, and the line of the gill cover
    for (const sd of [1, -1]) {
      const ue = 0.13, xe = lerp(X0, X1, ue), ye = 0.032, ze = sd * ht(ue) * Math.sqrt(Math.max(0, 1 - (ye / hh(ue)) ** 2));
      for (let r = 0; r <= 0.022; r += 0.0055) {
        const n = Math.max(1, Math.round(r * 300));
        for (let k = 0; k < n; k++) {
          const an = (k / n) * TAU, q = pt(pts, xe + Math.cos(an) * r, ye + Math.sin(an) * r, ze + sd * 0.008, 0, 0, sd, r < 0.008 ? [24, 18, 40] : [255, 252, 240], r < 0.008 ? MAT.DARK : GLOW);
          q.gl = G(r < 0.008 ? '●' : 'O');
          q.def = 1;
        }
      }
      const ug = 0.25, xg = lerp(X0, X1, ug), ag = hh(ug), bg = ht(ug);
      for (let ph = -1.0; ph <= 1.1; ph += 0.06) {
        const q = pt(pts, xg - 0.02 * Math.cos(ph), ag * Math.sin(ph) * 0.92, sd * (bg * Math.cos(ph) + 0.005), 0, 0, sd, [130, 245, 255], STROKE);
        dir(q, 0.3 * Math.sin(ph), Math.cos(ph), 0).def = 1;
      }
    }
    // the tail: a big half-moon fan of rays with a scalloped edge
    const cx = X1 + 0.03, RT = 0.44;
    const Rt = (th) => RT * (1 - 0.16 * Math.pow(Math.abs(th) / 1.95, 4)) * (1 + 0.05 * Math.sin(th * 10));
    for (let r = 0.025; r <= RT * 1.06; r += sf) {
      for (let th = -1.95; th <= 1.95; th += (sf * 1.1) / r) {
        const R = Rt(th);
        if (r <= R) fin(cx - r * Math.cos(th), r * Math.sin(th), 0, -Math.cos(th), Math.sin(th), r / R);
      }
    }
    // the tall dorsal fin, sweeping back
    for (let s = 0; s <= 1; s += 0.03) {
      const bx = lerp(0.12, X1 - 0.02, s), by = hh(uAt(bx)) * 0.95, Hd = (0.06 + 0.25 * Math.pow(s, 1.1)) * (1 + 0.07 * Math.sin(s * 31));
      for (let d = 0; d <= Hd; d += sf) fin(bx - 0.527 * d, by + 0.85 * d, 0, -0.62, 1, 0.05 + (0.95 * d) / Hd);
    }
    // the long anal fin underneath
    for (let s = 0; s <= 1; s += 0.032) {
      const bx = lerp(0.1, X1 - 0.01, s), by = -hh(uAt(bx)) * 0.95, Ha = (0.08 + 0.18 * s) * (1 + 0.07 * Math.sin(s * 27));
      for (let d = 0; d <= Ha; d += sf) fin(bx - 0.482 * d, by - 0.876 * d, 0, -0.55, -1, 0.05 + (0.95 * d) / Ha);
    }
    // little pectoral fins that flutter, and two thin streamers below
    for (const sd of [1, -1]) {
      const ax = lerp(X0, X1, 0.27), az = sd * ht(0.27) * 0.9;
      for (let a = -0.5; a <= 1.1; a += 0.13) {
        for (let r = 0.01; r <= 0.075; r += 0.011) {
          const q = fin(ax - r * Math.cos(a), -0.03 - r * Math.sin(a) * 0.8, az + sd * r * 0.35, -Math.cos(a), -Math.sin(a), r / 0.075);
          q.pec = sd; q.r = 140; q.g = 205; q.b = 255;
        }
      }
      const vx = lerp(X0, X1, 0.33), vy = -hh(0.33) * 0.92;
      for (let d = 0; d <= 0.24; d += 0.011) {
        const q = fin(vx - 0.45 * d, vy - d, sd * 0.025, -0.45, -1, d / 0.24);
        q.r = 255; q.g = lerp(90, 170, d / 0.24); q.b = lerp(110, 200, d / 0.24);
      }
    }

    // swimming: a wave runs down the body to the tail; the fins ripple
    const heading = (t) => { const tc = ((t % 14) + 14) % 14; return -Math.PI * (smooth(5.5, 7, tc) - smooth(12.5, 14, tc)) + 0.28 * Math.sin(0.9 * t); };
    const bob = (t) => 0.03 * Math.sin(1.4 * t);
    return {
      pts,
      // float / settleY: how high its origin is above the top of its box, on show / settled
      frame: { w: 1.2, h: 1.2, cy: 0 }, float: 0.62, settleS: 0.48, settleY: 0.3, show: 0.9,
      globe: 0.58, // the bubble of water around it
      cues: [[RISE + 0.3, 'bloop']],
      deform(q, t, o) {
        let z = q.z + (0.006 + 0.07 * smooth(0.1, -0.7, q.x)) * Math.sin(7 * t - 9 * (X0 - q.x));
        if (q.fin) z += 0.018 * q.fr * Math.sin(3.2 * t + 7 * q.fr + q.fl * 2);
        if (q.pec) z += q.pec * q.fr * 0.05 * (0.5 + 0.5 * Math.sin(t * 10));
        o[0] = q.x; o[1] = q.y; o[2] = z;
      },
      pose: (t) => [M.chain(M.T(0, bob(t), 0), M.ry(heading(t)), M.T(0.19, 0, 0))],
      extras(t, plot) { // bubbles from its mouth
        for (let j = 0; j < 6; j++) {
          const per = 2.8, tau = (((t + j * 0.47) % per) + per) % per, b = t - tau, ps = heading(b);
          const x = 0.53 * Math.cos(ps) + 0.025 * Math.sin(tau * 5 + j), z = -0.53 * Math.sin(ps), y = bob(b) + 0.02 + tau * 0.19;
          if (x * x + y * y + z * z > 0.25) continue;
          plot(x, y, z, G(tau < 0.6 ? '.' : tau < 1.7 ? 'o' : 'O'), 175, 236, 255, Math.min(1, tau * 3) * (1 - tau / per));
        }
      },
    };
  }

  /* ================= the book ================= */
  // A clothbound hardcover: deep teal with gold tooling (a frame with a diamond in each corner and
  // an ornament in the middle, plus the words in gift.cover if there are any), cream pages and a
  // red ribbon. It comes up closed, leans back, opens, three pages turn, and letters float up off the pages.
  function book(o) {
    const pts = [];
    const W = 0.54, HB = 0.76, T = 0.15, c = 0.012, sc = 0.015;
    const x0 = -W / 2, x1 = W / 2, y0 = -HB / 2, y1 = HB / 2;
    const CLOTH = [30, 112, 120], END = [204, 184, 140], CREAM = [234, 222, 194], EDGE = [226, 212, 182];
    const INK = [100, 84, 70], HEAD = [36, 124, 132], RIBBON = [206, 40, 52], GOLD = [255, 206, 100];
    // the covers: the back one (part 0) stays, the front one (part 1) swings open; inside they're endpaper
    for (let x = x0; x <= x1 + 1e-6; x += sc) {
      for (let y = y0; y <= y1 + 1e-6; y += sc) {
        const g = 0.88 + 0.12 * Math.random(), L = [CLOTH[0] * g, CLOTH[1] * g, CLOTH[2] * g];
        pt(pts, x, y, -T / 2, 0, 0, -1, L, THIN, 0).ci = END;
        pt(pts, x, y, T / 2, 0, 0, 1, L, THIN, 1).ci = END;
      }
    }
    // the spine (part 5), with two gold bands; it folds flat behind the pages as the book opens
    for (let y = y0; y <= y1 + 1e-6; y += sc) {
      const band = Math.abs(y - (y1 - 0.1)) < 0.014 || Math.abs(y - (y0 + 0.1)) < 0.014;
      for (let a = Math.PI / 2; a <= 1.5 * Math.PI + 1e-6; a += 0.16) {
        pt(pts, x0 + Math.cos(a) * (T / 2) * 0.7, y, Math.sin(a) * (T / 2), Math.cos(a), 0, Math.sin(a), band ? GOLD : CLOTH, band ? METAL : SOLID, 5);
      }
    }
    // the page edges (right half stays with the back, left half goes with the front cover)
    for (const [part, za, zb] of [[0, -T / 2 + c, -0.003], [1, 0.003, T / 2 - c]]) {
      for (let x = x0 + 0.008; x <= x1 - c + 1e-6; x += 0.012) {
        for (let z = za; z <= zb + 1e-6; z += 0.012) {
          dir(pt(pts, x, y1 - c, z, 0, 1, 0, EDGE, STROKE, part), 1, 0, 0);
          dir(pt(pts, x, y0 + c, z, 0, -1, 0, EDGE, STROKE, part), 1, 0, 0);
        }
      }
      for (let y = y0 + c; y <= y1 - c + 1e-6; y += 0.012) for (let z = za; z <= zb + 1e-6; z += 0.012) dir(pt(pts, x1 - c, y, z, 1, 0, 0, EDGE, STROKE, part), 0, 1, 0);
    }
    // the two pages you see when it's open: a column of print each, in paragraphs; the left one starts a chapter
    const pa = x0 + 0.006, pb = x1 - c;
    const page = (part, z, nz, left) => {
      for (let x = pa; x <= pb + 1e-6; x += 0.016) for (let y = y0 + c; y <= y1 - c + 1e-6; y += 0.016) pt(pts, x, y, z, 0, 0, nz, CREAM, PAPER, part).lit = 1;
      // words from xs to xe as you read them (the left page is built mirrored: it's seen once the cover has turned over)
      const line = (xs, xe, y, col) => {
        for (let x = xs; x < xe;) {
          const wl = Math.min(xe - x, 0.025 + Math.random() * 0.06);
          for (let xx = x; xx <= x + wl; xx += 0.008) dir(pt(pts, left ? pa + pb - xx : xx, y, z + nz * 0.002, 0, 0, nz, col, STROKE, part), 1, 0, 0).lit = 0.35;
          x += wl + 0.014;
        }
      };
      const xa = pa + 0.045, xb = pb - 0.03;
      let y = y1 - 0.075;
      if (left) { line((xa + xb) / 2 - 0.07, (xa + xb) / 2 + 0.07, y, HEAD); y -= 0.075; }
      for (let k = 0; y >= y0 + 0.06; y -= 0.032, k++) {
        const p = k % 6;
        line(xa + (p === 0 ? 0.04 : 0), p === 5 ? lerp(xa, xb, 0.3 + 0.45 * Math.random()) : xb, y, INK);
      }
    };
    page(0, -0.0015, 1, false);
    page(1, 0.0015, -1, true);
    // the ribbon: lies on the right-hand page and hangs out of the bottom
    for (let y = y1 - 0.02; y >= y0 - 0.14; y -= 0.008) {
      for (const dx of [0, 0.011]) dir(pt(pts, 0.07 + dx + 0.01 * Math.sin(y * 9), y, 0.001, 0, 0, 1, RIBBON, STROKE, 0), 0, 1, 0);
    }
    // the front cover: a gold frame with a diamond in each corner, an ornament, and the words in gift.cover
    const zc = T / 2 + 0.004, e = 0.034, fx0 = x0 + e + 0.012, fx1 = x1 - e, fy0 = y0 + e, fy1 = y1 - e;
    for (let x = fx0; x <= fx1 + 1e-6; x += 0.008) for (const y of [fy0, fy1]) dir(pt(pts, x, y, zc, 0, 0, 1, GOLD, STROKE, 1), 1, 0, 0);
    for (let y = fy0; y <= fy1 + 1e-6; y += 0.008) for (const x of [fx0, fx1]) dir(pt(pts, x, y, zc, 0, 0, 1, GOLD, STROKE, 1), 0, 1, 0);
    const gem = (cx, cy, r) => { for (let x = -r; x <= r + 1e-6; x += 0.0055) for (let y = -r; y <= r + 1e-6; y += 0.0055) if (Math.abs(x) + Math.abs(y) <= r) pt(pts, cx + x, cy + y, zc + 0.002, 0, 0, 1, GOLD, METAL, 1); };
    for (const x of [fx0, fx1]) for (const y of [fy0, fy1]) gem(x, y, 0.022);
    const words = String(o.cover || '').trim().split(/\s+/).filter(Boolean), half = Math.ceil(words.length / 2);
    const lines = words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : words;
    lines.forEach((ln, i) => letters(pts, ln, 0.4, 0.09, 0, (lines.length > 1 ? 0.2 : 0.15) - i * 0.125, zc + 0.002, 1, GOLD, 1, 0.0055));
    // the ornament: a diamond outline round a four-pointed star, with a dot beyond each of its points
    const os = lines.length ? 0.72 : 1, oy = lines.length ? -0.12 : 0.01, DX = 0.1 * os, DY = 0.15 * os;
    const V = [[0, DY], [DX, 0], [0, -DY], [-DX, 0]];
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = V[k], [bx, by] = V[(k + 1) % 4], L = Math.hypot(bx - ax, by - ay);
      for (let u = 0; u <= L + 1e-6; u += 0.007) dir(pt(pts, ax + ((bx - ax) * u) / L, oy + ay + ((by - ay) * u) / L, zc, 0, 0, 1, GOLD, STROKE, 1), bx - ax, by - ay, 0);
    }
    for (let x = -0.06; x <= 0.06 + 1e-6; x += 0.005) {
      for (let y = -0.09; y <= 0.09 + 1e-6; y += 0.005) {
        const ax = Math.abs(x), ay = Math.abs(y);
        if (ax / 0.06 + ay / 0.016 <= 1 || ax / 0.014 + ay / 0.09 <= 1 || ax * ax + ay * ay < 0.00033) pt(pts, x * os, oy + y * os, zc + 0.002, 0, 0, 1, GOLD, METAL, 1);
      }
    }
    for (const [x, y] of V) gem(x * 1.3, oy + y * 1.22, 0.012 * os);
    // three pages that turn once it's open
    for (let k = 0; k < 3; k++) {
      for (let x = x0 + 0.006; x <= x1 - c + 1e-6; x += 0.02) {
        for (let y = y0 + c; y <= y1 - c + 1e-6; y += 0.02) {
          const q = pt(pts, x, y, 0.002 + k * 0.0006, 0, 0, 1, CREAM, PAPER, 2 + k);
          q.lit = 1; q.def = 1; q.sheet = k;
        }
      }
    }

    const openAt = (s) => U.ease.inOut(clamp((s - 0.7) / 1.25));
    const turnAt = (s, k) => U.ease.inOut(clamp((s - 2.15 - k * 0.42) / 0.8));
    const LET = [...'abcdefghijklmnopqrstuvwxyz'].map(G);
    return {
      pts,
      frame: { w: 1.15, h: 0.95, cy: 0 }, float: 0.5, settleS: 0.5, settleY: 0.2, show: 2.4,
      cues: [[RISE + 0.7, 'swell'], [RISE + 2.15, 'flip'], [RISE + 2.2, 'sparkle'], [RISE + 2.57, 'flip'], [RISE + 2.99, 'flip']],
      glow: (t) => 0.4 * openAt(t - RISE),
      deform(q, t, out) { // a turning page curls
        const f = turnAt(t - RISE, q.sheet);
        out[0] = q.x; out[1] = q.y; out[2] = q.z + Math.sin((Math.PI * (q.x - x0)) / W) * 0.07 * Math.sin(Math.PI * f);
      },
      pose(t) {
        const s = t - RISE, open = openAt(s);
        const tilt = lerp(0.1, 0.72, U.ease.inOut(clamp((s - 0.15) / 1.3)));
        const wob = (1 - U.ease.inOut(clamp((s + 0.4) / 1.2))) * 0.45 * Math.sin(t * 1.25) + 0.05 * Math.sin(t * 0.5) * open;
        const base = M.chain(M.ry(wob), M.rx(-tilt), M.T((W / 2) * open, 0, 0)); // recentred: an open book's middle is its spine
        const hinge = (phi) => M.chain(base, M.T(x0, 0, 0), M.ry(-phi), M.T(-x0, 0, 0));
        const out = [base, hinge(Math.PI * open)];
        for (let k = 0; k < 3; k++) { const f = turnAt(s, k); out.push(f > 0 && f < 1 ? hinge(Math.PI * f) : null); }
        const fold = 0.95 * open; // the spine flattens against the back, out of sight behind the open pages
        out.push(M.chain(base, M.T(0, 0, (-T / 2) * fold), M.S(1, 1, 1 - fold)));
        return out;
      },
      extras(t, plot, P, st = 0) { // letters lift off the open pages and drift up, with a few sparkles (until it settles)
        const open = clamp((t - RISE - 1.2) / 0.8) * (1 - smooth(0, 0.6, st));
        if (open <= 0) return;
        for (let j = 0; j < 22; j++) {
          const per = 2.6 + (j % 5) * 0.3, ph = (t + j * 0.61) / per, tau = ph - Math.floor(ph);
          const k = open * Math.sin(Math.PI * tau), sp = j % 5 === 0;
          const gl = sp ? G('✦') : LET[(j * 7 + Math.floor(ph) * 11) % LET.length];
          plot(Math.sin(j * 12.9898) * 0.42 + 0.03 * Math.sin(t * 2 + j), -0.05 + tau * 0.75, 0.08 + Math.cos(j * 4.1) * 0.06,
            gl, 255, sp ? 226 : 238, sp ? 150 : 200, k);
        }
      },
    };
  }

  /* ================= the art set ================= */
  // A wooden artist's case with brass corners: 24 coloured pencils, a palette of paints,
  // brushes and tubes. It comes up closed, the lid swings open and the pencils fan out like a rainbow.
  function artset() {
    const pts = [];
    const L = 0.92, D = 0.46, HB = 0.11, HL = 0.05, TILT = 0.55, CASE_Y = -0.24;
    const x0 = -L / 2, x1 = L / 2, z0 = -D / 2, z1 = D / 2, sw = 0.014;
    const WOOD = [190, 116, 60], VELVET = [124, 24, 46], BRASS = [238, 190, 94], SILVER = [205, 210, 222];
    const grain = (a, b) => 0.82 + 0.18 * Math.sin(a * 95 + Math.sin(b * 13) * 2.4);
    const wood = (q, a, b, gx, gz) => { const g = grain(a, b); q.r = WOOD[0] * g; q.g = WOOD[1] * g; q.b = WOOD[2] * g; return dir(q, gx, 0, gz); };
    // the case (part 0): four walls, the rim, the velvet floor
    for (let x = x0; x <= x1 + 1e-6; x += sw) {
      for (let y = -HB; y <= 0; y += sw) {
        wood(pt(pts, x, y, z1, 0, 0, 1, WOOD, SOLID, 0), y, x, 1, 0);
        wood(pt(pts, x, y, z0, 0, 0, -1, WOOD, SOLID, 0), y, x, 1, 0);
      }
      for (const z of [z1 - 0.006, z0 + 0.006]) wood(pt(pts, x, 0, z, 0, 1, 0, WOOD, SOLID, 0), z, x, 1, 0);
    }
    for (let z = z0; z <= z1 + 1e-6; z += sw) {
      for (let y = -HB; y <= 0; y += sw) {
        wood(pt(pts, x1, y, z, 1, 0, 0, WOOD, SOLID, 0), y, z, 0, 1);
        wood(pt(pts, x0, y, z, -1, 0, 0, WOOD, SOLID, 0), y, z, 0, 1);
      }
      for (const x of [x1 - 0.006, x0 + 0.006]) wood(pt(pts, x, 0, z, 0, 1, 0, WOOD, SOLID, 0), z, x, 0, 1);
    }
    for (let x = x0 + 0.012; x <= x1 - 0.012; x += 0.018) for (let z = z0 + 0.012; z <= z1 - 0.012; z += 0.018) pt(pts, x, -HB + 0.012, z, 0, 1, 0, VELVET, SOLID, 0);
    // brass clasp on the front
    for (let x = -0.03; x <= 0.03; x += 0.008) for (let y = -0.07; y <= -0.012; y += 0.008) pt(pts, x, y, z1 + 0.004, 0, 0, 1, BRASS, METAL, 0);
    // a palette of paints, two brushes and three tubes on the right
    const PANS = [[230, 40, 40], [255, 140, 30], [255, 220, 40], [70, 190, 80], [40, 200, 200], [50, 100, 240], [150, 70, 220], [140, 80, 40]];
    PANS.forEach((cc, i) => {
      const px = 0.19 + (i % 2) * 0.075, pz = -0.17 + ((i / 2) | 0) * 0.065;
      for (let x = -0.026; x <= 0.026; x += 0.009) for (let z = -0.022; z <= 0.022; z += 0.009) pt(pts, px + x, -HB + 0.03, pz + z, 0, 1, 0, cc, SOLID, 0);
    });
    for (const bx of [0.37, 0.415]) {
      for (let z = -0.2; z <= 0.19; z += 0.01) {
        const tip = z > 0.12, fer = z > 0.08 && !tip;
        const cc = tip ? [120, 78, 46] : fer ? SILVER : bx < 0.4 ? [170, 34, 40] : [214, 170, 112];
        dir(pt(pts, bx, -HB + 0.03, z, 0, 1, 0, cc, fer ? METAL : STROKE, 0), 0, 0, 1);
      }
    }
    [[230, 40, 60], [40, 110, 230], [250, 200, 40]].forEach((cc, i) => {
      const tz = 0.11 + i * 0.045;
      for (let x = 0.16; x <= 0.31; x += 0.009) {
        for (let a = 0; a < TAU; a += TAU / 6) {
          const band = x > 0.2 && x < 0.26, cap = x > 0.29;
          pt(pts, x, -HB + 0.035 + Math.sin(a) * 0.016, tz + Math.cos(a) * 0.016, 0, Math.sin(a), Math.cos(a), band ? cc : cap ? [40, 40, 48] : SILVER, band ? SOLID : METAL, 0);
        }
      }
    });
    // the lid (part 1), hinged at the back: wood outside with brass corners, velvet inside
    for (let x = x0; x <= x1 + 1e-6; x += 0.016) {
      for (let z = z0; z <= z1 + 1e-6; z += 0.016) {
        const corner = (Math.abs(x) > L / 2 - 0.045) && (Math.abs(z) > D / 2 - 0.045);
        if (corner) pt(pts, x, HL + 0.002, z, 0, 1, 0, BRASS, METAL, 1);
        else wood(pt(pts, x, HL, z, 0, 1, 0, WOOD, SOLID, 1), z * 0.7, x, 1, 0);
        pt(pts, x, 0.003, z, 0, -1, 0, VELVET, SOLID, 1);
      }
    }
    for (let x = x0; x <= x1 + 1e-6; x += sw) {
      for (let y = 0; y <= HL; y += sw) {
        wood(pt(pts, x, y, z1, 0, 0, 1, WOOD, SOLID, 1), y + 1, x, 1, 0);
        wood(pt(pts, x, y, z0, 0, 0, -1, WOOD, SOLID, 1), y + 1, x, 1, 0);
      }
    }
    for (let z = z0; z <= z1 + 1e-6; z += sw) {
      for (let y = 0; y <= HL; y += sw) {
        wood(pt(pts, x1, y, z, 1, 0, 0, WOOD, SOLID, 1), y + 1, z, 0, 1);
        wood(pt(pts, x0, y, z, -1, 0, 0, WOOD, SOLID, 1), y + 1, z, 0, 1);
      }
    }
    for (let x = -0.03; x <= 0.03; x += 0.008) for (let y = 0.008; y <= 0.042; y += 0.008) pt(pts, x, y, z1 + 0.004, 0, 0, 1, BRASS, METAL, 1);
    // 24 coloured pencils (parts 2…25), each along its own +y: body, a sharpened wooden cone, the coloured tip
    const N = 24, PL = 0.36;
    for (let i = 0; i < N; i++) {
      const col = hsl((i / (N - 1)) * 320, 0.85, 0.58);
      for (let y = 0; y <= PL + 1e-6; y += 0.011) {
        const cone = y > 0.29, lead = y > 0.338, r = cone ? 0.0115 * Math.max(0.12, (PL - y) / 0.07) : 0.0115;
        const cc = lead || !cone ? col : [232, 196, 150];
        for (let a = 0.4; a < TAU + 0.4; a += TAU / 4) dir(pt(pts, Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), cc, STROKE, 2 + i), 0, 1, 0);
      }
    }

    const PIV = [0, -0.1, -0.1], FAN = 1.05, R0 = 0.2;
    const lie = (i) => [x0 + 0.045 + i * 0.0235, -0.08, z0 + 0.04];
    const fanE = (s, i) => U.ease.outBack(clamp((s - 0.7 - (Math.abs(i - (N - 1) / 2) / ((N - 1) / 2)) * 0.45) / 0.7));
    return {
      pts,
      frame: { w: 1.1, h: 0.95, cy: 0 }, float: 0.5, settleS: 0.52, settleY: 0.24, show: 2.1,
      cues: [[RISE + 0.1, 'chime'], [RISE + 0.8, 'sparkle']],
      pose(t) {
        const s = t - RISE;
        const wob = (1 - U.ease.inOut(clamp((s + 0.3) / 1.1))) * 0.35 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 0.55);
        const W0 = M.ry(wob), caseM = M.chain(W0, M.T(0, CASE_Y, 0), M.rx(TILT));
        const lid = 1.95 * U.ease.outBack(clamp((s - 0.05) / 0.75));
        const out = [caseM, M.chain(caseM, M.T(0, 0, z0), M.rx(-lid), M.T(0, 0, -z0))];
        for (let i = 0; i < N; i++) {
          const e = s < 0 ? 0 : fanE(s, i), ec = clamp(e);
          const th = lerp(-FAN, FAN, i / (N - 1)) + 0.025 * Math.sin(t * 1.6 + i * 0.5) * ec;
          const a = M.apply(caseM, ...lie(i));
          const b = M.apply(W0, PIV[0] + Math.sin(th) * R0, PIV[1] + Math.cos(th) * R0, PIV[2]);
          out.push(M.chain(M.T(lerp(a[0], b[0], ec), lerp(a[1], b[1], ec) + 0.1 * Math.sin(Math.PI * ec), lerp(a[2], b[2], ec)), W0, M.rz(-th * e), M.rx((Math.PI / 2 + TILT) * (1 - e))));
        }
        return out;
      },
      extras(t, plot, P) { // each pencil tip sparkles as it lands in the fan
        const s = t - RISE;
        if (s < 0.7 || s > 2.4) return;
        for (let i = 0; i < N; i++) {
          const e = fanE(s, i);
          if (e < 0.85 || e > 1.12 || !P[2 + i]) continue;
          const p = M.apply(P[2 + i], 0, PL + 0.02, 0);
          plot(p[0], p[1], p[2], G('✦'), 255, 240, 200, 1);
        }
      },
    };
  }

  /* ================= the pen ================= */
  // A fountain pen: rose lacquer, gold trim and a gold nib. It comes up capped and turns to write;
  // the cap slides off and waits to one side; the pen writes three loops of handwriting in glowing
  // ink and then a star, all in one stroke. As it settles, the cap goes back on and it lies down.
  function pen() {
    const pts = [];
    const LAC = [192, 36, 76], RESIN = [86, 72, 96], GOLD = [246, 202, 104], SLIT = [30, 20, 24];
    // a surface of revolution round the pen's own +y axis: the nib's tip is at y = 0, the end of the barrel at y ≈ 0.84
    const rev = (part, ya, yb, rf, col, st = 0.0105) => {
      for (let y = ya; y <= yb + 1e-6; y += st) {
        const r = Math.max(0.002, rf(y)), dr = (rf(y + 0.002) - rf(y - 0.002)) / 0.004;
        const n = Math.max(6, Math.round((TAU * r) / st)), off = Math.abs(Math.round(y / st) % 2) * 0.5;
        for (let j = 0; j < n; j++) {
          const a = ((j + off) / n) * TAU;
          pt(pts, Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), -dr, Math.sin(a), col, METAL, part);
        }
      }
    };
    // the pen (part 0). Its nib: a pointed, curved gold plate with a slit and a breather hole, the dark feed under it
    const nr = (y) => 0.005 + (0.027 * y) / 0.125;
    for (let y = 0.003; y <= 0.125; y += 0.006) {
      const r = nr(y), ph = 0.3 + 0.85 * Math.pow(y / 0.125, 0.6), n = Math.max(2, Math.round((2 * ph * r) / 0.005));
      for (let j = 0; j <= n; j++) { const a = Math.PI / 2 - ph + (2 * ph * j) / n; pt(pts, Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), -0.2, Math.sin(a), GOLD, METAL, 0); }
      if (y > 0.035) for (let a = Math.PI / 2 + ph + 0.15; a < Math.PI / 2 + TAU - ph - 0.15; a += 0.007 / r) pt(pts, Math.cos(a) * r * 0.85, y, Math.sin(a) * r * 0.85, Math.cos(a), 0, Math.sin(a), RESIN, SOLID, 0);
    }
    for (let y = 0.006; y <= 0.072; y += 0.005) dir(pt(pts, 0, y, nr(y) + 0.002, 0, 0, 1, SLIT, STROKE, 0), 0, 1, 0);
    pt(pts, 0, 0.08, nr(0.08) + 0.002, 0, 0, 1, SLIT, MAT.DARK, 0).gl = G('●');
    rev(0, 0.118, 0.268, (y) => 0.029 + (0.008 * (y - 0.118)) / 0.15 - 0.003 * Math.sin((Math.PI * (y - 0.118)) / 0.15), RESIN); // the grip
    rev(0, 0.27, 0.284, () => 0.0385, GOLD, 0.007);                                                          // a gold ring
    rev(0, 0.288, 0.776, (y) => 0.04 - 0.005 * Math.pow(Math.max(0, y - 0.288) / 0.488, 2), LAC);            // the barrel
    rev(0, 0.779, 0.791, () => 0.0365, GOLD, 0.006);
    rev(0, 0.794, 0.836, (y) => 0.035 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.794) / 0.042, 2))), LAC, 0.008); // its rounded end
    // the cap (part 1), placed as it is when it's on: a gold band, a domed top with a gold jewel, and a clip
    const CR = 0.046;
    rev(1, -0.012, 0.23, (y) => CR - 0.005 * Math.pow(Math.max(0, 0.23 - y) / 0.242, 1.6), LAC);
    rev(1, 0.232, 0.272, () => CR + 0.001, GOLD, 0.0075);
    rev(1, 0.275, 0.283, () => CR, LAC, 0.0075);
    rev(1, 0.286, 0.292, () => CR, GOLD, 0.006);
    rev(1, -0.046, -0.014, (y) => (CR - 0.005) * Math.sqrt(Math.max(0, 1 - Math.pow((-0.012 - y) / 0.034, 2))), LAC, 0.008);
    rev(1, -0.054, -0.046, () => 0.011, GOLD, 0.005);
    for (let y = -0.026; y <= 0.196; y += 0.006) for (let x = -0.009; x <= 0.0091; x += 0.0045) pt(pts, x, y, CR + 0.012, 0, 0.15, 1, GOLD, METAL, 1);
    for (let z = CR - 0.004; z <= CR + 0.0121; z += 0.004) for (let x = -0.009; x <= 0.0091; x += 0.0045) pt(pts, x, -0.026, z, 0, -1, 0, GOLD, METAL, 1);
    for (let a = 0; a < TAU; a += 0.7) {
      for (let b = -1.2; b <= 1.21; b += 0.6) {
        const nx = Math.cos(a) * Math.cos(b), ny = Math.sin(b), nz = Math.sin(a) * Math.cos(b);
        pt(pts, nx * 0.012, 0.2 + ny * 0.012, CR + 0.01 + nz * 0.012, nx, ny, nz, GOLD, METAL, 1);
      }
    }

    // what it writes, in the plane z = 0 facing us: three loops of handwriting, then a star, in one stroke
    // (WS: how big the writing is next to the pen; everything below is in the writing's own units, about −0.47 … 0.47 across)
    const WS = 1.4, wr = (x, y) => [-0.08 + (x + 0.1) * WS, y * WS];
    const raw = [];
    for (let th = Math.PI; th <= 7 * Math.PI + 1e-6; th += 0.025) raw.push(wr(-0.57 + 0.022 * (th - Math.PI) - 0.05 * Math.sin(th), -0.02 + 0.115 * Math.cos(th)));
    const star = (k) => { const a = ((-126 - 36 * k) * Math.PI) / 180, r = k % 2 ? 0.088 : 0.21; return wr(0.175 + Math.cos(a) * r, 0.035 + Math.sin(a) * r); };
    const [SX, SY] = wr(0.175, 0.035), RO = 0.21 * WS;
    { // a curve from the last loop into the star's lower-left point
      const a = raw[raw.length - 1], b = star(0), p1 = [a[0] + 0.12, a[1] - 0.035], p2 = [b[0] - 0.1, b[1] - 0.04];
      for (let u = 0.04; u <= 1.0001; u += 0.04) {
        const v = 1 - u;
        raw.push([v * v * v * a[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * b[0], v * v * v * a[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * b[1]]);
      }
    }
    const s0 = raw.length - 1;
    for (let k = 1; k <= 10; k++) raw.push(star(k));
    // the same line as evenly spaced dots, each with the glyph for its direction and how far into the star it is
    const DS = 0.0055, IX = [], IY = [], IG = [], IS = [];
    for (let i = 1, acc = 0, next = 0; i < raw.length; i++) {
      const [ax, ay] = raw[i - 1], [bx, by] = raw[i], L = Math.hypot(bx - ax, by - ay);
      if (L < 1e-9) continue;
      const g = slantM(bx - ax, by - ay);
      for (; next <= acc + L; next += DS) {
        const u = (next - acc) / L;
        IX.push(ax + (bx - ax) * u); IY.push(ay + (by - ay) * u); IG.push(g); IS.push(i > s0 ? 1 : 0);
      }
      acc += L;
    }
    const NS = IX.length, iStar = IS.indexOf(1), IC = IX.map((_, i) => clamp((i - iStar + 10) / 20));
    // the inside of the star, which glows once it's drawn
    const inStar = (x, y) => {
      let inside = false;
      for (let k = 0, j = 9; k < 10; j = k++) {
        const [xi, yi] = star(k), [xj, yj] = star(j);
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    const FILL = [];
    for (let x = SX - RO; x <= SX + RO; x += 0.024) for (let y = SY - RO; y <= SY + RO; y += 0.024) if (inStar(x, y)) FILL.push([x, y, hash(x * 91 + y * 37)]);

    const W0 = 1.45, W1 = 4.65; // the writing starts and ends (seconds after it has risen)
    const inkAt = (s) => { const x = clamp((s - W0) / (W1 - W0)); return lerp(x, U.ease.inOut(x), 0.4); };
    const at = (p) => { const f = clamp(p) * (NS - 1), i = Math.min(NS - 2, Math.floor(f)), u = f - i; return [lerp(IX[i], IX[i + 1], u), lerp(IY[i], IY[i + 1], u), 0]; };
    // which way the pen points (from its nib to its end): lying flat, or held to write (leaning a little with the line)
    const DH = [1, 0, 0], DW = [0.55, 0.76, 0.34], FLAT = [-0.4, 0, 0];
    const lean = (p) => {
      const i = Math.round(clamp(p) * (NS - 1)), a = Math.max(0, i - 10), b = Math.min(NS - 1, i + 10), dx = IX[b] - IX[a], dy = IY[b] - IY[a], l = Math.hypot(dx, dy) || 1;
      return [DW[0] + (0.12 * dx) / l, DW[1] + (0.12 * dy) / l, DW[2]];
    };
    // where the nib is: over the start, at the end, and afterwards, when the pen lies under what it wrote like an underline
    const START = at(0), HOVER = [START[0] + 0.05, START[1] + 0.09, 0.12], END = at(1), REST = [-0.36, -0.34, 0.05], DR = [1, 0.04, 0];
    const CAP_AT = [0, -0.5, 0], CAP_DIR = [0, -1, 0]; // the cap waits in the open box, its top peeping out
    const PS = 0.78; // the pen's size
    const l3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const unit = (d) => { const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
    const place = (p, d) => { const R = orient(d[0], d[1], d[2]); for (let i = 0; i < 9; i++) R[i] *= PS; R[9] = p[0]; R[10] = p[1]; R[11] = p[2]; return R; };
    return {
      pts,
      frame: { w: 1.5, h: 0.85, cy: 0.2 }, float: 0.5, settleS: 0.5, settleY: 0.12, show: W1 + 0.9,
      cues: [[RISE + 0.78, 'click'], [RISE + 1.62, 'thump', 0.07], [RISE + W0, 'scribble', W1 - W0], [RISE + W1 + 0.02, 'chime']],
      pose(t, st = 0) {
        const s = t - RISE, bob = 0.012 * Math.sin(t * 1.7);
        const turn = U.ease.inOut(clamp((s - 0.2) / 0.6)), down = U.ease.inOut(clamp((s - 1.05) / (W0 - 1.05))), up = U.ease.inOut(clamp((s - W1) / 0.7));
        // the pen: lying flat → turned to write, over the start → down onto it → writing → lifted off (towards us) to lie under it
        let nib, d;
        if (s < 1.05) { nib = l3(FLAT, HOVER, turn); d = l3(DH, DW, turn); nib[1] += bob * (1 - turn); }
        else if (s < W0) { nib = l3(HOVER, START, down); d = DW; }
        else if (s < W1) { const p = inkAt(s); nib = at(p); d = lean(p); }
        else { nib = l3(END, REST, up); nib[1] += bob * up; nib[2] += 0.18 * Math.sin(Math.PI * up); d = l3(lean(1), DR, up); }
        const se = U.ease.inOut(clamp((st - 0.35) / 0.65)); // settling: it lies down flat again
        if (se > 0) { nib = l3(nib, FLAT, se); d = l3(d, DH, se); }
        const penM = place(nib, d), du = unit(d);
        // the cap: on → pulled off along the pen → floats down to wait to one side → (settling) back on
        let capM = penM;
        const pull = U.ease.in(clamp((s - 0.78) / 0.25)), fly = U.ease.inOut(clamp((s - 1.03) / 0.6));
        if (pull > 0) {
          if (fly <= 0) capM = place([nib[0] - 0.15 * pull * du[0], nib[1] - 0.15 * pull * du[1], nib[2] - 0.15 * pull * du[2]], d);
          else {
            const dw = unit(DW), o = l3([HOVER[0] - 0.15 * dw[0], HOVER[1] - 0.15 * dw[1], HOVER[2] - 0.15 * dw[2]], CAP_AT, fly), arc = Math.sin(Math.PI * fly);
            o[1] += 0.1 * arc + 0.01 * Math.sin(t * 1.3 + 1) * fly; o[2] += 0.08 * arc;
            capM = place(o, l3(DW, CAP_DIR, fly));
          }
          const back = U.ease.inOut(clamp(st / 0.45));
          if (back >= 1) capM = penM;
          else if (back > 0) {
            const o = l3([capM[9], capM[10], capM[11]], nib, back);
            o[1] += 0.08 * Math.sin(Math.PI * back);
            capM = place(o, l3([capM[1], capM[4], capM[7]], du, back));
          }
        }
        return [penM, capM];
      },
      extras(t, plot, P, st = 0) {
        const s = t - RISE, fade = 1 - smooth(0, 0.6, st);
        if (s < W0 || fade <= 0.01) return;
        const done = s >= W1, n = done ? NS : Math.max(1, Math.floor(inkAt(s) * (NS - 1)) + 1);
        const gleam = done ? (((s - W1) * 0.5) % 1.7) * NS : -1e9; // once it's written, a gleam runs along the line now and then
        for (let i = 0; i < n; i++) { // the ink: rose for the handwriting, gold for the star, white-hot where it's fresh
          const fresh = Math.exp(-((n - 1 - i) * DS) / 0.045), c = IC[i], g = (i - gleam) / 16, w = fresh * 0.7;
          const k = (0.95 + 0.3 * fresh + (done ? 0.7 * Math.exp(-g * g) : 0)) * fade;
          plot(IX[i], IY[i], 0, IG[i], 255, lerp(lerp(118, 214, c), 250, w), lerp(lerp(150, 120, c), 235, w), k);
        }
        if (!done) { // a spark at the nib, and a few falling off behind it
          const x = IX[n - 1], y = IY[n - 1];
          plot(x, y, 0.006, G(((t * 14) | 0) % 2 ? '✦' : '*'), 255, 250, 232, 1.25 * fade);
          for (let j = 0; j < 4; j++) {
            const a = (t * 2.5 + j * 0.25) % 1, ii = Math.max(0, n - 1 - Math.floor(a * 36));
            plot(IX[ii] + 0.012 * Math.sin(j * 7 + t * 5), IY[ii] - a * 0.07, 0.01, G('·'), 255, 228, 180, (1 - a) * 0.9 * fade);
          }
          return;
        }
        // the finished star glows inside, twinkles on its points, and a ring of sparkles bursts out of it
        const e = s - W1, on = U.ease.out(clamp(e / 0.5));
        for (const [x, y, h] of FILL) {
          const tw = 0.5 + 0.5 * Math.sin(t * 3 + h * 40);
          plot(x, y, -0.004, h < 0.2 ? G('*') : G('·'), 255, 224, 150, (0.35 + 0.35 * tw) * on * fade);
        }
        for (let k = 0; k < 10; k += 2) {
          const [x, y] = star(k), tw = Math.max(0, Math.sin(t * 2.2 + k * 1.3));
          plot(x, y, 0.008, G('✦'), 255, 248, 220, (0.4 + 0.9 * tw * tw) * on * fade);
        }
        if (e < 0.9) {
          for (let j = 0; j < 16; j++) {
            const an = (j / 16) * TAU + 0.2, r = 0.16 + 0.3 * U.ease.out(e / 0.9);
            plot(SX + Math.cos(an) * r, SY + Math.sin(an) * r, 0.02, G(j % 2 ? '✦' : '·'), 255, 230, 170, (1 - e / 0.9) * 1.2 * fade);
          }
        }
      },
    };
  }

  /* ================= the clapperboard ================= */
  // A film slate: a black board with chalk lines and gift.slate written on it in chalk, and the
  // striped clapper on top. It comes up, the clapper opens… and snaps shut: clack, and sparks fly.
  function clapper(o) {
    const pts = [];
    const BW = 0.94, BH = 0.6, BT = 0.036, SH = 0.088, GAP = 0.004;
    const x0 = -BW / 2, x1 = BW / 2, y0 = -BH / 2, y1 = BH / 2, zf = BT / 2, zc = zf + 0.002;
    const SLATE = [64, 66, 78], SIDE = [104, 106, 120], CHALK = [240, 242, 248], PRINT = [150, 154, 170];
    const WHITE = [246, 246, 240], BLACK = [56, 56, 66], SILVER = [205, 210, 222];
    // the board (part 0): its front, its back and its edges
    for (let x = x0; x <= x1 + 1e-6; x += 0.0125) {
      for (let y = y0; y <= y1 + 1e-6; y += 0.0125) {
        const g = 0.85 + 0.15 * Math.random();
        pt(pts, x, y, zf, 0, 0, 1, [SLATE[0] * g, SLATE[1] * g, SLATE[2] * g], SOLID, 0);
      }
    }
    for (let x = x0; x <= x1 + 1e-6; x += 0.016) for (let y = y0; y <= y1 + 1e-6; y += 0.016) pt(pts, x, y, -zf, 0, 0, -1, SLATE, SOLID, 0);
    for (let z = -zf; z <= zf + 1e-6; z += 0.012) for (let x = x0; x <= x1 + 1e-6; x += 0.0125) pt(pts, x, y0, z, 0, -1, 0, SIDE, SOLID, 0);
    for (const [x, nx] of [[x0, -1], [x1, 1]]) for (let z = -zf; z <= zf + 1e-6; z += 0.012) for (let y = y0; y <= y1 + 1e-6; y += 0.0125) pt(pts, x, y, z, nx, 0, 0, SIDE, SOLID, 0);
    // in chalk (these light up when it claps): a border, a line under the name, three boxes across the middle, two along the bottom
    const n0 = pts.length;
    const hl = (xa, xb, y) => { for (let x = xa; x <= xb + 1e-6; x += 0.007) dir(pt(pts, x, y, zc, 0, 0, 1, CHALK, STROKE, 0), 1, 0, 0); };
    const vl = (x, ya, yb) => { for (let y = ya; y <= yb + 1e-6; y += 0.007) dir(pt(pts, x, y, zc, 0, 0, 1, CHALK, STROKE, 0), 0, 1, 0); };
    const e = 0.03, yA = y1 - 0.22, yB = y0 + 0.15;
    hl(x0 + e, x1 - e, y1 - e); hl(x0 + e, x1 - e, y0 + e); vl(x0 + e, y0 + e, y1 - e); vl(x1 - e, y0 + e, y1 - e);
    hl(x0 + e, x1 - e, yA); hl(x0 + e, x1 - e, yB);
    vl(-0.15, yB, yA); vl(0.15, yB, yA); vl(0.02, y0 + e, yB);
    // the name across the top, roll / scene / take in the middle boxes, a scrawl in each bottom box
    letters(pts, String(o.slate || '').trim(), BW - 2 * e - 0.1, 0.13, 0, (y1 - e + yA) / 2, zc, 1, CHALK, 0, 0.0055);
    const mid = (yA + yB) / 2 - 0.014;
    [['A', (x0 + e - 0.15) / 2], ['1', 0], ['1', (0.15 + x1 - e) / 2]].forEach(([ch, cx]) => letters(pts, ch, 0.14, 0.095, cx, mid, zc, 1, CHALK, 0, 0.0055));
    const scrawl = (xa, xb, y, sd) => {
      for (let x = xa; x <= xb; x += 0.005) {
        const u = x - xa;
        const q = pt(pts, x, y + 0.013 * Math.sin(u * 70 + sd) + 0.007 * Math.sin(u * 29 + sd * 2), zc, 0, 0, 1, CHALK, STROKE, 0);
        dir(q, 1, 0.91 * Math.cos(u * 70 + sd) + 0.2 * Math.cos(u * 29 + sd * 2), 0);
      }
    };
    scrawl(x0 + e + 0.04, -0.05, yB - 0.075, 1);
    scrawl(0.07, x1 - e - 0.05, yB - 0.075, 4);
    for (let i = n0; i < pts.length; i++) pts[i].lit = 1;
    // little printed labels in the corner of each box
    const label = (x, y, n) => { for (let i = 0; i < n; i++) for (let xx = 0; xx <= 0.02; xx += 0.0065) dir(pt(pts, x + i * 0.028 + xx, y, zc, 0, 0, 1, PRINT, STROKE, 0), 1, 0, 0); };
    for (const x of [x0 + e + 0.025, -0.125, 0.175]) label(x, yA - 0.03, 3);
    for (const x of [x0 + e + 0.025, 0.045]) label(x, yB - 0.03, 4);
    // the clapper: two striped sticks; the bottom one is fixed to the board, the top one (part 1) is hinged at the left
    const stick = (part, ya, slope) => {
      const yb = ya + SH, col = (x, y) => (Math.floor((x + slope * (y - ya) + 2) / 0.075) % 2 ? WHITE : BLACK);
      for (const s of [1, -1]) for (let x = x0; x <= x1 + 1e-6; x += 0.011) for (let y = ya; y <= yb + 1e-6; y += 0.011) pt(pts, x, y, s * zf, 0, 0, s, col(x, y), SOLID, part);
      for (const [y, ny] of [[yb, 1], [ya, -1]]) for (let x = x0; x <= x1 + 1e-6; x += 0.011) for (let z = -zf; z <= zf + 1e-6; z += 0.012) pt(pts, x, y, z, 0, ny, 0, col(x, y), SOLID, part);
      for (const [x, nx] of [[x1, 1], [x0, -1]]) for (let y = ya; y <= yb + 1e-6; y += 0.011) for (let z = -zf; z <= zf + 1e-6; z += 0.012) pt(pts, x, y, z, nx, 0, 0, col(x, y), SOLID, part);
    };
    stick(0, y1, 0.9);
    stick(1, y1 + SH + GAP, -0.9);
    const HX = x0 + 0.03, HY = y1 + SH + GAP / 2; // the hinge
    for (let z = -zf - 0.008; z <= zf + 0.0081; z += 0.006) for (let a = 0; a < TAU; a += TAU / 8) pt(pts, HX + Math.cos(a) * 0.013, HY + Math.sin(a) * 0.013, z, Math.cos(a), Math.sin(a), 0, SILVER, METAL, 0);

    // the clapper opens slowly, waits, and snaps shut at CLAP (seconds after it has risen), bouncing a little
    const CLAP = 1.62, OPEN = 0.6;
    const openA = (s) => {
      if (s < 0.35) return 0;
      if (s < 1.25) return OPEN * U.ease.out((s - 0.35) / 0.9);
      if (s < 1.55) return OPEN + 0.012 * Math.sin((s - 1.25) * 48);
      if (s < CLAP) return OPEN * (1 - U.ease.in((s - 1.55) / (CLAP - 1.55)));
      const a = s - CLAP;
      return 0.07 * Math.exp(-9 * a) * Math.abs(Math.sin(20 * a));
    };
    return {
      pts,
      frame: { w: 1.12, h: 1.0, cy: 0.16 }, float: 0.5, settleS: 0.5, settleY: 0.17, show: CLAP + 1.0,
      cues: [[RISE + CLAP, 'clack'], [RISE + CLAP + 0.06, 'sparkle']],
      glow: (t) => { const a = t - RISE - CLAP; return a < 0 ? 0 : 0.25 + 0.75 * Math.exp(-2.5 * a); },
      pose(t) {
        const s = t - RISE, a = s - CLAP, kick = a > 0 ? Math.exp(-7 * a) : 0;
        const wob = (1 - U.ease.inOut(clamp((s + 0.3) / 1.1))) * 0.35 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 0.6);
        const base = M.chain(M.T(0, -0.03 * kick * Math.abs(Math.cos(a * 16)), 0), M.ry(wob), M.rx(-0.08 - 0.1 * kick * Math.sin(a * 18)));
        return [base, M.chain(base, M.T(HX, HY, 0), M.rz(openA(s)), M.T(-HX, -HY, 0))];
      },
      extras(t, plot) { // the clap: a flash along the sticks, impact lines at their tip, then sparks and little stars fly out
        const a = t - RISE - CLAP;
        if (a < 0 || a > 1.5) return;
        if (a < 0.16) for (let x = x0 + 0.06; x <= x1; x += 0.016) plot(x, HY + 0.02, zf + 0.03, G('='), 255, 250, 230, 1.6 * (1 - a / 0.16));
        if (a < 0.32) {
          for (let j = 0; j < 7; j++) {
            const an = -0.9 + j * 0.42, ca = Math.cos(an), sa = Math.sin(an), r0 = 0.07 + 0.35 * a, gl = slantM(ca, sa);
            for (let r = r0; r < r0 + 0.13; r += 0.012) plot(x1 + 0.02 + ca * r, HY + sa * r, zf + 0.04, gl, 255, 252, 240, 1.7 * (1 - a / 0.32));
          }
        }
        for (let j = 0; j < 44; j++) {
          const life = 0.7 + 0.7 * hash(j + 7);
          if (a > life) continue;
          const sx = lerp(x0 + 0.15, x1 + 0.02, Math.sqrt(hash(j))), an = lerp(-0.6, Math.PI + 0.6, hash(j + 50)), sp = 0.6 + 1.0 * hash(j + 99);
          const col = j % 4 === 0 ? [130, 240, 200] : j % 4 === 1 ? [255, 220, 140] : [255, 255, 255];
          plot(sx + Math.cos(an) * sp * a, HY + Math.sin(an) * sp * a - 0.9 * a * a, 0.05 + 0.4 * hash(j + 33) * a,
            j % 5 === 0 ? G('★') : a < 0.12 ? G('*') : j % 3 ? G('✦') : G('*'), col[0], col[1], col[2], (1 - a / life) * 1.7);
        }
      },
    };
  }

  // n points spread evenly over a unit sphere (a Fibonacci spiral)
  function sphere(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
      out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    return out;
  }

  /* ================= the bone (a dog's present) ================= */
  // A chunky cartoon bone with a red ribbon bow round its middle. It sways, gets tossed end over end,
  // lands back with a sparkle, and a glint runs along it now and then.
  function bone() {
    const pts = [];
    const IVORY = [244, 232, 206], SHADE = [214, 196, 160], RED = [226, 48, 66], RED2 = [150, 26, 44];
    const RS = 0.068, RK = 0.1, KX = 0.37, KY = 0.072; // shaft radius, knob radius, knob centres (±KX, ±KY)
    const knobs = [[KX, KY], [KX, -KY], [-KX, KY], [-KX, -KY]];
    const inKnob = (x, y, z, skip) => knobs.some(([kx, ky], j) => j !== skip && (x - kx) ** 2 + (y - ky) ** 2 + z * z < RK * RK * 0.99);
    const inShaft = (x, y, z) => Math.abs(x) < KX && y * y + z * z < RS * RS * 0.99;
    const tone = () => mix(IVORY, SHADE, 0.4 * Math.random());
    const S = sphere(Math.round((4 * Math.PI * RK * RK) / (0.011 * 0.011)));
    knobs.forEach(([kx, ky], j) => {
      for (const [nx, ny, nz] of S) {
        const x = kx + nx * RK, y = ky + ny * RK, z = nz * RK;
        if (!inKnob(x, y, z, j) && !inShaft(x, y, z)) pt(pts, x, y, z, nx, ny, nz, tone(), SOLID, 0);
      }
    });
    const ring = Math.round((TAU * RS) / 0.011);
    for (let x = -KX; x <= KX + 1e-6; x += 0.011) {
      const band = Math.abs(x) < 0.032, r = band ? RS + 0.007 : RS;
      for (let j = 0; j < ring; j++) {
        const a = (j / ring) * TAU, y = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!band && inKnob(x, y, z, -1)) continue;
        pt(pts, x, y, z, 0, Math.cos(a), Math.sin(a), band ? RED : tone(), SOLID, 0);
      }
    }
    // the bow on top: a knot, two flat loops and two tails, in ribbon (THIN: both sides show)
    const TOP = RS + 0.012;
    for (const [nx, ny, nz] of sphere(70)) pt(pts, nx * 0.024, TOP + 0.016 + ny * 0.024, nz * 0.024, nx, ny, nz, RED, SOLID, 0);
    for (const sd of [1, -1]) {
      for (let th = 0; th < TAU; th += 0.07) { // a loop from the knot, leaning out and up (an ellipse through the knot)
        const ex = 0.075 + 0.075 * Math.cos(th), ey = 0.042 * Math.sin(th), cl = Math.cos(0.35), sl = Math.sin(0.35);
        let mx = Math.cos(th) / 0.075, my = Math.sin(th) / 0.042;
        const ml = Math.hypot(mx, my); mx /= ml; my /= ml;
        const x = sd * (ex * cl - ey * sl), y = TOP + 0.02 + ex * sl + ey * cl;
        for (let w = -0.022; w <= 0.022 + 1e-6; w += 0.011) pt(pts, x, y, w, sd * (mx * cl - my * sl), mx * sl + my * cl, 0.3, RED, THIN, 0).ci = RED2;
      }
      for (let d = 0; d <= 1; d += 0.06) { // a tail hanging down the front, cut in a V at its end
        const x = sd * (0.02 + 0.07 * d), y = TOP - 0.11 * d, z = RS * Math.sqrt(Math.max(0, 1 - (y / (RS + 0.02)) ** 2)) + 0.012;
        for (let w = -0.014; w <= 0.014 + 1e-6; w += 0.007) {
          if (d > 0.9 && Math.abs(w) < 0.007) continue;
          pt(pts, x + w * 0.5, y + w * sd * 0.4, z, 0, 0.2, 1, RED, THIN, 0).ci = RED2;
        }
      }
    }
    const T0 = 1.0, T1 = 1.75, HOP = 0.17; // the toss
    const P0 = (s, st) => {
      const e = U.ease.inOut(clamp(st)), u = clamp((s - T0) / (T1 - T0)), a = s - T1;
      const hop = s > T0 && s < T1 ? HOP * 4 * u * (1 - u) : 0;
      const land = a > 0 ? -0.04 * Math.exp(-6 * a) * Math.abs(Math.sin(a * 20)) : 0;
      const live = 1 - e;
      return M.chain(M.T(0, hop + land + 0.02 * Math.sin(s * 1.8) * live, 0), M.ry(0.45 * Math.sin(s * 1.4) * live),
        M.rx(lerp(-0.22, -1.0, e)), M.rz(-TAU * U.ease.inOut(u) + 0.1 * Math.sin(s * 2.3) * live));
    };
    return {
      pts,
      frame: { w: 1.05, h: 1.1, cy: 0.12 }, float: 0.45, settleS: 0.55, settleY: 0.1, show: T1 + 1.4,
      cues: [[RISE + T0, 'whoosh', 0.5], [RISE + T1, 'pop'], [RISE + T1 + 0.05, 'sparkle']],
      pose: (t, st = 0) => [P0(t - RISE, st)],
      extras(t, plot, P, st = 0) {
        const s = t - RISE, a = s - T1, live = 1 - smooth(0, 0.5, st);
        if (live <= 0.01 || !P[0]) return;
        const c = M.apply(P[0], 0, 0, 0);
        if (a > 0 && a < 0.9) { // landing: a ring of sparkles bursts out round it
          for (let j = 0; j < 16; j++) {
            const an = (j / 16) * TAU + 0.2, r = 0.2 + 0.55 * U.ease.out(a / 0.9);
            plot(c[0] + Math.cos(an) * r, c[1] + Math.sin(an) * r * 0.75, c[2] + 0.08, G(j % 3 ? '✦' : '*'), 255, 236, 170, 1.6 * (1 - a / 0.9) * live);
          }
        }
        if (a > 0.5) { // a glint runs along its front every 1.8 s
          const ph = ((a - 0.5) % 1.8) / 0.7;
          if (ph < 1) {
            const x = lerp(-0.44, 0.44, ph), zf = Math.abs(x) < KX - 0.06 ? RS : RK, p = M.apply(P[0], x, 0.01, zf + 0.01);
            plot(p[0], p[1], p[2], G('✦'), 255, 255, 240, 1.8 * Math.sin(Math.PI * ph) * live);
          }
        }
      },
    };
  }

  /* ================= the tennis ball (a dog's present) ================= */
  // A fuzzy yellow-green ball with its white seam. It hangs for a moment, drops onto the open box
  // and bounces, lower each time (a puff of sparkles at every hit), then rolls to a stop.
  function ball() {
    const pts = [], R = 0.2, FLOAT = 0.5, YC = -(FLOAT - R); // YC: its centre when it touches the box
    const FELT = [216, 238, 76], FELT2 = [176, 206, 46], SEAM = [252, 252, 242];
    const seam = [], A = 0.68, B = 0.32, C2 = 2 * Math.sqrt(A * B); // the tennis-ball curve: it lies on the unit sphere
    for (let i = 0; i < 360; i++) {
      const t = (i / 360) * TAU;
      seam.push([A * Math.cos(t) + B * Math.cos(3 * t), A * Math.sin(t) - B * Math.sin(3 * t), C2 * Math.sin(2 * t)]);
    }
    const W = Math.cos(0.1); // the seam's width (an angle)
    for (const [nx, ny, nz] of sphere(Math.round((4 * Math.PI * R * R) / (0.0105 * 0.0105)))) {
      let best = -1;
      for (const [sx, sy, sz] of seam) { const d = nx * sx + ny * sy + nz * sz; if (d > best) best = d; }
      const onSeam = best > W;
      pt(pts, nx * R, ny * R, nz * R, nx, ny, nz, onSeam ? SEAM : mix(FELT, FELT2, Math.random() * 0.6), onSeam ? SOLID : SCALE, 0);
    }
    // the bounces: drop at D0 under gravity G, then hops of HOPS high
    const G2 = 5.5, D0 = 0.35, HOPS = [0.34, 0.16, 0.07, 0.025];
    const hits = [D0 + Math.sqrt((2 * -YC) / G2)], vel = [Math.sqrt(2 * G2 * -YC)];
    HOPS.forEach((h) => { const v = Math.sqrt(2 * G2 * h); hits.push(hits[hits.length - 1] + (2 * v) / G2); vel.push(v); });
    const END = hits[hits.length - 1];
    const height = (s) => {
      if (s < D0) return 0.015 * Math.sin(s * 9);
      if (s < hits[0]) return -0.5 * G2 * (s - D0) ** 2;
      for (let k = 0; k < HOPS.length; k++) {
        if (s < hits[k + 1]) { const tau = s - hits[k], v = vel[k + 1]; return YC + v * tau - 0.5 * G2 * tau * tau; }
      }
      return YC;
    };
    const LEVEL = vel.map((v) => v / vel[0]);
    return {
      pts,
      frame: { w: 0.85, h: 0.95, cy: -0.15 }, float: FLOAT, settleS: 0.5, settleY: R * 0.5, show: END + 1.0,
      cues: [...hits.map((h, k) => [RISE + h, 'bounce', LEVEL[k]]), [RISE + hits[0] + 0.04, 'sparkle']],
      pose(t, st = 0) {
        const s = t - RISE, e = U.ease.inOut(clamp(st));
        let sq = 0; // squashed flat for a moment at each hit
        for (let k = 0; k < hits.length; k++) sq += LEVEL[k] * Math.exp(-(((s - hits[k]) / 0.04) ** 2));
        sq = Math.min(1, sq) * (1 - e);
        const roll = s < D0 ? 0 : -2.6 * Math.min(s - D0, END + 0.8 - D0) + 1.3 * Math.max(0, Math.min(s, END + 0.8) - END) ** 2;
        return [M.chain(M.T(0, height(s) * (1 - e) - R * 0.24 * sq, 0), M.S(1 + 0.12 * sq, 1 - 0.24 * sq, 1 + 0.12 * sq), M.ry(0.5 * s), M.rz(roll))];
      },
      extras(t, plot, P, st = 0) { // a puff of dust and sparkles flies out sideways at every hit
        const s = t - RISE, live = 1 - smooth(0, 0.4, st);
        if (live <= 0.01) return;
        for (let k = 0; k < hits.length; k++) {
          const a = s - hits[k];
          if (a < 0 || a > 0.55) continue;
          const n = Math.round(6 + 10 * LEVEL[k]);
          for (let j = 0; j < n; j++) {
            const sd = j % 2 ? 1 : -1, an = 0.25 + 0.9 * hash(j + k * 31), sp = (0.5 + 0.7 * hash(j + 7 + k * 13)) * (0.5 + 0.5 * LEVEL[k]);
            const x = sd * (0.12 + Math.cos(an) * sp * a), y = YC - R + Math.sin(an) * sp * a - 1.6 * a * a, z = 0.1 * (hash(j + 3) - 0.5);
            const g = j % 4 === 0 ? G('✦') : j % 4 === 1 ? G('*') : G('·');
            plot(x, y, z + 0.05, g, 255, 240, 190, 1.5 * (1 - a / 0.55) * live * (0.4 + 0.6 * LEVEL[k]));
          }
        }
      },
    };
  }

  /* ================= the jack-in-the-box sign (gift.tease) ================= */
  // A plum sign with a gold rim on a spring: the first word on the front, the second on the back.
  function jack(o) {
    const pts = [];
    const [front = '', back = ''] = o.tease || [];
    const L0 = 0.5, PW = 0.78, PH = 0.5, PT = 0.05, RR = 0.1;
    const PLUM = [84, 42, 136], GOLD = [246, 204, 110], SILVER = [205, 212, 228];
    // the spring (part 0)
    for (let a = 0; a < 7 * TAU; a += 0.09) {
      const q = pt(pts, Math.cos(a) * 0.075, (a / (7 * TAU)) * L0, Math.sin(a) * 0.075, Math.cos(a), 0, Math.sin(a), SILVER, STROKE, 0);
      dir(q, -Math.sin(a) * 0.075, L0 / (7 * TAU), Math.cos(a) * 0.075);
    }
    // the sign (part 1): two faces, a gold rim, the words
    const inside = (x, y) => { const dx = Math.max(0, Math.abs(x) - (PW / 2 - RR)), dy = Math.max(0, Math.abs(y) - (PH / 2 - RR)); return dx * dx + dy * dy <= RR * RR; };
    for (const s of [1, -1]) { // front, then back
      for (let x = -PW / 2; x <= PW / 2 + 1e-6; x += 0.013) {
        for (let y = -PH / 2; y <= PH / 2 + 1e-6; y += 0.013) if (inside(x, y)) pt(pts, x, y, (s * PT) / 2, 0, 0, s, PLUM, SOLID, 1);
      }
    }
    const rim = [];
    for (let x = -PW / 2 + RR; x <= PW / 2 - RR; x += 0.01) rim.push([x, PH / 2, 0, 1], [x, -PH / 2, 0, -1]);
    for (let y = -PH / 2 + RR; y <= PH / 2 - RR; y += 0.01) rim.push([PW / 2, y, 1, 0], [-PW / 2, y, -1, 0]);
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let a = 0; a <= Math.PI / 2 + 1e-6; a += 0.12) { const nx = Math.cos(a) * sx, ny = Math.sin(a) * sy; rim.push([sx * (PW / 2 - RR) + nx * RR, sy * (PH / 2 - RR) + ny * RR, nx, ny]); }
    }
    for (const [x, y, nx, ny] of rim) for (let z = -PT / 2; z <= PT / 2 + 1e-6; z += 0.0125) pt(pts, x, y, z, nx, ny, 0, GOLD, METAL, 1);
    letters(pts, front, 0.62, 0.34, 0, 0, PT / 2 + 0.004, 1, [255, 226, 246], 1, 0.007);
    letters(pts, back, 0.62, 0.34, 0, 0, -PT / 2 - 0.004, -1, [255, 228, 80], 1, 0.007, true);

    const two = !!back, tRet = TEASE.ret[two ? 1 : 0];
    return {
      pts, end: tRet + TEASE.out,
      // moments the story waits for (a tap skips to the next one), and its sounds
      beats: two ? [TEASE.spin, tRet] : [tRet],
      cues: two ? [[0, 'boing'], [TEASE.spin, 'whoosh', 0.6], [TEASE.laugh, 'giggle'], [tRet, 'whoosh', 0.45]] : [[0, 'boing'], [tRet, 'whoosh', 0.45]],
      pose(t) {
        let ext = Math.max(0.05, t <= 0 ? 0.05 : 1 - Math.exp(-6.5 * t) * Math.cos(12 * t));
        let sc = clamp(0.25 + (t / 0.25) * 0.75, 0.25, 1);
        const ret = clamp((t - tRet) / 0.45);
        if (ret > 0) { const e = U.ease.in(ret); ext = lerp(ext, 0.05, e); sc *= 1 - 0.85 * e; }
        let wz = 0.22 * Math.exp(-2.6 * t) * Math.sin(11 * t), hop = 0;
        const wx = 0.1 * Math.exp(-2.6 * t) * Math.sin(8 * t + 1);
        const lg = two ? (t - TEASE.laugh) / 0.9 : -1;
        if (lg > 0 && lg < 1) { wz += 0.075 * Math.sin((t - TEASE.laugh) * 46) * (1 - lg); hop = 0.025 * Math.abs(Math.sin((t - TEASE.laugh) * 23)) * (1 - lg); }
        const spin = two ? Math.PI * U.ease.inOut(clamp((t - TEASE.spin) / 0.6)) : 0;
        const top = 0.02 + L0 * ext;
        return [
          M.chain(M.T(0, 0.02, 0), M.rz(wz * 0.35), M.S(1, ext, 1)),
          M.chain(M.T(0, top + (PH / 2) * sc + hop, 0), M.rz(wz), M.rx(wx), M.ry(spin), M.S(sc)),
        ];
      },
    };
  }

  const BUILD = { fish, book, artset, pen, clapper, bone, ball, jack };
  const cache = {};
  function get(kind, opts = {}) {
    if (!BUILD[kind]) return null;
    const key = `${kind}|${JSON.stringify(opts)}`;
    if (!cache[key]) cache[key] = Object.assign(BUILD[kind](opts), { kind });
    return cache[key];
  }

  return { get, has: (k) => k !== 'jack' && !!BUILD[k], M, MAT, RISE, TEASE, G };
})();
