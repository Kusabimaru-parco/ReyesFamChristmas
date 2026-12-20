/* =========================================================
   main.js — boot, the animation loop, and all the inputs
   (mouse / touch / keyboard fallbacks for when there is no
   camera, plus the hand cursor drawn over the scene)
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);
  const scene = $('scene'), ui = $('ui'), uctx = ui.getContext('2d'), sbCv = $('storybookBg');
  const rd = new Glyphs.Renderer(scene);
  StorybookBg.attach(sbCv);
  let W = 0, H = 0, dpr = 1;

  function resize() {
    // a hidden tab / pane can report 0×0 at load — fall back to something sane
    W = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
    H = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 450);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    rd.resize(W, H, dpr);
    ui.width = Math.round(W * dpr);
    ui.height = Math.round(H * dpr);
    StorybookBg.resize(W, H, dpr);
    World.resize(W, H, rd);
    Titles.attach(rd);
    Titles.relayout();
    Director.relayout();
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });

  // film grain texture (generated, no image file needed)
  (function grain() {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d'), img = x.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
  })();

  resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { rd.buildAtlas(); Titles.relayout(); });

  /* ---------------- hand cursor ---------------- */
  function drawUI() {
    uctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    uctx.clearRect(0, 0, W, H);
    const st = Hands.state, c = st.cursor;
    if (!c.vis) return;
    const x = c.x * W, y = c.y * H;
    uctx.lineWidth = 1.2;
    uctx.strokeStyle = 'rgba(255,255,255,.35)';
    uctx.beginPath(); uctx.arc(x, y, 20, 0, U.TAU); uctx.stroke();
    uctx.fillStyle = 'rgba(255,255,255,.85)';
    uctx.beginPath(); uctx.arc(x, y, 2.5, 0, U.TAU); uctx.fill();
    if (st.progress > 0) {
      uctx.strokeStyle = '#f3d58a';
      uctx.lineWidth = 3;
      uctx.beginPath(); uctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + U.TAU * st.progress); uctx.stroke();
      uctx.font = '20px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
      uctx.textAlign = 'center';
      uctx.fillText(Director.EMOJI[st.cand] || '', x, y - 32);
    }
  }

  /* ---------------- loop ---------------- */
  let last = performance.now(), time = 0, frames = 0, fpsT = 0, fps = 0;
  const dbg = $('debug');
  function frame(now) {
    const dtMs = Math.min(100, now - last);
    last = now;
    const dt = dtMs / 1000;
    time += dt;
    Timers.update(dtMs);
    Tween.update(dtMs);
    Hands.tick(now);
    StorybookBg.update(dt);
    const fullSb = StorybookBg.active && StorybookBg.S.alpha >= 0.998;
    if (!fullSb) {
      World.setHand(Hands.state.cursor);
      World.update(dt, time);
      Titles.update(dt);
      rd.clear();
      World.draw(rd, time);
      Titles.draw(rd, time);
      rd.render();
      drawUI();
    } else {
      uctx.clearRect(0, 0, ui.width, ui.height);
    }
    if (StorybookBg.active) StorybookBg.draw();
    else if (sbCv && sbCv.width) sbCv.getContext('2d').clearRect(0, 0, sbCv.width, sbCv.height);
    frames++;
    fpsT += dtMs;
    if (fpsT >= 500) {
      fps = Math.round((frames * 1000) / fpsT);
      frames = 0;
      fpsT = 0;
      if (dbg.classList.contains('show')) {
        const st = Hands.state;
        dbg.textContent = `fps ${fps}   cells ${rd.count} / ${rd.cols}x${rd.rows}\nmode ${Director.S.mode}${Director.S.busy ? ' (busy)' : ''}   done ${[...Director.S.done].join(',') || '-'}\ncamera ${st.status}   hands ${st.handCount}\nseen ${st.labels || '-'}\ngesture ${st.raw || '-'}   hold ${Math.round(st.progress * 100)}%`;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  Director.init().then(() => {
    const p = new URLSearchParams(location.search);
    if (p.has('debug')) dbg.classList.add('show');
    if (p.has('build')) Director.previewBuild(Number(p.get('build')) || 0);
    else if (p.has('gift')) Director.previewGift(Number(p.get('gift')) || 0, !p.has('at') ? null : p.get('at') === 'end' ? Infinity : Number(p.get('at')) || 0);
    else if (p.has('wish')) Director.previewWish(Number(p.get('wish')) || 0);
    else if (p.has('secret')) Director.previewSecret(p.get('secret') || 'prompt');
    else if (p.get('scene')) Director.jumpTo(p.get('scene'));
  });

  /* ---------------- buttons ---------------- */
  $('btnBegin').addEventListener('click', () => Director.begin(true));
  $('btnNoCam').addEventListener('click', () => Director.begin(false));
  const soundBtn = $('btnSound');
  function toggleSound() {
    Sound.setMuted(!Sound.muted);
    soundBtn.classList.toggle('off', Sound.muted);
  }
  soundBtn.addEventListener('click', toggleSound);
  function toggleFull() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen && document.exitFullscreen();
  }
  $('btnFull').addEventListener('click', toggleFull);
  const help = $('help');
  const toggleHelp = (show) => help.classList.toggle('show', show != null ? show : !help.classList.contains('show'));
  $('btnHelp').addEventListener('click', () => toggleHelp());
  $('btnHelpClose').addEventListener('click', () => toggleHelp(false));
  help.addEventListener('click', (e) => { if (e.target === help) toggleHelp(false); });

  /* ---------------- tap & drag ---------------- */
  let down = null;
  scene.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0 };
    try { scene.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  scene.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    down.lx = e.clientX;
    down.ly = e.clientY;
    down.moved += Math.abs(dx) + Math.abs(dy);
    if (down.moved > 8) World.drag(dx);
  });
  scene.addEventListener('pointerup', () => {
    if (down && down.moved <= 8) Director.next();
    down = null;
  });
  scene.addEventListener('pointercancel', () => { down = null; });

  /* ---------------- keyboard ---------------- */
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const inField = e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (inField) {
      if (k === 'Escape') { e.preventDefault(); Director.onEscape(); }
      return;
    }
    if (Director.mode === 'intro') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); Director.begin(true); }
      return;
    }
    if (k === 'Escape') {
      if (help.classList.contains('show')) toggleHelp(false);
      else Director.onEscape();
      return;
    }
    if (Director.S.promptOpen) return;
    if (Director.mode === 'secret') {
      const onBook = Director.S.secretView === 'book';
      const onBtn = e.target && /^(BUTTON|A)$/.test(e.target.tagName);
      if (onBook && (k === 'ArrowRight' || (!onBtn && (k === ' ' || k === 'Enter')))) { e.preventDefault(); Director.next(); }
      else if (onBook && k === 'ArrowLeft') { e.preventDefault(); Director.prevSecret(); }
      else if (k === 'm' || k === 'M') toggleSound();
      else if (k === 'f' || k === 'F') toggleFull();
      else if (k === 'h' || k === 'H' || k === '?') toggleHelp();
      else if (k === 'd' || k === 'D') dbg.classList.toggle('show');
      return;
    }
    if (k === 'ArrowRight' || k === ' ' || k === 'Enter') { e.preventDefault(); Director.next(); }
    else if (/^[1-9]$/.test(k)) Director.playIndex(Number(k) - 1);
    else if (k === 'l' || k === 'L') Director.trigger('secret');
    else if (k === 'r' || k === 'R') Director.reset();
    else if (k === 'm' || k === 'M') toggleSound();
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'h' || k === 'H' || k === '?') toggleHelp();
    else if (k === 'd' || k === 'D') dbg.classList.toggle('show');
    else if (k === 'c' || k === 'C') $('cam').classList.toggle('hidden');
  });
})();
