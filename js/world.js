/* =========================================================
   world.js — the 3D Christmas scene, drawn with glyphs

   Coordinates: y is up, the tree stands on the origin.
   Every system exposes plain numbers (0 … 1) that the Director
   animates with Tween, for example:
     floor.reveal   tree.progress   star.on   lights.progress
     snow.amount    gifts (drop one by one)   heart / mosaic
   ========================================================= */
const World = (() => {
  const { TAU, clamp, lerp, rand } = U;
  const IDX = Glyphs.IDX;
  const G = (ch) => (IDX[ch] !== undefined ? IDX[ch] : IDX['*']);
  const DENSE = [...'.:-=+*x%#&@'].map(G);
  const CODE = [...'{}[]()<>/\\|;=+-*#01'].map(G);
  const PHOTO = [...' .,:;-~=+*xo%#&8@$'].map(G);
  const HEARTG = [...'*+o%&@'].map(G);
  const GREENS = [[18, 78, 44], [28, 110, 60], [42, 140, 74], [70, 172, 98], [125, 212, 142]];
  const LIGHTS = [[255, 70, 90], [255, 196, 70], [80, 150, 255], [255, 110, 200], [70, 225, 225], [150, 255, 110], [190, 130, 255]];
  const WIRE = [150, 120, 70];
  const TREE_H = 3.6;
  const HOME = { dist: 9.2, ty: 1.75, pitch: 0.15, cyF: 0.565 };
  const GIFT_VIEW = { dist: 6.6, ty: 0.75, pitch: 0.3, cyF: 0.44 };

  const cam = Object.assign({ yaw: 0.5, auto: true, autoSpeed: 0.12, focusYaw: null, handYaw: 0, f: 800, cx: 0, cy: 0, cY: 1, sY: 0, cP: 1, sP: 0 }, HOME);
  const settings = { autoRotate: true };
  const hand = { vis: false, x: 0.5, y: 0.5 };
  let W = 1, H = 1, time = 0, RD = null;
  let PX = 0, PY = 0, PZ = 0, PS = 0; // last projection result
  const LV = (() => { const l = Math.hypot(-0.45, 0.55, 0.7); return [-0.45 / l, 0.55 / l, 0.7 / l]; })();

  /* ---------- camera ---------- */
  function project(x, y, z) {
    y -= cam.ty;
    const x1 = x * cam.cY - z * cam.sY;
    const z1 = x * cam.sY + z * cam.cY;
    const y2 = y * cam.cP - z1 * cam.sP;
    const z2 = y * cam.sP + z1 * cam.cP;
    const d = cam.dist - z2;
    if (d < 0.25) return false;
    const s = cam.f / d;
    PX = cam.cx + x1 * s;
    PY = cam.cy - y2 * s;
    PZ = d;
    PS = s;
    return true;
  }
  function shade(nx, ny, nz) {
    const x1 = nx * cam.cY - nz * cam.sY, z1 = nx * cam.sY + nz * cam.cY;
    const y2 = ny * cam.cP - z1 * cam.sP, z2 = ny * cam.sP + z1 * cam.cP;
    const d = x1 * LV[0] + y2 * LV[1] + z2 * LV[2];
    return 0.3 + 0.62 * (d > 0 ? d : 0) + 0.18 * (z2 > 0 ? z2 : 0);
  }
  const fog = (depth) => clamp(1.3 - (depth - cam.dist + 1.8) * 0.16, 0.3, 1.15);

  /* ---------- tree shape ---------- */
  const TIERS = [];
  {
    const n = 7, base = 0.42;
    for (let t = 0; t < n; t++) {
      const f = t / n;
      const y0 = base + (TREE_H - base - 0.62) * Math.pow(f, 0.9);
      const y1 = t === n - 1 ? TREE_H : y0 + 0.8 - 0.26 * f;
      TIERS.push({ y0, y1, r: 1.72 * (1 - f) + 0.22 });
    }
  }
  function radiusAt(y) {
    let r = 0;
    for (const T of TIERS) if (y >= T.y0 && y <= T.y1) r = Math.max(r, (T.r * (T.y1 - y)) / (T.y1 - T.y0));
    return r;
  }

  // light strands spiral around the tree
  const STRANDS = 3, TURNS = 4.2, SY0 = 0.5, SY1 = TREE_H - 0.3;

  const tree = { pts: [], progress: 0, alpha: 1, glow: 0 };
  function buildTree() {
    const P = tree.pts;
    TIERS.forEach((T, t) => {
      const h = T.y1 - T.y0;
      const n = Math.round(1500 * (T.r / 1.7) * (h / 0.98)) + 60;
      const nl = Math.hypot(h, T.r);
      for (let i = 0; i < n; i++) {
        const v = Math.sqrt(Math.random()); // 0 = tip, 1 = rim
        const a = Math.random() * TAU;
        const rim = v > 0.82;
        const wave = Math.sin(a * 11 + t * 2.1);
        let rr = T.r * v * (rim ? 1 + 0.07 * wave : 1) * (0.9 + 0.1 * Math.random());
        let y = T.y1 - v * h;
        if (rim) y -= (v - 0.82) * 0.5 * (0.6 + 0.4 * wave); // branches droop at the rim
        const col = GREENS[clamp((Math.random() * 2.2 + v * 2.4) | 0, 0, 4)];
        const q = {
          x: Math.cos(a) * rr, y, z: Math.sin(a) * rr,
          nx: (Math.cos(a) * h) / nl, ny: T.r / nl, nz: (Math.sin(a) * h) / nl,
          r: col[0], g: col[1], b: col[2],
          ao: 0.16 + 0.84 * v * v, // shadowed under the tier above, bright at the rim
          k: (y / TREE_H) * 0.93 + (a / TAU) * 0.05 + Math.random() * 0.015,
          fl: Math.random(),
          cg: Math.random() < 0.15 ? U.pick(CODE) : 0,
          tip: rim ? (v - 0.82) / 0.18 : 0,
          band: 0, bt: 0, tr: 0, tg: 0, tb: 0, ph: rand(0, TAU),
        };
        // which light strand colours this needle?
        const st = (y - SY0) / (SY1 - SY0);
        if (st >= 0 && st <= 1) {
          for (let s = 0; s < STRANDS; s++) {
            const sa = (s * TAU) / STRANDS + st * TAU * TURNS;
            const d = Math.abs(U.wrapAngle(a - sa)) * Math.max(radiusAt(y), 0.2);
            if (d < 0.24 && 1 - d / 0.24 > q.band) {
              q.band = 1 - d / 0.24;
              q.bt = st;
              const lc = LIGHTS[(Math.floor(st * 16) + s * 2) % LIGHTS.length];
              q.tr = lc[0]; q.tg = lc[1]; q.tb = lc[2];
            }
          }
        }
        P.push(q);
      }
    });
    // trunk
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * TAU, y = Math.random() * 0.55;
      P.push({ x: Math.cos(a) * 0.17, y, z: Math.sin(a) * 0.17, nx: Math.cos(a), ny: 0, nz: Math.sin(a), r: 120, g: 78, b: 44, ao: 0.7, k: (y / TREE_H) * 0.4, fl: Math.random(), cg: Math.random() < 0.5 ? G('|') : G('#'), tip: 0, band: 0, bt: 0, tr: 0, tg: 0, tb: 0, ph: 0 });
    }
  }

  function drawTree(rd) {
    const p = tree.progress;
    if (p <= 0 || tree.alpha <= 0.01) return;
    const lp = lights.progress * lights.alpha, sa = snow.accum, glow = tree.glow;
    const lim = p * 1.02;
    for (const q of tree.pts) {
      if (q.k > lim) continue;
      if (!project(q.x, q.y, q.z)) continue;
      let lum = shade(q.nx, q.ny, q.nz) * fog(PZ) * q.ao * 1.35;
      let r = q.r, g = q.g, b = q.b, zb = 0;
      if (lp > 0 && q.band > 0 && q.bt <= lights.progress) {
        const w = q.band * (0.65 + 0.35 * Math.sin(time * 2.2 + q.ph)) * lp;
        r = lerp(r, q.tr, w); g = lerp(g, q.tg, w); b = lerp(b, q.tb, w);
        lum = lerp(lum, 1.05 * fog(PZ), w * 0.85); // the lights glow even in the shadows
        zb = 0.12 * w; // let the light bands win their cells so they read as stripes
      }
      if (sa > 0 && q.tip > 0) {
        const w = sa * q.tip * 0.75;
        r = lerp(r, 230, w); g = lerp(g, 240, w); b = lerp(b, 255, w);
      }
      if (p < 1) {
        const fresh = clamp(1 - (lim - q.k) / 0.05);
        if (fresh > 0) {
          r = lerp(r, 255, fresh); g = lerp(g, 246, fresh); b = lerp(b, 215, fresh);
          lum = lerp(lum, 1.1, fresh);
        }
      }
      const k = lum * tree.alpha * (1 + glow * 0.6);
      const gl = q.cg || DENSE[clamp(((lum * 0.8 + q.fl * 0.3) * DENSE.length) | 0, 0, DENSE.length - 1)];
      rd.plot(PX, PY, PZ - zb, gl, r * k, g * k, b * k);
    }
  }

  // the glowing ring that spirals up while the tree grows
  function drawBuildRing(rd) {
    const p = tree.progress;
    if (p <= 0.002 || p >= 0.998 || tree.alpha < 0.05) return;
    const y = p * TREE_H;
    const R = Math.max(radiusAt(y), 0.25) + 0.32;
    const fade = Math.min(1, p * 12) * Math.min(1, (1 - p) * 12);
    const n = 170;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + time * 2.4;
      const k = (0.2 + 0.8 * Math.pow(i / n, 2)) * fade;
      if (!project(Math.cos(a) * R, y + Math.sin(a * 2 + time * 3) * 0.035, Math.sin(a) * R)) continue;
      rd.plot(PX, PY, PZ - 0.05, G(k > 0.7 ? '=' : k > 0.4 ? '-' : '.'), 190 * k + 65 * k * k, 170 * k + 75 * k * k, 255 * k);
    }
  }

  /* ---------- floor (ornate rug of glyph rings) ---------- */
  const floor = { pts: [], reveal: 0, alpha: 1 };
  function fp(x, z, g, b, R) {
    const w = Math.random();
    return { x, z, g, b, R, c: [lerp(205, 165, w), lerp(176, 136, w), lerp(118, 84, w)], sn: Math.random() < 0.55 };
  }
  function buildFloor() {
    const P = floor.pts;
    const rings = [[1.05, 'o', 0.9], [1.4, '=', 0.7], [1.75, '-', 0.55], [2.2, '~', 0.7], [2.65, 'o', 0.6], [3.1, '=', 0.55], [3.55, '-', 0.42], [3.9, '.', 0.35]];
    for (const [R, ch, b] of rings) {
      const n = Math.round(R * 110);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; P.push(fp(Math.cos(a) * R, Math.sin(a) * R, G(ch), b, R)); }
    }
    const sq = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (const [R, m] of [[1.97, 18], [2.88, 24]]) {
      for (let k = 0; k < m; k++) {
        const a0 = (k / m) * TAU;
        for (let j = 0; j < 16; j++) {
          const t = (j / 16) * 4, s = Math.floor(t), f = t - s;
          const p0 = sq[s], p1 = sq[(s + 1) % 4];
          const u = lerp(p0[0], p1[0], f) * 0.14, v = lerp(p0[1], p1[1], f) * 0.17;
          const rr = R + v, aa = a0 + u / R;
          P.push(fp(Math.cos(aa) * rr, Math.sin(aa) * rr, G('*'), 0.6, rr));
        }
      }
    }
    for (let i = 0; i < 380; i++) {
      const R = Math.sqrt(Math.random()) * 3.9, a = Math.random() * TAU;
      P.push(fp(Math.cos(a) * R, Math.sin(a) * R, G(Math.random() < 0.5 ? '.' : ','), 0.22, R));
    }
  }
  function drawFloor(rd) {
    if (floor.reveal <= 0 || floor.alpha <= 0.01) return;
    const lim = floor.reveal * 4.2, sa = snow.accum;
    for (const p of floor.pts) {
      if (p.R > lim) continue;
      if (!project(p.x, 0, p.z)) continue;
      const edge = clamp((lim - p.R) / 0.5);
      let k = p.b * fog(PZ) * floor.alpha * edge * (0.85 + 0.15 * Math.sin(time * 1.5 + p.R * 3));
      let r = p.c[0], g = p.c[1], b = p.c[2], gl = p.g;
      if (sa > 0 && p.sn) {
        const w = sa * 0.85;
        r = lerp(r, 235, w); g = lerp(g, 242, w); b = lerp(b, 255, w);
        k = lerp(k, Math.max(k, 0.5 * floor.alpha * edge), w);
        if (w > 0.5 && p.b < 0.3) gl = G('*');
      }
      rd.plot(PX, PY, PZ + 0.3, gl, r * k, g * k, b * k);
    }
  }

  /* ---------- intro "seed" at the centre of the rug ---------- */
  const seed = { alpha: 0 };
  function drawSeed(rd) {
    if (seed.alpha <= 0.01) return;
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU + time * 1.5;
      if (!project(Math.cos(a) * 0.45, 0.02, Math.sin(a) * 0.45)) continue;
      const k = seed.alpha * (0.45 + 0.55 * Math.sin(a * 3 - time * 4));
      rd.plot(PX, PY, PZ, G('o'), 205 * k, 190 * k, 255 * k);
    }
    for (let j = 0; j < 16; j++) {
      const y = ((time * 0.7 + j / 16) % 1) * 1.6;
      if (!project(0, y, 0)) continue;
      const k = seed.alpha * (1 - y / 1.6);
      rd.plot(PX, PY, PZ, G(j % 3 ? '.' : '*'), 255 * k, 236 * k, 180 * k);
    }
  }

  /* ---------- star on top ---------- */
  const star = { on: 0, alpha: 1 };
  const RAYG = [G('-'), G('\\'), G('|'), G('/')];
  const rayGlyph = (a) => RAYG[Math.round((((a % Math.PI) + Math.PI) % Math.PI) / (Math.PI / 4)) % 4];
  function drawStar(rd) {
    const on = star.on * star.alpha;
    if (on <= 0.01 || tree.progress < 0.97 || tree.alpha < 0.05) return;
    if (!project(0, TREE_H + 0.12, 0)) return;
    const cx = PX, cy = PY, z = PZ - 0.5, s = PS;
    const pulse = 0.85 + 0.15 * Math.sin(time * 3.1);
    const step = Math.max(3, rd.cw * 0.9);
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4 + Math.sin(time * 0.4) * 0.08;
      const len = (k % 2 ? 0.3 : k === 6 ? 0.42 : 0.62) * s * star.on * pulse; // k=6 points up: keep it short
      const dx = Math.cos(ang), dy = Math.sin(ang), gch = rayGlyph(ang);
      for (let d = step; d < len; d += step) {
        const kk = (1 - d / len) * on;
        rd.plot(cx + dx * d, cy + dy * d, z, gch, 255 * kk, 226 * kk, 140 * kk);
      }
    }
    const hr = 0.2 * s * star.on;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + time * 0.8, kk = 0.55 * on;
      rd.plot(cx + Math.cos(a) * hr, cy + Math.sin(a) * hr * 0.9, z, G('·'), 255 * kk, 230 * kk, 170 * kk);
    }
    const sp = G('*');
    rd.plot(cx - rd.cw, cy, z - 0.1, sp, 255 * on, 230 * on, 150 * on);
    rd.plot(cx + rd.cw, cy, z - 0.1, sp, 255 * on, 230 * on, 150 * on);
    rd.plot(cx, cy - rd.ch, z - 0.1, sp, 255 * on, 230 * on, 150 * on);
    rd.plot(cx, cy + rd.ch, z - 0.1, sp, 255 * on, 230 * on, 150 * on);
    rd.plot(cx, cy, z - 0.2, G('★'), 255 * on, 240 * on, 170 * on);
  }

  /* ---------- lights ---------- */
  const lights = { bulbs: [], progress: 0, alpha: 1 };
  function buildLights() {
    const per = 70, sub = 4;
    for (let s = 0; s < STRANDS; s++) {
      for (let j = 0; j <= per * sub; j++) {
        const t = j / (per * sub);
        const y = SY0 + t * (SY1 - SY0);
        const a = (s * TAU) / STRANDS + t * TAU * TURNS;
        const r = radiusAt(y) + 0.06;
        lights.bulbs.push({ t, x: Math.cos(a) * r, y, z: Math.sin(a) * r, wire: j % sub !== 0, c: LIGHTS[(Math.floor(t * 16) + s * 2) % LIGHTS.length], ph: rand(0, TAU) });
      }
    }
  }
  function drawLights(rd) {
    const pr = lights.progress;
    if (pr <= 0 || lights.alpha <= 0.01 || tree.alpha < 0.05) return;
    const gate = tree.progress * TREE_H;
    for (const b of lights.bulbs) {
      if (b.t > pr || b.y > gate) continue;
      if (!project(b.x, b.y, b.z)) continue;
      if (b.wire) {
        const k = 0.4 * lights.alpha * fog(PZ);
        rd.plot(PX, PY, PZ - 0.04, G('.'), WIRE[0] * k, WIRE[1] * k, WIRE[2] * k);
        continue;
      }
      const fresh = clamp(1 - (pr - b.t) / 0.04);
      const tw = 0.55 + 0.45 * Math.sin(time * 2.6 + b.ph);
      const chase = Math.pow(Math.max(0, Math.cos(b.t * 46 - time * 4.2)), 6);
      const k = (tw + chase * 0.8 + fresh) * lights.alpha * clamp(fog(PZ) * 1.1, 0.4, 1.2);
      rd.plot(PX, PY, PZ - 0.06, k > 1.1 ? G('@') : G('o'), b.c[0] * k, b.c[1] * k, b.c[2] * k);
    }
  }

  /* ---------- snow ---------- */
  const snow = { flakes: [], amount: 0, accum: 0, alpha: 1 };
  function buildSnow() {
    for (let i = 0; i < 700; i++) snow.flakes.push({ x: rand(-6, 6), y: rand(-0.2, 7), z: rand(-6, 5.5), vy: rand(0.25, 0.6), ph: rand(0, TAU), sw: rand(0.05, 0.25) });
  }
  function updateSnow(dt) {
    const n = (snow.amount * snow.flakes.length) | 0;
    for (let i = 0; i < n; i++) {
      const f = snow.flakes[i];
      f.y -= f.vy * dt;
      f.x += Math.sin(time * 0.7 + f.ph) * f.sw * dt;
      if (f.y < -0.05) { f.y = rand(6, 7); f.x = rand(-6, 6); f.z = rand(-6, 5.5); }
    }
    snow.accum = Math.min(1, snow.accum + snow.amount * dt * 0.025);
  }
  function drawSnow(rd) {
    const n = (snow.amount * snow.flakes.length) | 0;
    if (!n || snow.alpha <= 0.01) return;
    for (let i = 0; i < n; i++) {
      const f = snow.flakes[i];
      if (!project(f.x, f.y, f.z)) continue;
      const d = PZ;
      const gl = d < 6 ? G('❄') : d < 8.5 ? G('*') : d < 11 ? G('+') : G('.');
      const k = clamp(1.4 - d * 0.075, 0.25, 1) * snow.alpha;
      rd.plot(PX, PY, PZ, gl, 225 * k, 235 * k, 255 * k);
    }
  }

  /* ---------- gifts (one per family member) ---------- */
  const gifts = { list: [], alpha: 1 };
  function buildGifts(members) {
    gifts.list = [];
    const n = members.length;
    members.forEach((m, i) => {
      const a = Math.PI / 2 + (i - (n - 1) / 2) * (TAU / Math.max(n, 1));
      const R = 2.3;
      const w = rand(0.56, 0.72), d = rand(0.52, 0.68), h = rand(0.42, 0.62);
      const col = U.hexToRgb(m.color || '#e05a6a'), rib = U.hexToRgb(m.ribbon || '#f6d38b');
      const pts = [];
      const step = 0.045, rw = 0.05;
      const add = (x, y, z, nx, ny, nz, isRib) => pts.push({ x, y, z, nx, ny, nz, rib: isRib, c: isRib ? rib : col, fl: Math.random() });
      for (let u = -w / 2; u <= w / 2; u += step) for (let v = -d / 2; v <= d / 2; v += step) add(u, h, v, 0, 1, 0, Math.abs(u) < rw || Math.abs(v) < rw);
      for (let u = -w / 2; u <= w / 2; u += step) for (let y = 0; y <= h; y += step) { const rb = Math.abs(u) < rw; add(u, y, d / 2, 0, 0, 1, rb); add(u, y, -d / 2, 0, 0, -1, rb); }
      for (let v = -d / 2; v <= d / 2; v += step) for (let y = 0; y <= h; y += step) { const rb = Math.abs(v) < rw; add(w / 2, y, v, 1, 0, 0, rb); add(-w / 2, y, v, -1, 0, 0, rb); }
      for (const side of [-1, 1]) { // the bow
        for (let t = 0; t < TAU; t += 0.22) {
          const lx = side * (0.1 + Math.cos(t) * 0.1), ly = h + 0.07 + Math.sin(t) * 0.07;
          add(lx * 0.85, ly, lx * 0.45, 0, 1, 0.3, true);
        }
      }
      gifts.list.push({ a, cx: Math.cos(a) * R, cz: Math.sin(a) * R, rot: rand(-0.5, 0.5), pts, drop: 1, shown: false, glow: 0 });
    });
  }
  function drawGifts(rd) {
    if (gifts.alpha <= 0.01) return;
    for (const gf of gifts.list) {
      if (!gf.shown) continue;
      const yOff = (1 - U.ease.outBounce(clamp(gf.drop))) * 3.2;
      const cr = Math.cos(gf.rot), sr = Math.sin(gf.rot);
      const gl0 = 1 + gf.glow * 0.5 * (0.6 + 0.4 * Math.sin(time * 4));
      for (const p of gf.pts) {
        const x = gf.cx + p.x * cr - p.z * sr, z = gf.cz + p.x * sr + p.z * cr;
        if (!project(x, p.y + yOff, z)) continue;
        const k = shade(p.nx * cr - p.nz * sr, p.ny, p.nx * sr + p.nz * cr) * fog(PZ) * gifts.alpha * gl0;
        const gl = p.rib ? (k > 0.9 ? G('#') : G('=')) : DENSE[clamp(((k * 0.85 + p.fl * 0.25) * DENSE.length) | 0, 0, DENSE.length - 1)];
        rd.plot(PX, PY, PZ, gl, p.c[0] * k, p.c[1] * k, p.c[2] * k);
      }
    }
  }
  function dropGift(i) {
    const gf = gifts.list[i];
    if (!gf) return;
    gf.shown = true;
    gf.drop = 0;
  }
  function focusGift(i) {
    gifts.list.forEach((gf, j) => Tween.to(gf, { glow: j === i ? 1 : 0 }, 600));
    if (i < 0 || !gifts.list[i]) {
      cam.focusYaw = null;
      Tween.to(cam, Object.assign({}, HOME), 1800);
      return;
    }
    const target = Math.PI / 2 - gifts.list[i].a;
    cam.focusYaw = target + TAU * Math.round((cam.yaw - target) / TAU);
    Tween.to(cam, Object.assign({}, GIFT_VIEW), 1800);
  }

  /* ---------- heart (the finale) ---------- */
  const heart = { on: false, t: 0, parts: [], burstAt: -1, cx: 0, cy: 0, S: 1 };
  function heartAt(t, s) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [(x * s) / 16, (-y * s) / 16 - 0.155];
  }
  function heartBegin() {
    heart.on = true; heart.t = 0; heart.burstAt = -1; heart.parts = [];
    heart.cx = W / 2; heart.cy = H * 0.5; heart.S = Math.min(W * 0.26, H * 0.3);
    const lim = tree.progress * 1.02;
    for (const q of tree.pts) {
      if (q.k > lim || !project(q.x, q.y, q.z)) continue;
      const out = Math.random() < 0.4;
      const [hx, hy] = heartAt(Math.random() * TAU, out ? 1 : Math.sqrt(Math.random()) * 0.97);
      const lum = shade(q.nx, q.ny, q.nz) * fog(PZ);
      heart.parts.push({ sx: PX, sy: PY, hx, hy, d: Math.random() * 0.5 + (1 - q.y / TREE_H) * 0.35, c: [q.r * lum, q.g * lum, q.b * lum], out, g: q.cg || DENSE[6], hg: out ? G('♥') : U.pick(HEARTG), ph: rand(0, TAU), sp: rand(0.4, 1.3) });
    }
    tree.alpha = 0;
    Tween.to(lights, { alpha: 0 }, 900);
    Tween.to(star, { alpha: 0 }, 900);
    Tween.to(gifts, { alpha: 0 }, 900);
    Tween.to(floor, { alpha: 0.3 }, 1500);
    Tween.to(snow, { alpha: 0.55 }, 1500);
  }
  const bump = (x, w) => (x > 0 && x < w ? Math.sin((x / w) * Math.PI) : 0);
  function drawHeart(rd) {
    if (!heart.on) return;
    const t = heart.t;
    const beat = bump(t - 2.3, 0.24) + bump(t - 2.86, 0.24) * 0.8;
    const S = heart.S * (1 + 0.08 * beat);
    const bt = heart.burstAt >= 0 ? t - heart.burstAt : -1;
    for (const p of heart.parts) {
      const m = U.ease.inOut(clamp((t - p.d) / 1.5));
      let x = lerp(p.sx, heart.cx + p.hx * S, m), y = lerp(p.sy, heart.cy + p.hy * S, m);
      let r = lerp(p.c[0], p.out ? 255 : 228, m), g = lerp(p.c[1], p.out ? 95 : 58, m), b = lerp(p.c[2], p.out ? 135 : 96, m);
      let k = (1 + 0.45 * beat) * (0.82 + 0.18 * Math.sin(time * 3 + p.ph));
      const gl = m > 0.95 ? p.hg : p.g;
      if (bt >= 0) {
        const dx = x - heart.cx, dy = y - heart.cy, dl = Math.hypot(dx, dy) || 1;
        const f = bt * (420 + 620 * p.sp) * (1 + bt);
        x += (dx / dl) * f; y += (dy / dl) * f;
        const w = Math.min(1, bt * 2);
        r = lerp(r, 255, w); g = lerp(g, 222, w); b = lerp(b, 170, w);
        k *= Math.max(0, 1 - bt / 1.2);
        if (k <= 0.01) continue;
      }
      rd.plot(x, y, 0.5, gl, r * k, g * k, b * k);
    }
    if (bt > 1.3) heart.on = false;
  }

  /* ---------- photo mosaic (photo drawn in glyphs) ---------- */
  const mosaic = { cells: [], on: false, t: 0, alpha: 1 };
  function mosaicBegin(rect, img, rd = RD) {
    mosaic.cells = []; mosaic.t = 0; mosaic.alpha = 1; mosaic.on = true;
    let data = null, sw = 1, sh = 1;
    try {
      const cv = document.createElement('canvas');
      sw = Math.max(1, Math.round(rect.w / 2)); sh = Math.max(1, Math.round(rect.h / 2));
      cv.width = sw; cv.height = sh;
      const x = cv.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, sw, sh);
      data = x.getImageData(0, 0, sw, sh).data; // throws if the page was opened as a file:// (tainted image)
    } catch (e) { data = null; }
    const mx = rect.x + rect.w / 2, my = rect.y + rect.h / 2, maxD = Math.hypot(rect.w, rect.h) / 2;
    const c0 = Math.floor(rect.x / rd.cw), c1 = Math.ceil((rect.x + rect.w) / rd.cw);
    const r0 = Math.floor(rect.y / rd.ch), r1 = Math.ceil((rect.y + rect.h) / rd.ch);
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const x = (c + 0.5) * rd.cw, y = (r + 0.5) * rd.ch;
        if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) continue;
        let R, Gc, B;
        if (data) {
          const sx = clamp((((x - rect.x) / rect.w) * sw) | 0, 0, sw - 1), sy = clamp((((y - rect.y) / rect.h) * sh) | 0, 0, sh - 1);
          const i = (sy * sw + sx) * 4;
          R = data[i]; Gc = data[i + 1]; B = data[i + 2];
        } else {
          const v = 0.45 + 0.3 * Math.sin(x * 0.02) * Math.cos(y * 0.03);
          R = 240 * v; Gc = 200 * v; B = 130 * v;
        }
        const L = (0.2126 * R + 0.7152 * Gc + 0.0722 * B) / 255;
        const gi = PHOTO[Math.round(Math.pow(L, 0.75) * (PHOTO.length - 1))] || PHOTO[1];
        const dd = Math.hypot(x - mx, (y - my) * 1.2) / maxD;
        mosaic.cells.push({ x, y, g: gi, c: [R, Gc, B], d: dd * 1.7 + Math.random() * 0.35 });
      }
    }
  }
  function drawMosaic(rd) {
    if (!mosaic.on || mosaic.alpha <= 0.01) return;
    const t = mosaic.t;
    for (const m of mosaic.cells) {
      const lt = t - m.d;
      if (lt < 0) continue;
      let g = m.g, r = m.c[0], gg = m.c[1], b = m.c[2], k = 1.15;
      if (lt < 0.5) {
        const f = lt / 0.5;
        g = CODE[(Math.random() * CODE.length) | 0];
        r = lerp(255, r, f); gg = lerp(240, gg, f); b = lerp(200, b, f);
        k = f * 1.3;
      }
      k *= mosaic.alpha;
      rd.plot(m.x, m.y, 1, g, r * k, gg * k, b * k);
    }
  }

  /* ---------- floating hearts (the secret message) ---------- */
  const hearts = { list: [] };
  function emitHearts(n) {
    for (let i = 0; i < n; i++) hearts.list.push({ x: rand(0.05, 0.95) * W, y: H + rand(0, H * 0.6), vy: rand(50, 140), ph: rand(0, TAU), life: 0, max: rand(5, 8) });
  }
  function drawHearts(rd, dt) {
    const L = hearts.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const h = L[i];
      h.life += dt; h.y -= h.vy * dt; h.x += Math.sin(time * 1.5 + h.ph) * 20 * dt;
      if (h.life > h.max || h.y < -20) { L.splice(i, 1); continue; }
      const k = Math.min(1, h.life) * Math.min(1, h.max - h.life);
      rd.plot(h.x, h.y, 0.3, G('♥'), 255 * k, 120 * k, 160 * k);
    }
  }

  /* ---------- sky ---------- */
  let stars = [];
  function buildStars(rd) {
    stars = [];
    const n = Math.round(rd.cols * rd.rows * 0.016);
    const SG = [G('.'), G('.'), G('·'), G('·'), G('+'), G('*')];
    for (let i = 0; i < n; i++) stars.push({ c: (Math.random() * rd.cols) | 0, r: (Math.random() * rd.rows) | 0, g: U.pick(SG), b: rand(0.25, 0.85), ph: rand(0, TAU), sp: rand(0.6, 2.2), tint: Math.random() });
  }
  function drawStars(rd) {
    for (const s of stars) {
      const tw = s.b * (0.55 + 0.45 * Math.sin(time * s.sp + s.ph));
      rd.plotCell(s.c, s.r, 1e6, s.g, (200 + 40 * s.tint) * tw, (210 + 30 * s.tint) * tw, 255 * tw);
    }
  }
  const shoot = { t: -1, next: 7, x: 0, y: 0, vx: 0, vy: 0 };
  function drawShootingStar(rd, dt) {
    shoot.next -= dt;
    if (shoot.next <= 0 && shoot.t < 0) {
      shoot.t = 0; shoot.x = rand(0.1, 0.65) * W; shoot.y = rand(0.08, 0.3) * H;
      const sp = rand(700, 1000), a = rand(0.25, 0.5);
      shoot.vx = Math.cos(a) * sp; shoot.vy = Math.sin(a) * sp; shoot.next = rand(9, 18);
    }
    if (shoot.t < 0) return;
    shoot.t += dt;
    if (shoot.t > 1.1) { shoot.t = -1; return; }
    const hx = shoot.x + shoot.vx * shoot.t, hy = shoot.y + shoot.vy * shoot.t;
    const fade = Math.min(1, (1.1 - shoot.t) * 3);
    for (let i = 0; i < 18; i++) {
      const k = i / 18, a = (1 - k) * fade;
      rd.plot(hx - shoot.vx * k * 0.16, hy - shoot.vy * k * 0.16, 9e5, i === 0 ? G('*') : G(k < 0.45 ? '\\' : '.'), 255 * a, 245 * a, 220 * a);
    }
  }

  /* ---------- public ---------- */
  function resize(w, h, rd) {
    W = w; H = h; RD = rd;
    cam.cx = W / 2;
    cam.f = Math.min(1.25 * H, 2.3 * W);
    buildStars(rd);
  }
  function setHand(c) { hand.vis = c.vis; hand.x = c.x; hand.y = c.y; }
  function drag(dx) { cam.yaw += dx * 0.006; if (cam.focusYaw != null) cam.focusYaw += dx * 0.006; }

  function update(dt, t) {
    time = t;
    if (cam.focusYaw != null) cam.yaw += (cam.focusYaw - cam.yaw) * (1 - Math.exp(-dt * 2.4));
    else if (cam.auto && settings.autoRotate) cam.yaw += cam.autoSpeed * dt;
    const ht = hand.vis ? (hand.x - 0.5) * 2.4 * (cam.focusYaw != null ? 0.25 : 1) : 0;
    cam.handYaw += (ht - cam.handYaw) * (1 - Math.exp(-dt * 3));
    const yaw = cam.yaw + cam.handYaw;
    cam.cY = Math.cos(yaw); cam.sY = Math.sin(yaw);
    cam.cP = Math.cos(cam.pitch); cam.sP = Math.sin(cam.pitch);
    cam.cy = H * cam.cyF;
    tree.glow = Math.max(0, tree.glow - dt * 0.8);
    updateSnow(dt);
    for (const gf of gifts.list) if (gf.shown && gf.drop < 1) gf.drop = Math.min(1, gf.drop + dt / 1.1);
    if (heart.on) heart.t += dt;
    if (mosaic.on) mosaic.t += dt;
  }

  let lastT = 0;
  function draw(rd, t) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    drawStars(rd);
    drawShootingStar(rd, dt);
    drawFloor(rd);
    drawSeed(rd);
    drawTree(rd);
    drawBuildRing(rd);
    drawLights(rd);
    drawStar(rd);
    drawGifts(rd);
    drawSnow(rd);
    drawHeart(rd);
    drawMosaic(rd);
    drawHearts(rd, dt);
  }

  function reset() {
    tree.progress = 0; tree.alpha = 1; tree.glow = 0;
    star.on = 0; star.alpha = 1;
    lights.progress = 0; lights.alpha = 1;
    snow.amount = 0; snow.accum = 0; snow.alpha = 1;
    gifts.alpha = 1; gifts.list.forEach((g) => { g.shown = false; g.drop = 1; g.glow = 0; });
    heart.on = false; heart.parts = [];
    mosaic.on = false; mosaic.cells = [];
    hearts.list = [];
    floor.reveal = 0; floor.alpha = 1;
    seed.alpha = 1;
    Object.assign(cam, HOME, { auto: true, focusYaw: null });
  }

  function init(members, opts = {}) {
    settings.autoRotate = opts.autoRotate !== false;
    buildTree(); buildFloor(); buildLights(); buildSnow(); buildGifts(members || []);
  }

  return {
    TREE_H, HOME, cam, floor, seed, tree, star, lights, snow, gifts,
    heart: { begin: heartBegin, burst: () => { heart.burstAt = heart.t; }, reset: () => { heart.on = false; heart.parts = []; } },
    mosaic: Object.assign(mosaic, { begin: mosaicBegin, stop: () => { mosaic.on = false; mosaic.cells = []; } }),
    hearts: { emit: emitHearts },
    flash: () => { tree.glow = 1; },
    init, resize, update, draw, reset, setHand, drag, focusGift, dropGift,
  };
})();
