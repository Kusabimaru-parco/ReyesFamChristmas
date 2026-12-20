/* =========================================================
   storybook.js — Warm Candlelit Desk, Soft Bokeh & Floating Petals
   Backdrop for Charl's Romantic Storybook Letter
   ========================================================= */
const StorybookBg = (() => {
  let cv = null, ctx = null;
  let W = 1, H = 1, dpr = 1;
  const S = { active: false, alpha: 0, time: 0 };

  const bokeh = [];
  const petals = [];
  const sparkles = [];

  function initPools() {
    bokeh.length = 0;
    for (let i = 0; i < 26; i++) {
      bokeh.push({
        x: Math.random(),
        y: Math.random(),
        r: 26 + Math.random() * 68,
        vx: (Math.random() - 0.5) * 0.012,
        vy: -0.008 - Math.random() * 0.014,
        ph: Math.random() * 6.28,
        rose: Math.random() < 0.45,
      });
    }
    petals.length = 0;
    for (let i = 0; i < 28; i++) {
      petals.push({
        x: Math.random(),
        y: Math.random(),
        sz: 5 + Math.random() * 7.5,
        vx: 0.012 + Math.random() * 0.022,
        vy: 0.018 + Math.random() * 0.026,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 1.3,
        flip: Math.random() * 6.28,
        vf: 1.1 + Math.random() * 1.5,
        tint: Math.random(),
      });
    }
    sparkles.length = 0;
    for (let i = 0; i < 42; i++) {
      sparkles.push({
        x: Math.random(),
        y: Math.random(),
        sz: 1.0 + Math.random() * 2.0,
        vy: -0.008 - Math.random() * 0.015,
        ph: Math.random() * 6.28,
      });
    }
  }

  function attach(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    initPools();
  }

  function resize(w, h, ratio) {
    W = Math.max(1, w);
    H = Math.max(1, h);
    dpr = Math.min(ratio || 1, 2);
    if (cv) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
  }

  function open(instant = false) {
    S.active = true;
    if (instant) {
      S.alpha = 1;
    } else {
      S.alpha = 0;
      Tween.to(S, { alpha: 1 }, 650, U.ease.inOut);
    }
  }

  function close(instant = false) {
    if (instant) {
      S.active = false;
      S.alpha = 0;
      return Promise.resolve();
    }
    return Tween.to(S, { alpha: 0 }, 650, U.ease.inOut).then(() => {
      if (S.alpha <= 0.02) S.active = false;
    });
  }

  function update(dt) {
    if (!S.active) return;
    S.time += dt;

    for (const b of bokeh) {
      b.x += (b.vx + Math.sin(S.time * 0.5 + b.ph) * 0.005) * dt;
      b.y += b.vy * dt;
      if (b.y < -0.15) { b.y = 1.15; b.x = Math.random(); }
      if (b.x < -0.15) b.x = 1.15;
      if (b.x > 1.15) b.x = -0.15;
    }
    for (const p of petals) {
      p.x += (p.vx + Math.sin(S.time * 1.1 + p.flip) * 0.012) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      if (p.y > 1.08 || p.x > 1.08) {
        p.y = -0.06;
        p.x = Math.random() * 0.85;
      }
    }
    for (const s of sparkles) {
      s.y += s.vy * dt;
      if (s.y < -0.04) { s.y = 1.04; s.x = Math.random(); }
    }
  }

  function draw() {
    if (!S.active || !ctx || S.alpha <= 0.005) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = S.alpha;

    // Warm velvety rosewood & candlelit evening gradient (completely hides the dark ASCII tree)
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.1, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.68);
    bg.addColorStop(0, '#362126');
    bg.addColorStop(0.52, '#23151a');
    bg.addColorStop(1, '#120b0e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft glowing candlelight bokeh circles
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const b of bokeh) {
      const pulse = 0.7 + 0.3 * Math.sin(S.time * 1.2 + b.ph);
      const x = b.x * W, y = b.y * H;
      const g = ctx.createRadialGradient(x, y, 2, x, y, b.r);
      if (b.rose) {
        g.addColorStop(0, `rgba(245, 168, 178, ${0.11 * pulse})`);
        g.addColorStop(1, 'rgba(245, 168, 178, 0)');
      } else {
        g.addColorStop(0, `rgba(248, 206, 142, ${0.13 * pulse})`);
        g.addColorStop(1, 'rgba(248, 206, 142, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Twinkling warm stardust motes
    for (const s of sparkles) {
      const tw = 0.3 + 0.7 * Math.max(0, Math.sin(S.time * 2.1 + s.ph));
      ctx.fillStyle = `rgba(255, 228, 185, ${tw * 0.55})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.sz, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gently drifting blush rose petals around the storybook edges
    for (const p of petals) {
      const x = p.x * W, y = p.y * H;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.38 + 0.62 * Math.abs(Math.cos(p.flip)));
      ctx.fillStyle = p.tint > 0.5 ? 'rgba(238, 176, 182, .46)' : 'rgba(246, 208, 188, .42)';
      ctx.beginPath();
      ctx.moveTo(0, -p.sz);
      ctx.bezierCurveTo(p.sz * 0.9, -p.sz * 0.6, p.sz * 0.8, p.sz * 0.8, 0, p.sz);
      ctx.bezierCurveTo(-p.sz * 0.8, p.sz * 0.8, -p.sz * 0.9, -p.sz * 0.6, 0, -p.sz);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    S,
    attach,
    resize,
    open,
    close,
    update,
    draw,
    get active() { return S.active; },
  };
})();
