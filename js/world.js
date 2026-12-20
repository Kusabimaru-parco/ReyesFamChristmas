/* =========================================================
   world.js — the 3D Christmas scene, drawn with glyphs

   Coordinates: y is up, the tree stands on the origin.
   Every system exposes plain numbers (0 … 1) that the Director
   animates with Tween, for example:
     floor.reveal   tree.progress   star.on   lights.progress
     snow.amount    gifts (a falling star brings them)   heart / mosaic
   ========================================================= */
const World = (() => {
  const { TAU, clamp, lerp, rand } = U;
  const IDX = Glyphs.IDX;
  const G = (ch) => (IDX[ch] !== undefined ? IDX[ch] : IDX['*']);
  const DENSE = [...'.:-=+*x%#&@'].map(G);
  const NEEDLE = [...".,:;'^^*+*^"].map(G); // needles, dim → bright
  const ROUND = [...'.:coO0@'].map(G);      // baubles, dim → bright
  const CODE = [...'{}[]()<>/\\|;=+-*#01'].map(G);
  const PHOTO = [...' .,:;-~=+*xo%#&8@$'].map(G);
  const HEARTG = [...'*+o%&@'].map(G);
  const PAPERG = [...".:-=+*%"].map(G); // a page: soft, so the print on it shows
  const GREENS = [[18, 78, 44], [28, 110, 60], [42, 140, 74], [70, 172, 98], [125, 212, 142]];
  const LIGHTS = [[255, 70, 90], [255, 196, 70], [80, 150, 255], [255, 110, 200], [70, 225, 225], [150, 255, 110], [190, 130, 255]];
  const WIRE = [150, 120, 70];
  const TREE_H = 3.6;
  const HOME = { dist: 9.2, ty: 1.75, pitch: 0.15, cyF: 0.565 };
  const GIFT_VIEW = { dist: 6.6, ty: 0.75, pitch: 0.3, cyF: 0.44 };
  const PET_VIEW = { dist: 6.2, ty: 0.4, pitch: 0.28, cyF: 0.5 }; // a little closer for the small pet gifts

  const cam = Object.assign({ yaw: 0.5, auto: true, autoSpeed: 0.12, focusYaw: null, handYaw: 0, f: 800, cx: 0, cy: 0, lift: 0, cY: 1, sY: 0, cP: 1, sP: 0 }, HOME);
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

  /* ---------- tree shape ----------
     7 tiers (whorls of branches), bottom to top. Each tier is a skirt of branches
     from its top (y1) down to its rim (y0); tiers overlap, so each top hides under
     the next one. radiusAt() is the outline the light strands follow.          */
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

  /* ---------- the build ----------
     Every stage is a function of tree.progress (0 → 1), so the build can play at any
     speed, be frozen for a screenshot (?build=0.4) or skipped (progress = 1).
       seed pulls in → bark rises → a stem of light shoots to the top → each tier's
       branches unfold as glowing strokes, needles flicker in as code behind them →
       ornaments pop on → gold garlands are strung round → a shimmer runs up.     */
  const B = {
    trunk: [0.02, 0.08],             // bark rises out of the seed
    stem: [0.035, 0.19],             // the stem of light: starts, reaches the top
    tier: (t) => 0.13 + t * 0.055,   // tier t starts to unfold (bottom tier first)
    spread: 0.05,                    // a tier's branches start one after another, round the trunk
    limb: 0.085,                     // how long a branch takes to reach full length
    decode: 0.035,                   // new needles flicker as code before they settle
    orn: [0.6, 0.84],                // ornaments pop on, bottom to top
    garland: (t) => 0.6 + t * 0.042, // tier t's bead garland is strung round
    gDur: 0.075,
    shimmer: [0.86, 1],              // a wave of light runs up the finished tree
  };
  // height the branches have reached (the light strands never float where there are none yet)
  const frontY = (p) => (p >= 1 ? 99 : TREE_H * clamp((p - B.tier(0)) / 0.45) + 0.25);
  // where the shimmer wave is (in tree heights), or -9 when it isn't running
  const shimAt = (p) => (p > B.shimmer[0] && p < 1 ? ((p - B.shimmer[0]) / (B.shimmer[1] - B.shimmer[0])) * 1.35 - 0.15 : -9);
  const shimW = (y, s) => { const d = (y / TREE_H - s) / 0.075; return Math.exp(-d * d); };

  // a point on one branch of tier T: v = 0 at the trunk … 1 at the tip, u = -1 … 1 across it.
  // Branches are wide near the trunk and pointed at the tip, arched (their sides hang lower)
  // and drooping at the end, so the rim of every tier is a fringe of separate branches.
  const FP = [0, 0, 0, 0];
  function fanPoint(T, th, half, u, v, L, droop) {
    const h = T.y1 - T.y0;
    const w = v < 0.78 ? lerp(1.1, 0.82, v / 0.78) : 0.82 * (1 - 0.78 * Math.pow((v - 0.78) / 0.22, 1.6));
    const a = th + u * w * half;
    const rr = T.r * L * v * (1 - 0.07 * u * u);
    let y = T.y1 - v * h - 0.1 * u * u * v;
    if (v > 0.55) y -= droop * Math.pow((v - 0.55) / 0.45, 2);
    FP[0] = Math.cos(a) * rr; FP[1] = y; FP[2] = Math.sin(a) * rr; FP[3] = a;
    return FP;
  }

  const tree = { pts: [], limbs: [], orns: [], beads: [], tips: [], progress: 0, alpha: 1, glow: 0, cine: 0 };
  const NEW_GROWTH = [150, 228, 168]; // the light green at the branch tips
  function buildTree() {
    const P = tree.pts;
    TIERS.forEach((T, t) => {
      const h = T.y1 - T.y0, nl = Math.hypot(h, T.r), top = t === TIERS.length - 1;
      const nb = Math.max(6, Math.round(5 + 9 * (T.r / 1.94)));
      const half = Math.PI / nb;
      const per = Math.ceil((Math.round(1700 * (T.r / 1.7) * (h / 0.98)) + 80) / nb);
      const rot = t * 2.4; // ≈ the golden angle, so branches of neighbouring tiers don't line up
      for (let b = 0; b < nb; b++) {
        const th = rot + (b / nb) * TAU + rand(-0.1, 0.1);
        const L = rand(0.93, 1.07), droop = rand(0.07, 0.15) * (0.55 + 0.45 * (T.r / 1.94));
        const hue = rand(-1, 1); // some branches a little bluer, some a little warmer
        const start = B.tier(t) + (b / nb) * B.spread;
        const limb = [];
        for (let i = 0; i <= 14; i++) {
          const f = fanPoint(T, th, half, 0, i / 14, L, droop);
          limb.push(f[0] * 0.96, f[1] - 0.012, f[2] * 0.96); // the branch's centre line, just inside its needles
        }
        tree.limbs.push({ pts: limb, start, th, t, L, droop, half });
        for (let i = 0; i < per; i++) {
          const v = Math.sqrt(Math.random()), u = rand(-1, 1);
          const f = fanPoint(T, th, half, u, v, L, droop);
          const ca = Math.cos(f[3]), sa = Math.sin(f[3]), j = rand(-0.025, 0.025);
          const x = f[0] + ca * j, y = f[1] + rand(-0.018, 0.018), z = f[2] + sa * j;
          // normal: the skirt's, turned sideways across the arched branch and outwards where the tip droops
          const dr = v > 0.55 ? (v - 0.55) * 1.1 : 0;
          let nx = (ca * h) / nl - sa * u * 0.6 + ca * dr, ny = T.r / nl, nz = (sa * h) / nl + ca * u * 0.6 + sa * dr;
          const nn = Math.hypot(nx, ny, nz);
          nx /= nn; ny /= nn; nz /= nn;
          // the direction the branch grows (outer needles are drawn as strokes along it)
          let dx = ca * T.r * L, dy = -h - (v > 0.55 ? (droop * 2 * (v - 0.55)) / 0.2025 : 0), dz = sa * T.r * L;
          const dn = Math.hypot(dx, dy, dz);
          dx /= dn; dy /= dn; dz /= dn;
          const c = GREENS[clamp((Math.random() * 1.5 + v * 2.9) | 0, 0, 4)];
          let r = c[0] * (1 - 0.14 * hue), g = c[1] * (1 + 0.03 * hue), bl = c[2] * (1 + 0.2 * hue);
          if (v > 0.86) {
            const w = ((v - 0.86) / 0.14) * 0.55;
            r = lerp(r, NEW_GROWTH[0], w); g = lerp(g, NEW_GROWTH[1], w); bl = lerp(bl, NEW_GROWTH[2], w);
          }
          const q = {
            x, y, z, nx, ny, nz, dx, dy, dz, r, g, b: bl,
            ao: (top ? 0.4 + 0.6 * v * v : 0.1 + 0.9 * v * v * v) * (1 - 0.45 * u * u), // dark under the tier above, between branches // shadowed near the trunk and between branches
            bk: start + 0.015 + v * B.limb * 0.95 + rand(0, 0.02), // when it appears (tree.progress)
            fl: Math.random(),
            ci: (Math.random() * CODE.length) | 0,
            cg: Math.random() < 0.06 ? U.pick(CODE) : 0,
            tw: top ? v > 0.8 && Math.random() < 0.4 : v > 0.3, // drawn as a stroke along its branch
            tip: v > 0.82 ? (v - 0.82) / 0.18 : 0,
            band: 0, bt: 0, tr: 0, tg: 0, tb: 0, ph: rand(0, TAU),
          };
          // which light strand colours this needle?
          const st = (y - SY0) / (SY1 - SY0);
          if (st >= 0 && st <= 1) {
            const a = f[3];
            for (let s = 0; s < STRANDS; s++) {
              const sa2 = (s * TAU) / STRANDS + st * TAU * TURNS;
              const d = Math.abs(U.wrapAngle(a - sa2)) * Math.max(radiusAt(y), 0.2);
              if (d < 0.24 && 1 - d / 0.24 > q.band) {
                q.band = 1 - d / 0.24;
                q.bt = st;
                const lc = LIGHTS[(Math.floor(st * 16) + s * 2) % LIGHTS.length];
                q.tr = lc[0]; q.tg = lc[1]; q.tb = lc[2];
              }
            }
          }
          if (v > 0.9 && Math.abs(u) < 0.5) tree.tips.push(P.length);
          P.push(q);
        }
      }
    });
    // the trunk: rough bark, flared a little at the foot
    const BARK = [G('|'), G('|'), G('#'), G('('), G(')'), G(':')];
    for (let i = 0; i < 320; i++) {
      const a = Math.random() * TAU, y = Math.pow(Math.random(), 1.4) * 1.3;
      const rr = 0.16 - 0.045 * (y / 1.3) + 0.07 * Math.max(0, 1 - y / 0.14), sh = rand(0.75, 1.1);
      P.push({
        x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, nx: Math.cos(a), ny: 0.1, nz: Math.sin(a), dx: 0, dy: 1, dz: 0,
        r: 122 * sh, g: 80 * sh, b: 46 * sh, ao: 0.75, bk: B.trunk[0] + (y / 1.3) * (B.trunk[1] - B.trunk[0]),
        fl: Math.random(), ci: 0, cg: U.pick(BARK), tw: false, tip: 0, band: 0, bt: 0, tr: 0, tg: 0, tb: 0, ph: 0,
      });
    }
    buildOrnaments();
    buildGarland();
  }

  // baubles, hung under the branch tips: gold, red, silver and a few rose
  const ORN_COLS = [[255, 186, 64], [255, 186, 64], [238, 46, 58], [238, 46, 58], [212, 226, 252], [255, 118, 150]];
  const SPH = []; // points on a unit sphere, shared by every bauble
  for (let i = 0, n = 46; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    SPH.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  function buildOrnaments() {
    const list = [];
    for (const L of tree.limbs) {
      if (L.t > 5 || Math.random() > (L.t >= 4 ? 0.45 : 0.55)) continue;
      const f = fanPoint(TIERS[L.t], L.th, L.half, rand(-0.2, 0.2), rand(0.74, 0.9), L.L, L.droop);
      const r = L.t < 3 ? rand(0.12, 0.14) : rand(0.095, 0.115);
      const ca = Math.cos(f[3]), sa = Math.sin(f[3]);
      const o = { x: f[0] + ca * 0.05, y: f[1] - 0.04 - r, z: f[2] + sa * 0.05, r, c: U.pick(ORN_COLS), ph: rand(0, TAU), bk: 0 };
      if (list.some((p) => Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < 0.58)) continue;
      list.push(o);
    }
    list.sort((a, b) => a.y - b.y); // they pop on bottom to top
    list.forEach((o, i) => { o.bk = lerp(B.orn[0], B.orn[1], i / Math.max(1, list.length - 1)) + rand(0, 0.012); });
    tree.orns = list;
  }

  // gold bead garlands, draped in swags round tiers 0–5
  function buildGarland() {
    const list = [];
    for (let t = 0; t <= 5; t++) {
      const T = TIERS[t], h = T.y1 - T.y0;
      const ng = Math.max(3, Math.round(2.5 + 3 * (T.r / 1.94)));
      const gv = 0.66, sag = 0.14 + 0.1 * (T.r / 1.94), rot = t * 1.3 + 0.4;
      for (let j = 0; j < ng; j++) {
        const a0 = rot + (j / ng) * TAU, a1 = rot + ((j + 1) / ng) * TAU;
        const n = Math.max(6, Math.ceil(((a1 - a0) * T.r * gv * 1.12) / 0.05));
        for (let i = 0; i < n; i++) {
          const s = i / n, a = lerp(a0, a1, s);
          const y = T.y1 - gv * h - sag * Math.sin(Math.PI * s);
          const rr = (T.r * (T.y1 - y)) / h + 0.045;
          list.push({ i, x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, nx: Math.cos(a), nz: Math.sin(a), bk: B.garland(t) + ((j + s) / ng) * B.gDur, ph: rand(0, TAU) });
        }
      }
    }
    tree.beads = list;
  }

  // a stroke glyph for a short screen-space direction (y down): - \ | /
  function slant(dx, dy) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay < 0.414 * ax) return G('-');
    if (ax < 0.25 * ay) return G('|');
    return dx * dy > 0 ? G('\\') : G('/');
  }
  // the outer needles as strokes along their branch (so each tier's sides read / … \),
  // unless the branch points at the camera
  function twig(q) {
    const x1 = q.dx * cam.cY - q.dz * cam.sY, z1 = q.dx * cam.sY + q.dz * cam.cY;
    const sy = -(q.dy * cam.cP - z1 * cam.sP);
    return x1 * x1 + sy * sy > 0.5 ? slant(x1, sy) : 0;
  }

  function drawTree(rd) {
    const p = tree.progress;
    if (p <= 0 || tree.alpha <= 0.01) return;
    const lp = lights.progress * lights.alpha, sa = snow.accum, glow = tree.glow, dk = dream.k;
    const building = p < 1, shim = shimAt(p), tick = (time * 16) | 0;
    for (const q of tree.pts) {
      if (q.bk > p) continue;
      if (!project(q.x, q.y, q.z)) continue;
      let lum = shade(q.nx, q.ny, q.nz) * fog(PZ) * q.ao * 1.5;
      let r = q.r, g = q.g, b = q.b, zb = 0, gl = 0;
      if (dk > 0.01) {
        const w = dk * 0.62, m = 0.5 + 0.5 * Math.sin(q.y * 1.7 + q.ph * 0.4);
        r = lerp(r, lerp(185, 255, m), w);
        g = lerp(g, lerp(128, 143, m), w);
        b = lerp(b, lerp(255, 195, m), w);
      }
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
      if (building) {
        const age = p - q.bk;
        if (age < B.decode) { // a new needle flickers as code, then settles into green
          const f = 1 - age / B.decode;
          r = lerp(r, 190, f); g = lerp(g, 255, f); b = lerp(b, 215, f);
          lum = lerp(lum, 1.25, f);
          gl = CODE[(q.ci + tick) % CODE.length];
        }
        if (shim > -1) {
          const w = shimW(q.y, shim);
          if (w > 0.02) { r = lerp(r, 255, w * 0.7); g = lerp(g, 244, w * 0.7); b = lerp(b, 200, w * 0.7); lum *= 1 + 1.1 * w; }
        }
      }
      const k = lum * tree.alpha * (1 + glow * 0.6) * DIM;
      if (!gl) gl = q.cg || (q.tw && twig(q)) || NEEDLE[clamp(((lum * 0.82 + q.fl * 0.2) * NEEDLE.length) | 0, 0, NEEDLE.length - 1)];
      rd.plot(PX, PY, PZ - zb, gl, r * k, g * k, b * k);
    }
    if (!building) drawTwinkles(rd);
  }

  // a few branch tips catch the light now and then
  function drawTwinkles(rd) {
    const T = tree.tips, P = tree.pts, A = tree.alpha * DIM;
    if (!T.length || A < 0.05) return;
    for (let i = 0; i < 7; i++) {
      const c = time / 2.3 + i * 0.37, cyc = Math.floor(c), f = c - cyc;
      const q = P[T[Math.abs(cyc * 7919 + i * 104729) % T.length]];
      if (!q || !project(q.x, q.y, q.z)) continue;
      const k = Math.pow(Math.sin(f * Math.PI), 3) * A;
      if (k > 0.05) rd.plot(PX, PY, PZ - 0.05, G(k > 0.45 ? '✦' : '+'), 255 * k, 250 * k, 222 * k);
    }
  }

  // while it builds: the stem of light, and the branches unfolding as glowing strokes
  function drawGrowth(rd) {
    const p = tree.progress, A = tree.alpha;
    if (p <= 0 || p >= 1 || A < 0.05) return;
    const sp = clamp((p - B.stem[0]) / (B.stem[1] - B.stem[0]));
    const sf = 1 - clamp((p - 0.45) / 0.3);
    if (sp > 0 && sf > 0) {
      const head = TREE_H * U.ease.out(sp);
      for (let y = 0.02; y < head; y += 0.03) {
        if (!project(0, y, 0)) continue;
        const k = (0.3 + 0.7 * Math.pow(y / head, 4)) * sf * A;
        rd.plot(PX, PY, PZ + 0.03, G('|'), 255 * k, 226 * k, 160 * k);
      }
      if (sp < 1 && project(0, head, 0)) {
        rd.plot(PX, PY, PZ - 0.1, G('✦'), 255 * A, 250 * A, 225 * A);
        for (let i = 0; i < 6; i++) { // sparks fly off the rising tip
          const a = i * 1.047 + time * 7, d = (0.5 + 0.5 * Math.sin(time * 13 + i * 2.1)) * 0.22;
          if (project(Math.cos(a) * d, head - d * 0.8, Math.sin(a) * d)) rd.plot(PX, PY, PZ - 0.1, G(i % 2 ? '*' : '·'), 255 * A, 220 * A, 150 * A);
        }
      }
      const ring = clamp((p - B.stem[1]) / 0.06); // it reaches the top: a ring of light
      if (ring > 0 && ring < 1 && project(0, TREE_H, 0)) {
        const R = (0.15 + 0.85 * U.ease.out(ring)) * 0.7 * PS, k = (1 - ring) * A;
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * TAU;
          rd.plot(PX + Math.cos(a) * R, PY + Math.sin(a) * R * 0.45, PZ - 0.1, G('·'), 255 * k, 236 * k, 180 * k);
        }
      }
    }
    for (const L of tree.limbs) {
      const age = p - L.start;
      if (age <= 0) continue;
      const fade = 1 - clamp((age - B.limb) / 0.08);
      if (fade <= 0) continue;
      const e = U.ease.out(clamp(age / B.limb)), P = L.pts, segs = P.length / 3 - 1, n = 24;
      let lx = 0, ly = 0, has = false;
      for (let i = 0; i <= n; i++) {
        const fi = (i / n) * e * segs, i0 = Math.min(segs - 1, fi | 0), f = fi - i0, j = i0 * 3;
        if (!project(lerp(P[j], P[j + 3], f), lerp(P[j + 1], P[j + 4], f), lerp(P[j + 2], P[j + 5], f))) { has = false; continue; }
        if (has) {
          const head = i === n && e < 1;
          const k = (0.35 + 0.65 * (i / n)) * fade * A * (head ? 1.4 : 1);
          const dx = PX - lx, dy = PY - ly;
          const gl = head ? G('✦') : dx * dx + dy * dy < 0.2 ? G('·') : slant(dx, dy);
          rd.plot(PX, PY, PZ + (head ? -0.05 : 0.02), gl, 255 * k, 214 * k, 140 * k);
        }
        lx = PX; ly = PY; has = true;
      }
    }
  }

  function drawOrnaments(rd) {
    const p = tree.progress, A = tree.alpha * DIM;
    if (p < B.orn[0] - 0.01 || A < 0.02) return;
    const glow = 1 + tree.glow * 0.5, shim = shimAt(p);
    const hl = Math.hypot(LV[0], LV[1], LV[2] + 1), hx = LV[0] / hl, hy = LV[1] / hl, hz = (LV[2] + 1) / hl;
    for (const o of tree.orns) {
      const age = p - o.bk;
      if (age < 0) continue;
      const s = age < 0.035 ? Math.max(0.05, U.ease.outBack(age / 0.035)) : 1;
      const pop = age < 0.06 ? 1 - age / 0.06 : 0; // a flash as it appears
      let boost = (1 + pop * 1.5) * glow * A;
      if (shim > -1) boost *= 1 + 1.1 * shimW(o.y, shim);
      const rr = o.r * s;
      for (let i = 0; i < SPH.length; i += 3) {
        const nx = SPH[i], ny = SPH[i + 1], nz = SPH[i + 2];
        // the normal in camera space: diffuse light + a glint
        const x1 = nx * cam.cY - nz * cam.sY, z1 = nx * cam.sY + nz * cam.cY;
        const y2 = ny * cam.cP - z1 * cam.sP, z2 = ny * cam.sP + z1 * cam.cP;
        if (z2 < -0.25) continue; // the back of the ball
        if (!project(o.x + nx * rr, o.y + ny * rr, o.z + nz * rr)) continue;
        const d = x1 * LV[0] + y2 * LV[1] + z2 * LV[2];
        const spec = Math.pow(Math.max(0, x1 * hx + y2 * hy + z2 * hz), 28) * boost;
        const lum = (0.26 + 0.82 * Math.max(0, d)) * fog(PZ) * boost;
        const gl = spec > 0.4 ? G('@') : ROUND[clamp(((lum * 0.75 + 0.2) * ROUND.length) | 0, 1, ROUND.length - 1)];
        rd.plot(PX, PY, PZ, gl, o.c[0] * lum + 255 * spec, o.c[1] * lum + 250 * spec, o.c[2] * lum + 235 * spec);
      }
      if (project(o.x, o.y + rr * 1.2, o.z)) rd.plot(PX, PY, PZ, G("'"), 235 * A, 196 * A, 120 * A); // the cap
      if (pop > 0 && project(o.x, o.y, o.z)) { // a ring of sparks
        const R = rr * PS + (1 - pop) * 0.3 * PS, k = pop * A;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + o.ph;
          rd.plot(PX + Math.cos(a) * R, PY + Math.sin(a) * R * 0.6, PZ - 0.05, G(i % 2 ? '·' : '*'), 255 * k, 240 * k, 200 * k);
        }
      }
    }
  }

  function drawGarland(rd) {
    const p = tree.progress, A = tree.alpha * DIM;
    if (p < B.garland(0) || A < 0.02) return;
    const glow = 1 + tree.glow * 0.5, shim = shimAt(p), BEAD = [G('•'), G('·')];
    for (const d of tree.beads) {
      const age = p - d.bk;
      if (age < 0) continue;
      if (!project(d.x, d.y, d.z)) continue;
      const f = d.nx * cam.sY + d.nz * cam.cY; // facing the camera?
      let k = (0.45 + 0.45 * Math.max(0, f) + 0.2 * Math.sin(time * 2.4 + d.ph)) * fog(PZ) * glow * A;
      if (age < 0.012) k *= 1 + 2 * (1 - age / 0.012); // bright as it's strung on
      if (shim > -1) k *= 1 + 1.1 * shimW(d.y, shim);
      rd.plot(PX, PY, PZ - 0.01, BEAD[d.i & 1], 255 * k, 232 * k, 186 * k);
    }
  }

  // the camera's flight while the tree builds (tree.cine): [progress, dist, ty, pitch, cyF]
  const CAM_PATH = [
    [0, HOME.dist, HOME.ty, HOME.pitch, HOME.cyF],
    [0.08, 5.8, 0.65, 0.16, 0.62],
    [0.21, 6.6, 1.3, 0.02, 0.6],
    [0.5, 7.8, 1.45, 0.08, 0.58],
    [0.85, 9.0, 1.7, 0.14, 0.567],
    [1, HOME.dist, HOME.ty, HOME.pitch, HOME.cyF],
  ];
  const CAMV = [0, 0, 0, 0];
  function camAt(p, K = CAM_PATH) { // a smooth (Catmull-Rom) curve through the keys, at rest at both ends
    let i = 0;
    while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], pa = K[i - 1], pb = K[i + 2], dp = b[0] - a[0];
    const s = clamp((p - a[0]) / dp), s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    for (let j = 1; j < 5; j++) {
      const ma = pa ? ((b[j] - pa[j]) / (b[0] - pa[0])) * dp : 0;
      const mb = pb ? ((pb[j] - a[j]) / (pb[0] - a[0])) * dp : 0;
      CAMV[j - 1] = h00 * a[j] + h10 * ma + h01 * b[j] + h11 * mb;
    }
    return CAMV;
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
    const lim = floor.reveal * 4.2, sa = snow.accum, dk = dream.k;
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
      if (dk > 0.01) {
        r = lerp(r, 218, dk * 0.55); g = lerp(g, 148, dk * 0.55); b = lerp(b, 245, dk * 0.62);
      }
      k *= DIM;
      rd.plot(PX, PY, PZ + 0.3, gl, r * k, g * k, b * k);
    }
  }

  /* ---------- intro "seed" at the centre of the rug ---------- */
  const seed = { alpha: 0 };
  function drawSeed(rd) {
    if (seed.alpha <= 0.01) return;
    // when the build starts, the ring spins up, pulls in and flares
    const pull = clamp(tree.progress / 0.06), R = 0.45 * (1 - 0.85 * pull), boost = 1 + 1.6 * pull;
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU + time * 1.5 + pull * pull * 9;
      if (!project(Math.cos(a) * R, 0.02, Math.sin(a) * R)) continue;
      const k = seed.alpha * (0.45 + 0.55 * Math.sin(a * 3 - time * 4)) * boost;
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
    const on = star.on * star.alpha * DIM;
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
    const gate = frontY(tree.progress);
    for (const b of lights.bulbs) {
      if (b.t > pr || b.y > gate) continue;
      if (!project(b.x, b.y, b.z)) continue;
      if (b.wire) {
        const k = 0.4 * lights.alpha * fog(PZ) * DIM;
        rd.plot(PX, PY, PZ - 0.04, G('.'), WIRE[0] * k, WIRE[1] * k, WIRE[2] * k);
        continue;
      }
      const fresh = clamp(1 - (pr - b.t) / 0.04);
      const tw = 0.55 + 0.45 * Math.sin(time * 2.6 + b.ph);
      const chase = Math.pow(Math.max(0, Math.cos(b.t * 46 - time * 4.2)), 6);
      const k = (tw + chase * 0.8 + fresh) * lights.alpha * clamp(fog(PZ) * 1.1, 0.4, 1.2) * DIM;
      rd.plot(PX, PY, PZ - 0.06, k > 1.1 ? G('@') : G('o'), b.c[0] * k, b.c[1] * k, b.c[2] * k);
    }
  }

  /* ---------- snow ---------- */
  const snow = { flakes: [], amount: 0, accum: 0, alpha: 1, speed: 1 };
  const dream = { k: 0 }; // 1 = Charl's "time stands still" rose-lavender palette
  function buildSnow() {
    for (let i = 0; i < 700; i++) snow.flakes.push({ x: rand(-6, 6), y: rand(-0.2, 7), z: rand(-6, 5.5), vy: rand(0.25, 0.6), ph: rand(0, TAU), sw: rand(0.05, 0.25) });
  }
  function updateSnow(dt) {
    const n = (snow.amount * snow.flakes.length) | 0;
    const sdt = dt * snow.speed;
    for (let i = 0; i < n; i++) {
      const f = snow.flakes[i];
      f.y -= f.vy * sdt;
      f.x += Math.sin(time * 0.7 + f.ph) * f.sw * (0.25 + 0.75 * snow.speed) * dt;
      if (f.y < -0.05) { f.y = rand(6, 7); f.x = rand(-6, 6); f.z = rand(-6, 5.5); }
    }
    snow.accum = Math.min(1, snow.accum + snow.amount * sdt * 0.025);
  }
  function drawSnow(rd) {
    const n = (snow.amount * snow.flakes.length) | 0;
    if (!n || snow.alpha <= 0.01) return;
    const dk = dream.k;
    for (let i = 0; i < n; i++) {
      const f = snow.flakes[i];
      if (!project(f.x, f.y, f.z)) continue;
      const d = PZ;
      const gl = d < 6 ? G('❄') : d < 8.5 ? G('*') : d < 11 ? G('+') : G('.');
      const tw = dk > 0.01 ? 0.78 + 0.28 * Math.sin(time * 1.8 + f.ph) : 1;
      const k = clamp(1.4 - d * 0.075, 0.25, 1) * snow.alpha * lerp(DIM, Math.max(DIM, 0.85), dk) * tw;
      const m = i & 1;
      const sr = dk > 0.01 ? lerp(225, m ? 255 : 212, dk * 0.72) : 225;
      const sg = dk > 0.01 ? lerp(235, m ? 168 : 165, dk * 0.65) : 235;
      const sb = dk > 0.01 ? lerp(255, m ? 208 : 255, dk * 0.72) : 255;
      rd.plot(PX, PY, PZ, gl, sr * k, sg * k, sb * k);
    }
  }

  /* ---------- gifts (one per family member, plus little ones for the pets) ----------
     Each box is built in parts so it can open: 0 the floor inside, 1–4 the walls, 5 the lid
     (with the ribbon and the bow). openGift(i) starts that gift's reveal clock gf.rt (seconds):
       0 – 0.55   the box shakes and light leaks out under the lid
       0.55       the lid pops off and dissolves into sparks (with gift.tease, a sign on a spring
                  pops out first: see "jack" in models.js)
       flaps      the walls flex out, the inside glows
       rise       the present rises out as a 3D model (models.js), twirls round and faces us;
                  a gift with no model opens with just light and a few sparkles
     After the message, settleGift(i) shrinks the present onto its open box, where it stays
     (gf.settle 0 → 1, which the model also gets, to tidy itself up: the pen puts its cap back on).
     (Walls folded flat read as a bright smear in glyphs at this low camera, so they stay up.)
     Everything is a function of gf.rt, so any moment can be frozen (?gift=2&at=7).            */
  const gifts = { list: [], alpha: 1, focus: -1, freeze: false, onCue: null };
  const spot = { k: 0 }; // 1 = everything but the gift being opened dims, like a spotlight
  let DIM = 1;           // 1 − 0.7·spot.k, worked out once a frame
  const SHAKE = 0.55;    // when the lid pops
  const MM = Models.M, MAT = Models.MAT;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function boxPoints(gf, step) {
    const { w, d, h, sc, col, rib, inner } = gf, lip = 0.07 * sc, hw = h - lip, rw = 0.05 * sc, o = 0.008 * sc, e = 1e-6;
    const pts = [];
    const add = (part, x, y, z, nx, ny, nz, isRib, c) => pts.push({ part, x, y, z, nx, ny, nz, rib: isRib, c: c || (isRib ? rib : col), fl: Math.random() });
    // the floor inside (only seen once it's open)
    for (let u = -w / 2; u <= w / 2 + e; u += step) for (let v = -d / 2; v <= d / 2 + e; v += step) add(0, u, 0.004 * sc, v, 0, 1, 0, false, inner);
    // the walls, each hinged at its foot: +z, −z, +x, −x
    for (let u = -w / 2; u <= w / 2 + e; u += step) {
      const rb = Math.abs(u) < rw;
      for (let y = 0; y <= hw + e; y += step) { add(1, u, y, d / 2, 0, 0, 1, rb); add(2, u, y, -d / 2, 0, 0, -1, rb); }
    }
    for (let v = -d / 2; v <= d / 2 + e; v += step) {
      const rb = Math.abs(v) < rw;
      for (let y = 0; y <= hw + e; y += step) { add(3, w / 2, y, v, 1, 0, 0, rb); add(4, -w / 2, y, v, -1, 0, 0, rb); }
    }
    // the lid: its top, a skirt just outside the walls, the ribbon cross and the bow
    const lw = w / 2 + o, ld = d / 2 + o;
    for (let u = -lw; u <= lw + e; u += step) for (let v = -ld; v <= ld + e; v += step) add(5, u, h, v, 0, 1, 0, Math.abs(u) < rw || Math.abs(v) < rw);
    for (let y = hw; y <= h + e; y += step * 0.7) {
      for (let u = -lw; u <= lw + e; u += step) { const rb = Math.abs(u) < rw; add(5, u, y, ld, 0, 0, 1, rb); add(5, u, y, -ld, 0, 0, -1, rb); }
      for (let v = -ld; v <= ld + e; v += step) { const rb = Math.abs(v) < rw; add(5, lw, y, v, 1, 0, 0, rb); add(5, -lw, y, v, -1, 0, 0, rb); }
    }
    for (const side of [-1, 1]) {
      for (let t = 0; t < TAU; t += step * 5) {
        const lx = side * (0.1 + Math.cos(t) * 0.1) * sc, ly = h + (0.07 + Math.sin(t) * 0.07) * sc;
        add(5, lx * 0.85, ly, lx * 0.45, 0, 1, 0.3, true);
      }
    }
    return pts;
  }

  function buildGifts(members, pets = []) {
    gifts.list = [];
    const n = members.length, gap = TAU / Math.max(n, 1);
    // family gifts sit in a ring; the pets' small gifts sit at the front, between the family ones
    const items = members.map((m, i) => ({ m, a: Math.PI / 2 + (i - (n - 1) / 2) * gap, R: 2.3, s: 1 }));
    // the pets' little gifts sit together, side by side, in the front gap between two family gifts
    const pc = Math.PI / 2 + (n % 2 ? gap / 2 : 0), spread = Math.min(0.3, (gap * 0.7) / Math.max(1, pets.length));
    pets.forEach((m, j) => items.push({ m, a: pc + (j - (pets.length - 1) / 2) * spread, R: 2.45, s: 0.6, small: true }));
    items.forEach(({ m, a, R, s: sc, small }) => {
      const col = U.hexToRgb(m.color || '#e05a6a');
      const gf = {
        a, R, cx: Math.cos(a) * R, cz: Math.sin(a) * R, rot: small ? rand(-0.22, 0.22) : rand(-0.5, 0.5), sc, small: !!small,
        w: rand(0.56, 0.72) * sc, d: rand(0.52, 0.68) * sc, h: rand(0.42, 0.62) * sc,
        col, rib: U.hexToRgb(m.ribbon || '#f6d38b'), inner: col.map((c) => lerp(c, 255, 0.3)),
        gift: m.gift || {}, model: undefined, jack: undefined, fine: null, yOff: 0,
        drop: 1, shown: false, glow: 0, rt: -1, plan: null, ci: 0, settle: 0, sparks: [],
      };
      gf.pts = boxPoints(gf, small ? 0.03 : 0.04);
      for (let j = 0; j < 34; j++) { // the sparks that fly when the lid pops
        const an = rand(0, TAU), sp = rand(0.35, 1.25) * sc;
        gf.sparks.push({ vx: Math.cos(an) * sp, vy: rand(1.0, 2.3) * sc, vz: Math.sin(an) * sp, life: rand(0.7, 1.3), w: Math.random() });
      }
      gifts.list.push(gf);
    });
  }

  // what's inside (models.js), built the first time it's needed
  function modelOf(gf) {
    if (gf.model === undefined) {
      const k = String(gf.gift.model || '').trim().toLowerCase();
      gf.model = k && Models.has(k) ? Models.get(k, { cover: String(gf.gift.cover || ''), slate: String(gf.gift.slate || '') }) : null;
    }
    return gf.model;
  }
  function jackOf(gf) {
    if (gf.jack === undefined) {
      const t = (Array.isArray(gf.gift.tease) ? gf.gift.tease : [gf.gift.tease]).filter(Boolean).slice(0, 2).map(String);
      gf.jack = t.length ? Models.get('jack', { tease: t }) : null;
    }
    return gf.jack;
  }
  function warmGifts() { gifts.list.forEach((gf) => { modelOf(gf); jackOf(gf); }); }

  // the timeline of one gift's opening: its moments (flaps, rise), sounds (cues) and the moments the story waits for (beats)
  function planFor(gf) {
    const md = modelOf(gf), jk = jackOf(gf);
    const cues = [[SHAKE, 'pop'], [SHAKE + 0.03, 'whoosh', 0.9]], beats = [];
    let flaps = SHAKE + 0.13;
    if (jk) {
      for (const [t, n, a] of jk.cues) cues.push([SHAKE + t, n, a]);
      for (const b of jk.beats) beats.push(SHAKE + b);
      flaps = SHAKE + jk.end;
    }
    const rise = flaps + 0.35;
    cues.push([flaps + 0.27, 'thump', 0.12]);
    if (md) {
      cues.push([rise, 'arp']);
      for (const [t, n, a] of md.cues) cues.push([rise + t, n, a]);
      beats.push(rise + Models.RISE + md.show);
    } else {
      cues.push([flaps, 'chime'], [flaps + 0.7, 'sparkle']);
      beats.push(flaps + 2.2);
    }
    cues.sort((a, b) => a[0] - b[0]);
    return { flaps, rise, jack: jk ? SHAKE : -1, jackBeats: jk ? jk.beats.length : 0, cues, beats, end: beats[beats.length - 1] };
  }

  /* drawing things that move in parts: points in their own space + a 3×4 matrix per part (see models.js).
     CM = world → camera space for this frame; a point (X, Y, Z) there is at depth d = cam.dist − Z.   */
  let CM = MM.T(0, 0, 0), CMR = CM, MK = 1, curRD = null;
  const HV = (() => { const l = Math.hypot(LV[0], LV[1], LV[2] + 1); return [LV[0] / l, LV[1] / l, (LV[2] + 1) / l]; })();
  function camMatrix() {
    const cY = cam.cY, sY = cam.sY, cP = cam.cP, sP = cam.sP;
    CM = [cY, 0, -sY, -sP * sY, cP, -sP * cY, cP * sY, sP, cP * cY, 0, -cP * cam.ty, -sP * cam.ty];
  }
  function plotM(rd, f, x, y, z, gl, r, g, b, k, bias = 0) {
    const X = f[0] * x + f[1] * y + f[2] * z + f[9], Y = f[3] * x + f[4] * y + f[5] * z + f[10], Z = f[6] * x + f[7] * y + f[8] * z + f[11];
    const d = cam.dist - Z;
    if (d < 0.25) return;
    const s = cam.f / d;
    rd.plot(cam.cx + X * s, cam.cy - Y * s, d + bias, gl, r * k, g * k, b * k);
  }
  const plotRoot = (x, y, z, gl, r, g, b, k) => plotM(curRD, CMR, x, y, z, gl, r, g, b, k * MK); // a model's extras()

  // the box's parts this frame (camera space): base, 4 walls, lid (null = not drawn)
  const BX = [null, null, null, null, null, null];
  function boxMatrices(gf) {
    const rt = gf.rt, sc = gf.sc;
    gf.yOff = (1 - U.ease.outBounce(clamp(gf.drop))) * (gf.dropH || 3.2);
    let B = MM.chain(MM.T(gf.cx, gf.yOff, gf.cz), MM.ry(-gf.rot));
    if (rt >= 0 && rt < SHAKE) { // it shakes, more and more
      const e = rt / SHAKE;
      B = MM.chain(B, MM.T(0, 0.025 * sc * Math.abs(Math.sin(rt * 19)) * e, 0), MM.ry(0.07 * Math.sin(rt * 38) * e));
    }
    const W = MM.mul(CM, B);
    BX[0] = rt >= SHAKE ? W : null;
    const fs = rt >= 0 && gf.plan ? rt - gf.plan.flaps : -1;
    const th = fs > 0 && fs < 1.2 ? 0.2 * Math.exp(-4.5 * fs) * Math.abs(Math.sin(11 * fs)) : 0;
    if (th > 0.001) { // the walls flex out round their feet as the light bursts up
      const hw = gf.w / 2, hd = gf.d / 2;
      BX[1] = MM.chain(W, MM.T(0, 0, hd), MM.rx(th), MM.T(0, 0, -hd));
      BX[2] = MM.chain(W, MM.T(0, 0, -hd), MM.rx(-th), MM.T(0, 0, hd));
      BX[3] = MM.chain(W, MM.T(hw, 0, 0), MM.rz(-th), MM.T(-hw, 0, 0));
      BX[4] = MM.chain(W, MM.T(-hw, 0, 0), MM.rz(th), MM.T(hw, 0, 0));
    } else BX[1] = BX[2] = BX[3] = BX[4] = W;
    if (rt < 0) BX[5] = W;
    else if (rt < SHAKE) BX[5] = MM.chain(W, MM.T(0, 0.014 * sc * Math.abs(Math.sin(rt * 31)) * (rt / SHAKE), 0)); // the lid rattles
    else {
      const ls = (rt - SHAKE) / 0.8, h = gf.h;
      BX[5] = ls >= 1 ? null : MM.chain(W, MM.T(0.25 * sc * ls, h + (0.02 + U.ease.out(ls)) * sc, 0), MM.rx(1.6 * ls), MM.rz(0.7 * ls), MM.T(0, -h, 0));
    }
    return W;
  }

  function drawBox(rd, gf, A) {
    const W = boxMatrices(gf), rt = gf.rt, open = rt >= SHAKE;
    // close up, a denser set of points, so the box doesn't fall apart into dots
    const ppu = cam.f / Math.max(0.3, cam.dist - W[11]);
    const pts = ppu > 250 ? gf.fine || (gf.fine = boxPoints(gf, 0.024 * Math.max(0.65, gf.sc))) : gf.pts;
    const gl0 = (1 + gf.glow * 0.5 * (0.6 + 0.4 * Math.sin(time * 4))) * A;
    const ls = open ? (rt - SHAKE) / 0.8 : 0, gone = (ls - 0.35) / 0.65; // the flying lid dissolves into sparks
    // once open it glows inside: bright while the present comes out, then a soft glow that stays
    const ig = !open || !gf.plan ? 0 : 0.2 + 0.8 * clamp((rt - SHAKE) / 0.1) * (rt < gf.plan.flaps + 0.6 ? 1 : Math.exp(-(rt - gf.plan.flaps - 0.6) * 1.1));
    const inner = ig > 0 ? gf.inner.map((c, j) => lerp(c, [255, 236, 192][j], ig * 0.75)) : gf.inner, kIn = (0.62 + 0.55 * ig) / Math.max(1, gl0 / A);
    for (const p of pts) {
      const f = BX[p.part];
      if (!f) continue;
      let spark = false;
      if (p.part === 5 && gone > 0) { if (p.fl < gone) continue; spark = p.fl < gone + 0.1; }
      const X = f[0] * p.x + f[1] * p.y + f[2] * p.z + f[9], Y = f[3] * p.x + f[4] * p.y + f[5] * p.z + f[10], Z = f[6] * p.x + f[7] * p.y + f[8] * p.z + f[11];
      const d = cam.dist - Z;
      if (d < 0.25) continue;
      const s = cam.f / d;
      if (spark) { rd.plot(cam.cx + X * s, cam.cy - Y * s, d, G(p.fl > gone + 0.05 ? '*' : '·'), 255 * gl0, 236 * gl0, 180 * gl0); continue; }
      let nx = f[0] * p.nx + f[1] * p.ny + f[2] * p.nz, ny = f[3] * p.nx + f[4] * p.ny + f[5] * p.nz, nz = f[6] * p.nx + f[7] * p.ny + f[8] * p.nz;
      let c = p.c, rib = p.rib, kin = 1;
      if (open && nz * d - nx * X - ny * Y < 0) { nx = -nx; ny = -ny; nz = -nz; c = inner; rib = false; kin = kIn; } // its inside
      const dl = nx * LV[0] + ny * LV[1] + nz * LV[2];
      const k = (0.3 + 0.62 * (dl > 0 ? dl : 0) + 0.18 * (nz > 0 ? nz : 0)) * fog(d) * gl0 * kin;
      const gl = rib ? (k > 0.9 ? G('#') : G('=')) : DENSE[clamp(((k * 0.85 + p.fl * 0.25) * DENSE.length) | 0, 0, DENSE.length - 1)];
      rd.plot(cam.cx + X * s, cam.cy - Y * s, d, gl, c[0] * k, c[1] * k, c[2] * k);
    }
    return W;
  }

  // light leaking from under the lid, sparks when it pops (no spikes of light: Juric asked),
  // sparkles drifting up from a box with nothing inside, sparkles swirling round a present as it rises
  function drawOpening(rd, gf, W, P, md, A) {
    const rt = gf.rt, sc = gf.sc, yb = gf.yOff;
    if (rt < SHAKE + 0.25) {
      const k = (rt < SHAKE ? Math.pow(rt / SHAKE, 2) : 1 - (rt - SHAKE) / 0.25) * A * 1.2;
      const hw = gf.w / 2 + 0.014 * sc, hd = gf.d / 2 + 0.014 * sc, y = gf.h - 0.07 * sc, gl = G('=');
      for (let u = -hw; u <= hw; u += 0.028) { plotM(rd, W, u, y, hd, gl, 255, 222, 150, k, -0.02); plotM(rd, W, u, y, -hd, gl, 255, 222, 150, k, -0.02); }
      for (let v = -hd; v <= hd; v += 0.028) { plotM(rd, W, hw, y, v, gl, 255, 222, 150, k, -0.02); plotM(rd, W, -hw, y, v, gl, 255, 222, 150, k, -0.02); }
    }
    const ts = rt - SHAKE;
    if (ts >= 0 && ts < 1.4) {
      for (const sp of gf.sparks) {
        if (ts > sp.life) continue;
        const k = (1 - ts / sp.life) * A * 1.2, c = sp.w < 0.55 ? [255, 232, 170] : gf.rib;
        plotM(rd, CM, gf.cx + sp.vx * ts, yb + gf.h + sp.vy * ts - 2.2 * sc * ts * ts, gf.cz + sp.vz * ts,
          G(ts < 0.25 ? '*' : sp.w < 0.25 ? '✦' : '·'), c[0], c[1], c[2], k, -0.05);
      }
    }
    if (!md) { // nothing inside: gold sparkles drift up out of it for a few seconds
      const ht = rt - P.flaps, keep = (1 - clamp(gf.settle)) * (1 - clamp((ht - 3.5) / 1.5));
      if (ht > 0 && keep > 0.01) {
        for (let j = 0; j < 16; j++) {
          const t0 = j * 0.17;
          if (ht < t0) continue;
          const t = (ht - t0) % 2.4, an = j * 2.39996 + gf.a, r = (0.1 + 0.35 * (t / 2.4)) * sc;
          if (!project(gf.cx + Math.cos(an) * r + Math.sin(t * 2.2 + j) * 0.06 * sc, yb + gf.h * 0.9 + t * 0.5 * sc, gf.cz + Math.sin(an) * r)) continue;
          const k = Math.min(1, t * 3) * (1 - t / 2.4) * A * keep * 1.6;
          rd.plot(PX, PY, PZ - 0.02, G(j % 2 === 0 ? '✦' : '*'), 255 * k, 232 * k, 170 * k);
        }
      }
    } else { // sparkles swirl up round the present as it rises
      const st = rt - P.rise;
      if (st > -0.1 && st < Models.RISE + 0.8) {
        const fade = 1 - clamp((st - Models.RISE) / 0.8), bot = gf.h * 0.5, top = gf.h + (md.float + 0.45) * sc;
        for (let j = 0; j < 18; j++) {
          const u = (((st * 0.7 + j / 18) % 1) + 1) % 1, an = (j / 18) * TAU + st * 5 + u * 3, r = (0.55 - 0.2 * u) * sc;
          if (!project(gf.cx + Math.cos(an) * r, yb + lerp(bot, top, u), gf.cz + Math.sin(an) * r)) continue;
          const k = Math.sin(Math.PI * u) * fade * A * 1.1;
          rd.plot(PX, PY, PZ, G(j % 3 === 0 ? '✦' : j % 3 === 1 ? '*' : '·'), 255 * k, 236 * k, 176 * k);
        }
      }
    }
  }

  // one model (models.js) at time t, placed by `root` (its own space → world), brightness k0, settled onto its box by st (0 … 1)
  const MP = [0, 0, 0], PF = [];
  // which of a model's points to draw when only 1 in n is wanted, worked out once per model: picked by
  // golden-ratio steps through the list, so every face keeps its share. (Every n-th one would lose whole
  // faces of models that make their front and back points in turns: the book's cover, the art case's lid.)
  function thinned(md, n) {
    const S = md.thin || (md.thin = []);
    if (!S[n]) {
      const out = [];
      let u = 0;
      for (let i = 0; i < md.pts.length; i++) { u += 0.6180339887498949; if (u >= 1) u -= 1; if (u * n < 1) out.push(i); }
      S[n] = Int32Array.from(out);
    }
    return S[n];
  }
  function drawModel(rd, md, t, root, k0, st = 0) {
    CMR = MM.mul(CM, root); MK = k0; curRD = rd;
    const d0 = cam.dist - CMR[11];
    if (d0 < 0.3) return;
    const pose = md.pose(t, st);
    for (let i = 0; i < pose.length; i++) PF[i] = pose[i] ? MM.mul(CMR, pose[i]) : null;
    // far away there are more points than cells: draw only a half, a third or a quarter of them
    const ppu = (cam.f / d0) * Math.hypot(root[0], root[3], root[6]);
    const thin = ppu > 230 ? 1 : ppu > 120 ? 2 : ppu > 60 ? 3 : 4;
    const glow = md.glow ? md.glow(t) : 0, def = md.deform, pts = md.pts;
    const sel = thin > 1 ? thinned(md, thin) : null, count = sel ? sel.length : pts.length;
    for (let j = 0; j < count; j++) {
      const q = pts[sel ? sel[j] : j], f = PF[q.part];
      if (!f) continue;
      let x = q.x, y = q.y, z = q.z;
      if (q.def && def) { def(q, t, MP); x = MP[0]; y = MP[1]; z = MP[2]; }
      const X = f[0] * x + f[1] * y + f[2] * z + f[9], Y = f[3] * x + f[4] * y + f[5] * z + f[10], Z = f[6] * x + f[7] * y + f[8] * z + f[11];
      const d = cam.dist - Z;
      if (d < 0.25) continue;
      let nx = f[0] * q.nx + f[1] * q.ny + f[2] * q.nz, ny = f[3] * q.nx + f[4] * q.ny + f[5] * q.nz, nz = f[6] * q.nx + f[7] * q.ny + f[8] * q.nz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const mat = q.mat;
      let r = q.r, g = q.g, b = q.b;
      if (nz * d - nx * X - ny * Y < 0) { // seen from behind: solid things hide it, thin things show their other side
        if (mat !== MAT.THIN && mat !== MAT.STROKE && mat !== MAT.METAL && mat !== MAT.PAPER) continue;
        nx = -nx; ny = -ny; nz = -nz;
        if (q.ci) { r = q.ci[0]; g = q.ci[1]; b = q.ci[2]; }
      }
      const dl = nx * LV[0] + ny * LV[1] + nz * LV[2];
      let lum = 0.3 + 0.62 * (dl > 0 ? dl : 0) + 0.18 * (nz > 0 ? nz : 0), gl, sp = 0;
      if (mat === MAT.GLOW) { gl = q.gl; lum = 1.05 + 0.15 * Math.sin(time * 3 + q.fl * 9); }
      else if (mat === MAT.DARK) { gl = q.gl; lum = 1; }
      else if (mat === MAT.STROKE) { // a stroke along the thing's grain, as it looks on screen
        const sx = f[0] * q.dx + f[1] * q.dy + f[2] * q.dz, sy = f[3] * q.dx + f[4] * q.dy + f[5] * q.dz, sz = f[6] * q.dx + f[7] * q.dy + f[8] * q.dz;
        gl = sx * sx + sy * sy < 0.12 * (sx * sx + sy * sy + sz * sz) ? G('·') : slant(sx, -sy);
      } else if (mat === MAT.METAL) {
        const h = nx * HV[0] + ny * HV[1] + nz * HV[2];
        sp = h > 0 ? Math.pow(h, 22) : 0;
        lum = 0.28 + 0.72 * (dl > 0 ? dl : 0) + 0.15 * (nz > 0 ? nz : 0);
        gl = sp > 0.35 ? G('@') : ROUND[clamp(((lum * 0.8 + 0.15) * ROUND.length) | 0, 1, ROUND.length - 1)];
      } else if (mat === MAT.SCALE) gl = ROUND[clamp(((lum * 0.75 + 0.18 + q.fl * 0.12) * ROUND.length) | 0, 1, ROUND.length - 1)];
      else if (mat === MAT.PAPER) gl = PAPERG[clamp(((lum * 0.62 + q.fl * 0.18) * PAPERG.length) | 0, 1, PAPERG.length - 1)];
      else gl = DENSE[clamp(((lum * 0.85 + q.fl * 0.2) * DENSE.length) | 0, 0, DENSE.length - 1)];
      if (q.lit && glow > 0) { const w = glow * q.lit; lum += w * 0.7; r = lerp(r, 255, w * 0.35); g = lerp(g, 244, w * 0.35); b = lerp(b, 214, w * 0.35); }
      const k = lum * k0, s = cam.f / d, ks = sp * k0;
      rd.plot(cam.cx + X * s, cam.cy - Y * s, d, gl, r * k + 255 * ks, g * k + 248 * ks, b * k + 230 * ks);
    }
    if (md.extras) md.extras(t, plotRoot, pose, st);
  }

  // the fish's bubble of water: a ring, bright where the light catches it, and a few specks
  function drawGlobe(rd, md, root, t, k0) {
    const f = MM.mul(CM, root), d = cam.dist - f[11];
    if (d < 0.3) return;
    const s = cam.f / d, R = md.globe * Math.hypot(root[0], root[3], root[6]) * s;
    const cx = cam.cx + f[9] * s, cy = cam.cy - f[10] * s;
    const n = Math.max(24, Math.round((TAU * R) / (rd.cw * 0.85)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const hl = Math.pow(Math.max(0, Math.cos(a - 2.3)), 5);
      const k = (0.4 + 0.75 * hl) * k0;
      rd.plot(cx + ca * R, cy - sa * R, d, slant(-sa, -ca), 140 * k + 100 * hl * k0, 210 * k + 40 * hl * k0, 255 * k);
    }
    for (let i = 0; i < 5; i++) { // a glint on the front
      const a = 2.05 + i * 0.13;
      rd.plot(cx + Math.cos(a) * R * 0.8, cy - Math.sin(a) * R * 0.8, d - R / s, i === 2 ? G('✦') : slant(-Math.sin(a), -Math.cos(a)), 235 * k0, 250 * k0, 255 * k0);
    }
    for (let j = 0; j < 12; j++) { // specks drifting in the water
      const a = j * 2.39996 + t * 0.15, r = Math.sqrt(hash(j + 7)) * R * 0.85;
      const k = (0.18 + 0.12 * Math.sin(t * 1.3 + j)) * k0;
      rd.plot(cx + Math.cos(a) * r, cy - Math.sin(a) * r * 0.9, d + 0.02, G('·'), 160 * k, 220 * k, 255 * k);
    }
  }

  // where a present is: rising out of its box (scaled up, twirling), on show, or settled small on the open box
  function modelRoot(gf, md, P) {
    const e = clamp((gf.rt - P.rise) / Models.RISE), eo = U.ease.out(e), st = U.ease.inOut(clamp(gf.settle)), sc = gf.sc;
    const scale = lerp(0.18, 1, U.ease.outBack(e)) * lerp(1, md.settleS, st) * sc;
    const y = gf.yOff + lerp(lerp(gf.h * 0.4, gf.h + md.float * sc, eo), gf.h + md.settleY * sc, st);
    return MM.chain(MM.T(gf.cx, y, gf.cz), MM.ry(Math.PI / 2 - gf.a - TAU * 0.6 * (1 - eo)), MM.S(scale));
  }

  function drawGifts(rd) {
    if (gifts.alpha <= 0.01) return;
    camMatrix();
    for (let i = 0; i < gifts.list.length; i++) {
      const gf = gifts.list[i];
      if (!gf.shown) continue;
      const A = gifts.alpha * (i === gifts.focus ? 1 : DIM);
      const W = drawBox(rd, gf, A);
      const P = gf.plan;
      if (gf.rt < 0 || !P) continue;
      const md = modelOf(gf), jk = jackOf(gf);
      drawOpening(rd, gf, W, P, md, A);
      if (jk && gf.rt >= P.jack && gf.rt - P.jack <= jk.end) {
        drawModel(rd, jk, gf.rt - P.jack, MM.chain(MM.T(gf.cx, gf.yOff + 0.12 * gf.sc, gf.cz), MM.ry(Math.PI / 2 - gf.a), MM.S(gf.sc)), A);
      }
      if (md && gf.rt >= P.rise) {
        const e = clamp((gf.rt - P.rise) / Models.RISE), t = gf.rt - P.rise;
        const k0 = A * Math.min(1, 0.3 + e * 2.5) * (1 + 0.6 * Math.max(0, 1 - e * 2.5)); // it comes out in a flash of light
        const root = modelRoot(gf, md, P);
        if (md.globe) drawGlobe(rd, md, root, t, k0);
        drawModel(rd, md, t, root, k0, clamp(gf.settle));
      }
    }
  }

  function dropGift(i) {
    const gf = gifts.list[i];
    if (!gf) return;
    gf.shown = true;
    gf.drop = 0; gf.dropH = 3.2;
    gf.rt = -1; gf.plan = null; gf.settle = 0;
  }
  function focusGift(i, instant) {
    gifts.list.forEach((gf, j) => { if (instant) gf.glow = j === i ? 1 : 0; else Tween.to(gf, { glow: j === i ? 1 : 0 }, 600); });
    if (i < 0 || !gifts.list[i]) {
      cam.focusYaw = null;
      Tween.to(cam, Object.assign({}, HOME), 1800);
      return;
    }
    const gf = gifts.list[i], target = Math.PI / 2 - gf.a;
    cam.focusYaw = target + TAU * Math.round((cam.yaw - target) / TAU);
    const v = Object.assign({}, gf.small ? PET_VIEW : GIFT_VIEW);
    if (instant) { cam.yaw = cam.focusYaw; Object.assign(cam, v); } else Tween.to(cam, v, 1800);
  }

  /* ---- the reveal, for director.js ---- */
  // start opening gift i; returns the moments the story should wait for, and whether a present comes out
  function openGift(i) {
    const gf = gifts.list[i];
    if (!gf) return { beats: [], model: false };
    gf.shown = true; gf.drop = 1;
    gf.plan = planFor(gf); gf.rt = 0; gf.ci = 0; gf.settle = 0;
    gifts.focus = i;
    return { beats: gf.plan.beats.slice(), model: !!modelOf(gf), jack: gf.plan.jackBeats };
  }
  const giftClock = (i) => (gifts.list[i] ? gifts.list[i].rt : -1);
  function fireCues(gf, lastOnly) {
    const C = gf.plan.cues;
    let skipped = null;
    while (gf.ci < C.length && C[gf.ci][0] <= gf.rt) {
      if (lastOnly) skipped = C[gf.ci]; else if (gifts.onCue) gifts.onCue(C[gf.ci][1], C[gf.ci][2]);
      gf.ci++;
    }
    if (skipped && gifts.onCue) gifts.onCue(skipped[1], skipped[2]);
  }
  // jump gift i's opening ahead to time t (a tap skipped ahead): only the last sound passed plays
  function giftSeek(i, t) {
    const gf = gifts.list[i];
    if (!gf || !gf.plan || gf.rt < 0 || t <= gf.rt) return;
    gf.rt = t;
    fireCues(gf, true);
  }
  // the camera moves in so the present (or, with a tease, the box and the sign on its spring) fills the middle of the screen
  function giftFrame(gf, phase) {
    const md = modelOf(gf), sc = gf.sc;
    let Y, h, w, low = 0; // low: the lowest thing that should stay in view (the box's foot, or its rim)
    if (phase === 'jack') {
      if (!jackOf(gf)) return null;
      Y = 0.58 * sc; h = 1.3 * sc; w = 1.2 * sc;
    } else if (phase === 'box') {
      Y = 0.62 * sc; h = 1.15 * sc; w = 1.3 * sc;
    } else {
      if (!md) return null;
      Y = gf.h + (md.float + (md.frame.cy || 0)) * sc; h = md.frame.h * sc; w = md.frame.w * sc; low = gf.h * 0.45;
    }
    const P = 0.14;
    let dm = Math.max((cam.f * h) / (0.4 * H), (cam.f * w) / (0.82 * W)), cy = 0.56 * H;
    if (cam.lift > 0) { // a portrait phone: fit it between the title (and role) and the chapter rail
      const top = 0.33 * H, bottom = 0.89 * H - 106, span = h / 2 + Math.max(0.05, Y - low);
      const s = Math.min((0.82 * W) / w, (bottom - top) / span);
      dm = cam.f / s;
      cy = top + (h / 2) * s + Math.max(0, bottom - top - span * s) / 2;
    }
    return { dist: dm + gf.R / Math.cos(P), ty: Y - gf.R * Math.tan(P), pitch: P, cyF: cy / H + cam.lift };
  }
  function frameGift(i, ms = 2200, phase) {
    const v = gifts.list[i] && giftFrame(gifts.list[i], phase);
    if (!v) return;
    if (ms > 0) Tween.to(cam, v, ms); else Object.assign(cam, v);
  }
  function settleGift(i, ms = 1400) { if (gifts.list[i]) Tween.to(gifts.list[i], { settle: 1 }, ms); }
  // every gift before `upTo` already open, its present settled on it (skipping ahead past the gifts)
  function openAllGifts(upTo = Infinity) {
    gifts.list.forEach((gf, i) => {
      if (i >= upTo) return;
      gf.shown = true; gf.drop = 1; gf.plan = planFor(gf);
      gf.rt = gf.plan.end + 30; gf.ci = gf.plan.cues.length; gf.settle = 1;
    });
  }
  // for testing: gift i frozen t seconds into its opening, with the camera and spotlight where they'd be
  function showGiftAt(i, t) {
    const gf = gifts.list[i];
    if (!gf) return;
    openGift(i);
    gf.rt = Math.max(0, t); gf.ci = gf.plan.cues.length;
    gifts.freeze = true;
    focusGift(i, true);
    // the camera's path, as director.js moves it: in to the jack, then up to the present
    const vj = giftFrame(gf, 'jack'), vm = giftFrame(gf), nj = gf.plan.jackBeats;
    const toward = (v, e) => { if (v) for (const k in v) cam[k] = lerp(cam[k], v[k], U.ease.inOut(clamp(e))); };
    toward(vj || vm || giftFrame(gf, 'box'), t / 2.2);
    if (vj && vm) toward(vm, (t - gf.plan.beats[nj - 1]) / 2.0);
    spot.k = U.ease.inOut(clamp(t / 1.2));
  }
  function updateGifts(dt) {
    for (const gf of gifts.list) {
      if (gf.shown && gf.drop < 1) gf.drop = Math.min(1, gf.drop + dt / 1.1);
      if (gf.rt < 0 || !gf.plan || gifts.freeze) continue;
      gf.rt += dt;
      fireCues(gf, false);
    }
  }

  /* ---------- the wish: a falling star brings the gifts ---------- */
  // At the start of the gifts chapter the camera looks up: a big star streaks across the sky, slows to hover
  // over the tree, gathers light and bursts into one small star per gift, each in its gift's colour. They fan
  // out and drift slowly down, each to its own place under the tree, where it turns into the box, which drops
  // and bounces. The camera follows them down and round. All of it is a pure function of wish.t (?wish=4.3
  // freezes a moment). Times in seconds.
  const WT = { enter: 0.45, arrive: 3.2, split: 4.3, fall: 3.1, stagger: 0.24, after: 1.2, burst: 0.9 };
  const W_TURN = 0.55;  // the camera turns this far round the tree during the wish
  const W_DROP = 0.75;  // each star ends this high over its gift's place; the box appears there and drops
  // the big star's path, in the view as it starts (right, up, towards the camera): from far off, high on the left
  const W_PATH = [[-16, 16, -9], [-8.5, 13.5, -5], [-2.6, 8.6, -0.8], [0, 6.5, 0.4]];
  const W_END = { dist: 10.4, ty: 1.5, pitch: 0.24, cyF: 0.565 };
  const W_GOLD = [255, 222, 140], W_TAIL = [255, 168, 72];
  const wish = { on: false, t: 0, freeze: false, ci: 0, dur: 0, yaw0: 0, path: null, keys: null, cues: [], stars: [] };
  const WP = [0, 0, 0];
  function bez(P, u, o) {
    const v = 1 - u, A = v * v * v, B = 3 * v * v * u, C = 3 * v * u * u, D = u * u * u;
    for (let j = 0; j < 3; j++) o[j] = A * P[0][j] + B * P[1][j] + C * P[2][j] + D * P[3][j];
    return o;
  }
  const vivid = (c) => { const m = Math.max(1, ...c); return c.map((v) => lerp((v * 255) / m, 255, 0.12)); };
  // the big star at time t (false before it appears or once it has burst)
  function bigAt(t, o) {
    if (t < WT.enter || t > WT.split) return false;
    if (t < WT.arrive) return bez(wish.path, 1 - Math.pow(1 - (t - WT.enter) / (WT.arrive - WT.enter), 2.2), o); // slowing as it comes
    const H = wish.path[3], b = clamp((t - WT.arrive) / 0.6);
    o[0] = H[0] + 0.05 * b * Math.sin(2.1 * (t - WT.arrive)); o[1] = H[1] + 0.06 * b * Math.sin(1.6 * (t - WT.arrive)); o[2] = H[2];
    return o;
  }
  // small star s at time t: out fast in its fan direction, then a slow, swaying fall to its gift
  function smallAt(s, t, o) {
    const x = clamp((t - WT.split) / s.dur), u = 0.5 * (1 - Math.pow(1 - x, 3)) + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * x));
    bez(s.P, u, o);
    const w = Math.sin(Math.PI * u), sw = 0.22 * w * Math.sin(5 * u + s.ph);
    o[0] += s.rx * sw; o[2] += s.rz * sw; o[1] += 0.1 * w * Math.cos(4 * u + s.ph);
    return o;
  }

  // start the wish (or, with at, freeze it at that moment); returns how long it lasts
  function wishStart(at) {
    const L = gifts.list;
    wish.on = true; wish.t = 0; wish.ci = 0; wish.freeze = at != null;
    cam.focusYaw = null; cam.auto = false;
    wish.yaw0 = cam.yaw;
    const c0 = Math.cos(wish.yaw0), s0 = Math.sin(wish.yaw0);
    wish.path = W_PATH.map(([u, v, w]) => [u * c0 + w * s0, v, -u * s0 + w * c0]);
    const S = wish.path[3], yE = wish.yaw0 + W_TURN, cE = Math.cos(yE), sE = Math.sin(yE);
    // the small stars fan out in the order their gifts sit across the screen at the end, so their paths don't cross
    const order = L.map((gf, i) => ({ i, u: gf.cx * cE - gf.cz * sE, w: gf.cx * sE + gf.cz * cE })).sort((a, b) => a.u - b.u);
    wish.stars = [];
    order.forEach(({ i, w }, k) => {
      const gf = L[i], a = Math.PI * (0.83 - 0.66 * (L.length > 1 ? k / (L.length - 1) : 0.5));
      const dU = Math.cos(a), dV = 0.85 * Math.sin(a), dW = 0.5 * clamp(w / 2.4, -1, 1), R = 2.4;
      const dir = [dU * cE + dW * sE, dV, -dU * sE + dW * cE];
      const T = [gf.cx, W_DROP + gf.h / 2, gf.cz], ro = [Math.cos(gf.a), 0, Math.sin(gf.a)];
      wish.stars[i] = {
        gf, i, ph: hash(i + 3) * TAU, rx: cE, rz: -sE,
        P: [S.slice(), [S[0] + dir[0] * R, S[1] + dir[1] * R, S[2] + dir[2] * R], [T[0] + ro[0] * 0.8, T[1] + 2.8, T[2] + ro[2] * 0.8], T],
        dur: WT.fall + i * WT.stagger, sz: gf.small ? 0.75 : 1,
        col: vivid(gf.col), hot: vivid(gf.col).map((c) => lerp(c, 255, 0.6)), // its gift's colour, at full strength; white-hot at the head
      };
    });
    const landT = (s) => WT.split + s.dur;
    wish.dur = (L.length ? landT(wish.stars[L.length - 1]) : WT.split) + WT.after;
    const ks = WT.split;
    wish.keys = [
      [0, cam.dist, cam.ty, cam.pitch, cam.cyF],
      [1.4, 9.6, 4.6, -0.32, 0.62],         // looking up into the sky
      [WT.arrive, 8.7, 5.0, -0.28, 0.6],    // in a little as it slows over the tree
      [ks, 8.4, 5.0, -0.27, 0.6],
      [ks + 1.0, 9.6, 3.8, -0.08, 0.57],    // then down with the stars
      [ks + 3.0, 10.6, 1.9, 0.18, 0.56],
      [wish.dur, W_END.dist, W_END.ty, W_END.pitch, W_END.cyF],
    ];
    wish.cues = [[0.4, 'whoosh', 3.2], [0.55, 'meteor'], [WT.arrive + 0.05, 'charge'], [ks, 'burst'], ...wish.stars.map((s) => [landT(s), 'land', s.i])].sort((a, b) => a[0] - b[0]);
    L.forEach((gf) => { gf.shown = false; gf.drop = 1; gf.rt = -1; gf.plan = null; gf.settle = 0; gf.glow = 0; });
    gifts.focus = -1;
    if (at != null) wish.t = clamp(at, 0, wish.dur);
    wishApply();
    return wish.dur;
  }
  // the camera and the gifts as they are at wish.t
  function wishApply() {
    const t = wish.t, c = camAt(t, wish.keys);
    cam.dist = c[0]; cam.ty = c[1]; cam.pitch = c[2]; cam.cyF = c[3];
    cam.yaw = wish.yaw0 + W_TURN * U.ease.inOut(clamp(t / wish.dur));
    for (const s of wish.stars) {
      const lt = t - WT.split - s.dur;
      s.gf.shown = lt >= 0; s.gf.dropH = W_DROP; s.gf.drop = clamp(lt / 0.9);
    }
  }
  function wishEnd() {
    wish.on = false;
    for (const gf of gifts.list) { gf.shown = true; gf.drop = 1; }
  }
  // skip to the end (a tap): every gift in its place, the camera glides to where it would have ended
  function wishFinish(glide = true) {
    if (!wish.on) return;
    if (glide && wish.ci < wish.cues.length && gifts.onCue) gifts.onCue('sparkle');
    const yaw = wish.yaw0 + W_TURN;
    wishEnd();
    if (glide) Tween.to(cam, Object.assign({ yaw }, W_END), 900);
  }
  function updateWish(dt) {
    if (!wish.on) return;
    if (!wish.freeze) {
      wish.t += dt;
      while (wish.ci < wish.cues.length && wish.cues[wish.ci][0] <= wish.t) {
        const [, n, a] = wish.cues[wish.ci++];
        if (n === 'burst') tree.glow = 1;
        if (gifts.onCue) gifts.onCue(n, a);
      }
    }
    wishApply();
    if (wish.t >= wish.dur && !wish.freeze) wishEnd();
  }

  /* drawing it: trails of stroke glyphs, soft discs of light round each star, rays, dust */
  const TRX = new Float32Array(48), TRY = new Float32Array(48), TRD = new Float32Array(48);
  // a glowing trail through the n screen points in TRX/TRY (head first), fading from colour c0 to c1 at the tail.
  // Its first `wide` part has a soft glow either side (two cells each side where it's thickest).
  const GLOWG = [G('.'), G(':'), G('+'), G('*'), G('@')];
  function trail(rd, n, c0, c1, k, wide = 0, thick = 1) {
    const step = Math.min(rd.cw, rd.ch) * 0.8;
    for (let j = 0; j < n - 1; j++) {
      const ax = TRX[j], ay = TRY[j], dx = TRX[j + 1] - ax, dy = TRY[j + 1] - ay, L = Math.hypot(dx, dy);
      if (L < step * 0.5) continue; // hardly moving: no streak
      const m = Math.max(1, Math.ceil(L / step)), gl = slant(dx, dy), px = (-dy / L) * rd.cw, py = (dx / L) * rd.ch;
      for (let q = 0; q < m; q++) {
        const u = q / m, f = (j + u) / (n - 1), e = Math.pow(1 - f, 1.3) * k, x = ax + dx * u, y = ay + dy * u, d = TRD[j] + 0.02;
        const r = lerp(c0[0], c1[0], f) * e, g = lerp(c0[1], c1[1], f) * e, b = lerp(c0[2], c1[2], f) * e;
        rd.plot(x, y, d, f < 0.04 ? G('*') : gl, r, g, b);
        if (f >= wide) continue;
        const w = 1 - f / wide, rings = 1 + (thick > 1 && f < wide * 0.5 ? 1 : 0);
        for (let o = 1; o <= rings; o++) {
          const a = (o === 1 ? 0.75 : 0.4) * w, gs = GLOWG[Math.min(4, (a * w * 4) | 0)];
          const cr = lerp(r, c1[0] * e, 0.5) * a, cg = lerp(g, c1[1] * e, 0.5) * a, cb = lerp(b, c1[2] * e, 0.5) * a;
          rd.plot(x + px * o, y + py * o, d + 0.01 * o, gs, cr, cg, cb);
          rd.plot(x - px * o, y - py * o, d + 0.01 * o, gs, cr, cg, cb);
        }
      }
    }
  }
  // a star's head on screen: a soft disc of light (radius R px), four long rays and four short ones, a bright core
  function starHead(rd, x, y, d, R, rays, rot, col, k) {
    const cw = rd.cw, ch = rd.ch, nx = Math.ceil(R / cw), ny = Math.ceil(R / ch);
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      const q = 1 - Math.hypot(i * cw, j * ch) / R;
      if (q <= 0) continue;
      const e = Math.pow(q, 1.25) * k, w = q * q;
      rd.plot(x + i * cw, y + j * ch, d + 0.05 - q * 0.02, GLOWG[Math.min(4, (q * 5.2) | 0)], lerp(col[0], 255, w) * e, lerp(col[1], 252, w) * e, lerp(col[2], 240, w) * e);
    }
    const st = Math.min(cw, ch) * 0.8;
    for (let a = 0; a < 8; a++) {
      const an = rot + (a * Math.PI) / 4, L = (a % 2 ? 0.4 : 1) * rays, dx = Math.cos(an), dy = Math.sin(an), gl = slant(dx, dy);
      for (let s = R * 0.55; s < L; s += st) {
        const e = Math.pow(1 - s / L, 1.2) * k * 1.15;
        rd.plot(x + dx * s, y + dy * s, d + 0.02, gl, 255 * e, lerp(col[1], 248, 0.65) * e, lerp(col[2], 228, 0.65) * e);
      }
    }
    rd.plot(x, y, d, G('★'), 255, 252, 240);
  }
  // sparkling dust shed along a path: deterministic, so a frozen frame shows it too
  function dust(rd, at, t, t0, every, col, k, seed, spread) {
    for (let e = Math.ceil((t - 1.1) / every); e * every <= t; e++) {
      const te = e * every, age = t - te, h = hash(e * 7.3 + seed), life = 0.55 + 0.55 * hash(e * 3.1 + seed);
      if (te < t0 || age > life || !at(te, WP)) continue;
      const vx = (h - 0.5) * spread, vz = (hash(e + seed * 2) - 0.5) * spread;
      if (!project(WP[0] + vx * age, WP[1] - 0.35 * age * age - 0.1 * age, WP[2] + vz * age)) continue;
      const f = 1 - age / life, b = f * f * k;
      rd.plot(PX, PY, PZ + 0.03, h < 0.18 ? G('✦') : h < 0.5 ? G('*') : G('·'), lerp(col[0], 255, f) * b, lerp(col[1], 245, f) * b, lerp(col[2], 225, f) * b);
    }
  }
  const bigAtT = (t, o) => bigAt(t, o);
  function drawWish(rd) {
    if (!wish.on) return;
    const t = wish.t, U0 = Math.min(rd.cw, rd.ch);
    // the big star: its trail and dust, then light gathering as it hovers, then the burst
    if (t >= WT.enter && t < WT.split) {
      let n = 0;
      for (let j = 0; j < 46 && n < 48; j++) {
        const tj = Math.max(WT.enter, t - j * 0.04);
        if (!bigAt(tj, WP) || !project(WP[0], WP[1], WP[2])) break;
        TRX[n] = PX; TRY[n] = PY; TRD[n] = PZ; n++;
        if (tj <= WT.enter) break;
      }
      const fadeIn = clamp((t - WT.enter) / 0.35);
      trail(rd, n, [255, 248, 224], W_TAIL, 1.3 * fadeIn, 0.6, 2);
      dust(rd, bigAtT, t, WT.enter, 0.012, W_GOLD, 1.2 * fadeIn, 1, 0.6);
      bigAt(t, WP);
      if (project(WP[0], WP[1], WP[2])) {
        const ch = clamp((t - WT.arrive) / (WT.split - WT.arrive)), pulse = 1 + 0.12 * ch * Math.sin(t * 22);
        const R = Math.max(3.5 * U0, 0.42 * PS) * (1 + 0.6 * ch * ch) * pulse, rays = R * (2.2 + 1.4 * ch);
        if (ch > 0) { // light streams in towards it
          for (let p = 0; p < 28; p++) {
            const ph = (t * 0.9 + p / 28) % 1, r = (1 - ph) * R * 4.2, an = p * 2.4 + ph * 2.6;
            rd.plot(PX + Math.cos(an) * r, PY + Math.sin(an) * r * 0.9, PZ + 0.04, p % 3 ? G('·') : G('*'), 255 * ph * ch, 232 * ph * ch, 170 * ph * ch);
          }
        }
        starHead(rd, PX, PY, PZ - 0.05, R, rays, t * 0.6 * ch, W_GOLD, 1.15 * fadeIn);
      }
    }
    if (t >= WT.split && t < WT.split + WT.burst) { // the burst: a flash and a ring of light rushing out
      const e = (t - WT.split) / WT.burst;
      if (project(wish.path[3][0], wish.path[3][1], wish.path[3][2])) {
        const x = PX, y = PY, d = PZ, R0 = Math.max(3.5 * U0, 0.42 * PS);
        starHead(rd, x, y, d, R0 * (1.7 + 1.5 * e), R0 * 6 * (1 - e), 0, W_GOLD, 1.4 * Math.pow(1 - e, 2));
        const r = R0 + U.ease.out(e) * 0.42 * H, n = Math.ceil((TAU * r) / (U0 * 1.1)), k = Math.pow(1 - e, 1.5);
        for (let i = 0; i < n; i++) {
          const an = (i / n) * TAU;
          rd.plot(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.85, d + 0.06, i % 4 ? G('·') : G('✦'), 255 * k, 236 * k, 190 * k);
        }
      }
    }
    // the small stars, and each one landing
    for (const s of wish.stars) {
      if (t < WT.split) break;
      const land = WT.split + s.dur, lt = t - land;
      if (lt < 0) {
        const at = (tt, o) => smallAt(s, tt, o);
        let n = 0;
        for (let j = 0; j < 32; j++) {
          const tj = Math.max(WT.split, t - j * 0.04);
          smallAt(s, tj, WP);
          if (!project(WP[0], WP[1], WP[2])) break;
          TRX[n] = PX; TRY[n] = PY; TRD[n] = PZ; n++;
          if (tj <= WT.split) break;
        }
        const k = clamp((t - WT.split) / 0.15);
        trail(rd, n, s.hot, s.col, 1.35 * k, 0.6, 2);
        dust(rd, at, t, WT.split, 0.035, s.col, 1.1 * k, s.i * 13 + 5, 0.35);
        smallAt(s, t, WP);
        if (project(WP[0], WP[1], WP[2])) {
          const R = Math.max(2.6 * U0, 0.26 * PS * s.sz);
          starHead(rd, PX, PY, PZ - 0.02, R, R * 2.6, t * 1.3 + s.ph, s.col, 1.25 * k);
        }
      }
      if (lt > -0.02 && lt < 0.9) { // it lands: a flash where it ends and a ring of light across the floor
        const e = Math.max(0, lt) / 0.9, gf = s.gf, k = Math.pow(1 - e, 2);
        const T = s.P[3];
        if (project(T[0], T[1], T[2])) {
          const R = Math.max(2.6 * U0, 0.26 * PS * s.sz);
          starHead(rd, PX, PY, PZ - 0.3, R * (1.4 + 2.5 * e), R * 4 * (1 - e), 0, s.col, 1.3 * k);
        }
        const rr = gf.w * 0.6 + U.ease.out(e) * 0.95 * gf.sc;
        for (let a = 0; a < TAU; a += 0.045 / Math.max(0.3, rr)) {
          if (!project(gf.cx + Math.cos(a) * rr, 0.01, gf.cz + Math.sin(a) * rr)) continue;
          rd.plot(PX, PY, PZ, (a * 7) % 1 < 0.2 ? G('✦') : G('·'), s.col[0] * k, s.col[1] * k, s.col[2] * k);
        }
      }
    }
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
    const p = tree.progress;
    const add = (y, c, g) => {
      const out = Math.random() < 0.4;
      const [hx, hy] = heartAt(Math.random() * TAU, out ? 1 : Math.sqrt(Math.random()) * 0.97);
      heart.parts.push({ sx: PX, sy: PY, hx, hy, d: Math.random() * 0.5 + (1 - y / TREE_H) * 0.35, c, out, g, hg: out ? G('♥') : U.pick(HEARTG), ph: rand(0, TAU), sp: rand(0.4, 1.3) });
    };
    for (const q of tree.pts) {
      if (q.bk > p || !project(q.x, q.y, q.z)) continue;
      const lum = shade(q.nx, q.ny, q.nz) * fog(PZ);
      add(q.y, [q.r * lum, q.g * lum, q.b * lum], q.cg || DENSE[6]);
    }
    // the ornaments and the garland fly into the heart too
    for (const o of tree.orns) if (o.bk <= p && project(o.x, o.y, o.z)) add(o.y, o.c.slice(), G('●'));
    tree.beads.forEach((d, i) => { if (i % 3 === 0 && d.bk <= p && project(d.x, d.y, d.z)) add(d.y, [255, 204, 112], G('•')); });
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

  /* ---------- photo mosaic: the photo builds up in glyphs, then a scan line reveals the real photo ----------
     timeline (seconds after begin):
       0.0–2.1  glyphs fly out of the heart burst and land as a coarse gold image (4×4 blocks)
       2.2–3.0  first ripple sharpens it to 2×2 blocks
       3.0–3.9  second ripple sharpens to full detail; colour bleeds in from gold to true colour
       reveal() a bright scan line wipes top → bottom, the real photo appears above it        */
  const mosaic = { cells: [], on: false, t: 0, alpha: 1, revealAt: -1, rect: null, ox: 0, oy: 0, tint: 'gold', wipeDur: 2.4 };
  const M_WIPE = 2.4;
  const glyphFor = (R, Gc, B) => {
    const L = (0.2126 * R + 0.7152 * Gc + 0.0722 * B) / 255;
    return PHOTO[Math.round(Math.pow(L, 0.75) * (PHOTO.length - 1))] || PHOTO[1];
  };
  const goldOf = (c, rose) => {
    const L = Math.min(1, ((0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255) * 1.15 + 0.08);
    return rose ? [246 * L, 162 * L, 236 * L] : [255 * L, 212 * L, 150 * L];
  };
  function mosaicBegin(rect, img, opts) {
    const rd = opts && opts.cw ? opts : RD;
    const o = opts && !opts.cw ? opts : {};
    const fast = o.fast ? 0.62 : 1;
    mosaic.cells = []; mosaic.t = 0; mosaic.alpha = 1; mosaic.on = true; mosaic.revealAt = -1;
    mosaic.rect = rect;
    mosaic.tint = o.tint || 'gold';
    mosaic.wipeDur = o.wipeDur || M_WIPE;
    mosaic.ox = o.ox != null ? o.ox : W / 2;
    mosaic.oy = o.oy != null ? o.oy : H * 0.5;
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
    const span = Math.max(1, (c1 - c0) + (r1 - r0));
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
          R = 240 * v; Gc = (mosaic.tint === 'rose' ? 165 : 200) * v; B = (mosaic.tint === 'rose' ? 230 : 130) * v;
        }
        const dd = Math.hypot(x - mx, (y - my) * 1.2) / maxD;
        const s = ((c - c0) + (r - r0)) / span; // diagonal ripple position 0..1
        mosaic.cells.push({
          x, y, lc: c - c0, lr: r - r0, c: [R, Gc, B], g: glyphFor(R, Gc, B),
          d: (dd * 1.25 + Math.random() * 0.25) * fast, // landing delay
          sx: rand(-1, 1), sy: rand(-1, 1),             // flight curve
          t2: (2.2 + s * 0.7 + Math.random() * 0.08) * fast, // switch to 2×2
          t1: (3.0 + s * 0.8 + Math.random() * 0.08) * fast, // switch to full detail
          tc: (2.9 + s * 0.9) * fast,                        // colour starts bleeding in
        });
      }
    }
    // block averages for the coarse (4×4) and medium (2×2) stages
    for (const B of [4, 2]) {
      const acc = new Map();
      for (const m of mosaic.cells) {
        const k = ((m.lr / B) | 0) * 100000 + ((m.lc / B) | 0);
        let a = acc.get(k);
        if (!a) acc.set(k, (a = [0, 0, 0, 0]));
        a[0] += m.c[0]; a[1] += m.c[1]; a[2] += m.c[2]; a[3]++;
      }
      for (const m of mosaic.cells) {
        const a = acc.get(((m.lr / B) | 0) * 100000 + ((m.lc / B) | 0));
        const col = [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
        m['c' + B] = col; m['g' + B] = glyphFor(col[0], col[1], col[2]);
      }
    }
  }
  function mosaicReveal() { if (mosaic.on && mosaic.revealAt < 0) mosaic.revealAt = mosaic.t; }
  function drawMosaic(rd) {
    if (!mosaic.on || mosaic.alpha <= 0.01) return;
    const t = mosaic.t, R = mosaic.rect, rose = mosaic.tint === 'rose', wipeDur = mosaic.wipeDur || M_WIPE;
    let lineY = -1e9;
    if (mosaic.revealAt >= 0) {
      const w = U.ease.inOut(clamp((t - mosaic.revealAt) / wipeDur, 0, 1));
      lineY = R.y + w * R.h;
      if (t - mosaic.revealAt > wipeDur + 0.4) { mosaic.on = false; return; }
    }
    const band = rd.ch * 2.2;
    for (const m of mosaic.cells) {
      const lt = t - m.d;
      if (lt < 0) continue;
      let g, col, k = 1.15, x = m.x, y = m.y, z = 1;
      if (lt < 0.7) {
        // in flight from the heart burst, scrambling
        const f = U.ease.out(lt / 0.7), bend = (1 - f) * 120;
        x = lerp(mosaic.ox, m.x, f) + m.sx * bend;
        y = lerp(mosaic.oy, m.y, f) + m.sy * bend;
        g = CODE[(Math.random() * CODE.length) | 0];
        const gc = goldOf(m.c4, rose);
        col = [lerp(255, gc[0], f), lerp(rose ? 215 : 245, gc[1], f), lerp(rose ? 245 : 215, gc[2], f)];
        k = 0.5 + f * 0.9; z = 0.9;
      } else {
        // which level of detail, with a short scramble flash on each switch
        let src, gl, flash = 0;
        if (t < m.t2) { src = m.c4; gl = m.g4; }
        else if (t < m.t1) { src = m.c2; gl = m.g2; flash = t - m.t2; }
        else { src = m.c; gl = m.g; flash = t - m.t1; }
        const sat = clamp((t - m.tc) / 1.1, 0, 1);
        const gc = goldOf(src, rose);
        col = [lerp(gc[0], src[0], sat), lerp(gc[1], src[1], sat), lerp(gc[2], src[2], sat)];
        g = gl;
        if (flash > 0 && flash < 0.14) { g = CODE[(Math.random() * CODE.length) | 0]; k = 1.6; }
        if (lt < 0.9) k *= 1 + (0.9 - lt) * 2.5; // landing sparkle
      }
      // the reveal: cells above the scan line give way to the real photo, a hot band rides the line
      if (lineY > -1e8) {
        const dy = y - lineY;
        if (dy < 0) { k *= Math.max(0, 1 + dy / (rd.ch * 1.5)); if (k <= 0.01) continue; }
        else if (dy < band) {
          const h = 1 - dy / band;
          col = [lerp(col[0], 255, h), lerp(col[1], rose ? 198 : 236, h), lerp(col[2], rose ? 240 : 190, h)];
          k *= 1 + h * 1.4;
          if (h > 0.55) g = CODE[(Math.random() * CODE.length) | 0];
        }
      }
      k *= mosaic.alpha;
      rd.plot(x, y, z, g, col[0] * k, col[1] * k, col[2] * k);
    }
  }

  /* ---------- floating hearts (the secret message) ---------- */
  const hearts = { list: [], ambient: 0, acc: 0 };
  function emitHearts(n, slow) {
    for (let i = 0; i < n; i++) {
      const side = slow && Math.random() < 0.72;
      const x = side ? (Math.random() < 0.5 ? rand(0.03, 0.22) : rand(0.78, 0.97)) * W : rand(0.05, 0.95) * W;
      hearts.list.push({
        x, y: H + rand(0, slow ? 40 : H * 0.6),
        vy: slow ? rand(18, 42) : rand(50, 140),
        ph: rand(0, TAU), life: 0, max: slow ? rand(8, 13) : rand(5, 8),
        lav: Math.random() < 0.45, sp: slow && Math.random() < 0.22,
        z: slow ? 1.4 : 0.3,
      });
    }
  }
  function drawHearts(rd, dt) {
    if (hearts.ambient > 0.01 && hearts.list.length < 48) {
      hearts.acc += dt * 3.2 * hearts.ambient;
      while (hearts.acc >= 1) { hearts.acc -= 1; emitHearts(1, true); }
    }
    const L = hearts.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const h = L[i];
      h.life += dt; h.y -= h.vy * dt; h.x += Math.sin(time * 1.3 + h.ph) * 18 * dt;
      if (h.life > h.max || h.y < -20) { L.splice(i, 1); continue; }
      const k = Math.min(1, h.life * 0.8) * Math.min(1, (h.max - h.life) * 0.7);
      const gl = h.sp ? G('✦') : G('♥');
      const r = h.lav ? 196 : 255, g = h.lav ? 148 : 132, b = h.lav ? 255 : 178;
      rd.plot(h.x, h.y, h.z || 0.3, gl, r * k, g * k, b * k);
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
    const dk = dream.k;
    for (const s of stars) {
      const tw = s.b * (0.55 + 0.45 * Math.sin(time * s.sp + s.ph));
      const sr = lerp(200 + 40 * s.tint, 245, dk * 0.55);
      const sg = lerp(210 + 30 * s.tint, 175 + 40 * s.tint, dk * 0.55);
      rd.plotCell(s.c, s.r, 1e6, s.g, sr * tw, sg * tw, 255 * tw);
    }
  }
  const shoot = { t: -1, next: 7, x: 0, y: 0, vx: 0, vy: 0 };
  function drawShootingStar(rd, dt) {
    if (wish.on) return; // not while the wish's own star is in the sky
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
  // Portrait phones (css/style.css, max-width 700px): the chapter rail sits just above the bottom bar and
  // glyph titles take two lines across the top quarter, so the scene is drawn smaller and higher: the finished
  // tree (at HOME it reaches FIT_UP·f above the view centre, star included, and FIT_DOWN·f below) is fitted
  // between the title and the rail. cam.lift shifts every camera view (gifts, pets, the build) the same way.
  const FIT_UP = 0.22, FIT_DOWN = 0.245;
  function resize(w, h, rd) {
    W = w; H = h; RD = rd;
    cam.cx = W / 2;
    cam.f = Math.min(1.25 * H, 2.3 * W);
    cam.lift = 0;
    if (W <= 700 && H > W) {
      const top = 0.27 * H;          // below a two-line title (text.js centres it at 0.158·H) and the star's rays
      const bottom = 0.89 * H - 100; // above the rail: bottom bar 11vh + 58 px + 36 px chips + a small gap
      const span = FIT_UP + FIT_DOWN;
      const f = Math.min(1.95 * W, cam.f, (bottom - top) / span);
      const cy = top + f * FIT_UP + Math.max(0, bottom - top - f * span) / 2;
      cam.f = f;
      cam.lift = HOME.cyF - cy / H;
    }
    buildStars(rd);
  }
  function setHand(c) { hand.vis = c.vis; hand.x = c.x; hand.y = c.y; }
  function drag(dx) { cam.yaw += dx * 0.006; if (cam.focusYaw != null) cam.focusYaw += dx * 0.006; }

  function update(dt, t) {
    time = t;
    if (tree.cine > 0) {
      // the Tree chapter's build: the camera dives to the seed, then rises with the tree
      const c = camAt(tree.progress), w = clamp(tree.cine);
      cam.dist = lerp(HOME.dist, c[0], w); cam.ty = lerp(HOME.ty, c[1], w);
      cam.pitch = lerp(HOME.pitch, c[2], w); cam.cyF = lerp(HOME.cyF, c[3], w);
      if (tree.progress < 1 && settings.autoRotate) cam.yaw += dt * 0.32 * Math.sin(Math.PI * tree.progress) * w; // and circles faster
    }
    updateWish(dt); // the wish drives the camera while it plays
    if (cam.focusYaw != null) cam.yaw += (cam.focusYaw - cam.yaw) * (1 - Math.exp(-dt * 2.4));
    else if (cam.auto && settings.autoRotate) cam.yaw += cam.autoSpeed * lerp(1, 0.2, dream.k) * dt;
    const ht = hand.vis ? (hand.x - 0.5) * 2.4 * (cam.focusYaw != null ? 0.25 : 1) : 0;
    cam.handYaw += (ht - cam.handYaw) * (1 - Math.exp(-dt * 3));
    const yaw = cam.yaw + cam.handYaw;
    cam.cY = Math.cos(yaw); cam.sY = Math.sin(yaw);
    cam.cP = Math.cos(cam.pitch); cam.sP = Math.sin(cam.pitch);
    cam.cy = H * (cam.cyF - cam.lift);
    tree.glow = Math.max(0, tree.glow - dt * 0.8);
    updateSnow(dt);
    updateGifts(dt);
    if (heart.on) heart.t += dt;
    if (mosaic.on) mosaic.t += dt;
  }

  let lastT = 0;
  function draw(rd, t) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    DIM = 1 - 0.7 * spot.k;
    drawStars(rd);
    drawShootingStar(rd, dt);
    drawFloor(rd);
    drawSeed(rd);
    drawTree(rd);
    drawGrowth(rd);
    drawOrnaments(rd);
    drawGarland(rd);
    drawLights(rd);
    drawStar(rd);
    drawGifts(rd);
    drawWish(rd);
    drawSnow(rd);
    drawHeart(rd);
    drawMosaic(rd);
    drawHearts(rd, dt);
  }

  function reset() {
    tree.progress = 0; tree.alpha = 1; tree.glow = 0; tree.cine = 0;
    star.on = 0; star.alpha = 1;
    lights.progress = 0; lights.alpha = 1;
    snow.amount = 0; snow.accum = 0; snow.alpha = 1; snow.speed = 1;
    dream.k = 0;
    wish.on = false;
    gifts.alpha = 1; gifts.focus = -1; gifts.freeze = false; spot.k = 0;
    gifts.list.forEach((g) => { g.shown = false; g.drop = 1; g.glow = 0; g.rt = -1; g.plan = null; g.ci = 0; g.settle = 0; });
    heart.on = false; heart.parts = [];
    mosaic.on = false; mosaic.cells = [];
    hearts.list = []; hearts.ambient = 0; hearts.acc = 0;
    floor.reveal = 0; floor.alpha = 1;
    seed.alpha = 1;
    Object.assign(cam, HOME, { auto: true, focusYaw: null });
  }

  function init(members, opts = {}, pets = []) {
    settings.autoRotate = opts.autoRotate !== false;
    buildTree(); buildFloor(); buildLights(); buildSnow(); buildGifts(members || [], pets || []);
  }

  return {
    TREE_H, HOME, cam, floor, seed, tree, star, lights, snow, dream, gifts, spot, build: B,
    heart: { begin: heartBegin, burst: () => { heart.burstAt = heart.t; }, reset: () => { heart.on = false; heart.parts = []; } },
    mosaic: Object.assign(mosaic, { begin: mosaicBegin, reveal: mosaicReveal, stop: () => { mosaic.on = false; mosaic.cells = []; } }),
    hearts: Object.assign(hearts, { emit: emitHearts }),
    wish: { start: wishStart, finish: wishFinish, get on() { return wish.on; } },
    flash: () => { tree.glow = 1; },
    init, resize, update, draw, reset, setHand, drag, focusGift, dropGift,
    openGift, giftClock, giftSeek, frameGift, settleGift, openAllGifts, showGiftAt, warmGifts,
  };
})();
