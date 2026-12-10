/* =========================================================
   director.js — the story

   Turns gestures (or taps / keys) into chapters, and runs each
   chapter as a little timed script: move the camera, build the
   effect, show the title, then the subtitle.
   The words themselves live in content.js.
   ========================================================= */
const Photo = { img: null, aspect: 4 / 3, url: '', real: false };

const Director = (() => {
  const C = window.GIFT;
  const SET = Object.assign({ music: true, volume: 0.7, holdMs: 600, cardSeconds: 6, autoRotate: true }, C.settings || {});
  const EMOJI = { open: '✋', point: '☝️', victory: '✌️', thumb: '👍', two_open: '🙌', heart: '🫶', love: '🤟', fist: '✊' };
  const NAMES = { open: 'Open hand', point: 'Point up', victory: 'Peace sign', thumb: 'Thumbs up', two_open: 'Both hands open', heart: 'Heart with both hands', love: 'I-love-you sign', fist: 'Fist' };
  const S = { mode: 'intro', busy: false, runId: 0, done: new Set(), skipFn: null, camera: false };
  const $ = (id) => document.getElementById(id);
  const secretOn = () => !!(C.secret && C.secret.enabled);

  class Cancel extends Error {}

  // a "run" lets a chapter wait, be skipped (→ / tap), or be cancelled (R / a new chapter)
  function runner() {
    const id = ++S.runId;
    const ok = () => id === S.runId;
    return {
      ok,
      async step(p) { await p; if (!ok()) throw new Cancel(); },
      wait(ms) {
        return new Promise((res, rej) => {
          let fin = false, cancelTimer = null;
          const done = () => {
            if (fin) return;
            fin = true;
            if (cancelTimer) cancelTimer();
            if (S.skipFn === done) S.skipFn = null;
            if (ok()) res(); else rej(new Cancel());
          };
          cancelTimer = Timers.after(ms, done);
          S.skipFn = done;
        });
      },
    };
  }

  const readMs = (text) => U.clamp(1800 + String(text || '').split(/\s+/).length * 260, 3000, 9000);
  const chapter = (id) => C.chapters.find((c) => c.id === id);
  const byGesture = (g) => C.chapters.find((c) => c.gesture === g);
  const nextChapter = () => C.chapters.find((c) => !S.done.has(c.id));

  function clearText() {
    Titles.hide();
    Say.hideCaption();
    Say.hideRole();
  }

  async function say(run, ch) {
    if (ch.title) Titles.show(ch.title);
    await run.wait(ch.title ? 900 : 200);
    if (ch.line) Say.caption(ch.line);
    await run.wait(readMs(ch.line));
  }

  // The tree builds itself while tree.progress runs 0 → 1 (all stages in world.js):
  // seed → stem of light → branches unfold → needles decode → ornaments → garland → shimmer.
  // The full build (the Tree chapter) also flies the camera along (tree.cine); the quick
  // build, used when another chapter comes first, keeps the camera still.
  const BUILD_MS = 9000;
  async function growTree(run, quick) {
    Tween.to(World.seed, { alpha: 0 }, quick ? 600 : 1100);
    if (World.floor.reveal < 1) Tween.to(World.floor, { reveal: 1 }, 1400, U.ease.out);
    World.tree.cine = quick ? 0 : 1;
    const B = World.build, cue = (p, fn) => Timers.after(BUILD_MS * p, () => { if (run.ok()) fn(); });
    if (quick) Sound.whoosh(1);
    else {
      Sound.whoosh(1.7);                             // the seed bursts and a stem of light shoots up
      cue(B.stem[1], () => Sound.chime());           // it reaches the top
      cue(B.tier(2), () => Sound.whoosh(3.2));       // the branches unfold, tier by tier
      cue(B.orn[0], () => Sound.arp());              // ornaments pop on
      cue(B.shimmer[0], () => Sound.sparkle());      // a shimmer runs up the tree
    }
    try {
      await run.step(Tween.to(World.tree, { progress: 1 }, quick ? 1800 : BUILD_MS, U.ease.linear));
    } finally {
      World.tree.cine = 0;
    }
    World.flash();
    Sound.sparkle();
  }

  // wait until gift i's opening reaches moment t (a tap skips straight there)
  async function until(run, i, t) {
    const left = t - World.giftClock(i);
    if (left > 0.03) await run.wait(left * 1000);
    World.giftSeek(i, t);
  }

  // what shows under the message once the present is out: the line about the present (gift.label), then the giftline
  const afterLines = (m) => [(m.gift || {}).label, m.giftline].map((x) => String(x || '').trim()).filter(Boolean);

  // One gift (already under the tree: the wish brought it): the camera goes to it, the name and role
  // appear, then the message (line). It opens (world.js), the present comes out (models.js), and the
  // giftline appears under the message; both stay until the next gift.
  async function giftReveal(run, i, m) {
    clearText();
    World.focusGift(i);
    await run.wait(1300);
    if (!World.gifts.list[i].shown) { // (only if the wish was skipped past it somehow)
      World.dropGift(i);
      Sound.drop();
      await run.wait(650);
    }
    Titles.show(String(m.name || '').toUpperCase(), { color: m.color, maxH: 0.085 });
    Sound.sparkle();
    await run.wait(700);
    if (m.role) Say.role(m.role);
    await run.wait(900);
    const after = afterLines(m);
    if (m.line) {
      Say.caption(m.line, after[after.length - 1]);
      await run.wait(U.clamp(readMs(m.line) * 0.45, 1600, 3200));
    }
    const R = World.openGift(i);
    Tween.to(World.spot, { k: 1 }, 1200);
    // the camera moves in: to the box and the sign on its spring first if it has a tease, then up to the present
    World.frameGift(i, 2200, R.jack ? 'jack' : R.model ? '' : 'box');
    for (let b = 0; b < R.beats.length; b++) {
      await until(run, i, R.beats[b]);
      if (R.jack && b === R.jack - 1 && R.model) World.frameGift(i, 2000);
    }
    const show = m.line ? (x) => Say.sub(x) : (x) => Say.caption(x);
    for (let k = 0; k < after.length; k++) {
      show(after[k]);
      if (k < after.length - 1) await run.wait(U.clamp(readMs(after[k]), 2600, 4200));
    }
    const last = after[after.length - 1];
    await run.wait(last ? Math.max(SET.cardSeconds * 1000, readMs(last)) : 2600);
    World.settleGift(i);
    Tween.to(World.spot, { k: 0 }, 1200);
  }
  const giftPeople = () => [...(C.members || []), ...(C.pets || [])]; // family first, then the dogs' little gifts

  function finaleLayout() {
    const W = innerWidth, H = innerHeight;
    const top = H * 0.33, bottom = H * 0.77;
    const maxH = bottom - top, maxW = W * 0.86;
    let h = maxH, w = h * Photo.aspect;
    if (w > maxW) { w = maxW; h = w / Photo.aspect; }
    const x = (W - w) / 2, y = top + (maxH - h) / 2;
    return { x, y, w, h, titleY: 0.165, famTop: H * 0.225, sigTop: y + h + H * 0.012 };
  }

  /* ---------------- the chapters ---------------- */
  const SCRIPTS = {
    async tree(run, ch) {
      clearText();
      Sound.chime();
      if (World.tree.progress < 1) await growTree(run, false);
      await say(run, ch);
    },

    async star(run, ch) {
      clearText();
      Sound.whoosh(0.8);
      await run.step(Tween.to(World.star, { on: 1 }, 1300, U.ease.outBack));
      Sound.chime();
      World.flash();
      await say(run, ch);
    },

    async lights(run, ch) {
      clearText();
      Sound.arp();
      World.lights.alpha = 1;
      await run.step(Tween.to(World.lights, { progress: 1 }, 3400, U.ease.inOut));
      Sound.sparkle();
      await say(run, ch);
    },

    async snow(run, ch) {
      clearText();
      Sound.whoosh(2);
      World.snow.alpha = 1;
      Tween.to(World.snow, { amount: 1 }, 3000, U.ease.out);
      await run.wait(1200);
      await say(run, ch);
    },

    async gifts(run, ch) {
      clearText();
      World.cam.auto = false;
      // the wish: a falling star crosses the sky and bursts into one small star per gift; each lands as its gift
      try { await run.wait(World.wish.start() * 1000); } catch (e) { World.wish.finish(false); throw e; }
      World.wish.finish();
      World.warmGifts(); // build the presents now, while the title shows
      Sound.chime();
      if (ch.title) Titles.show(ch.title);
      await run.wait(800);
      if (ch.line) Say.caption(ch.line);
      await run.wait(2800);
      const M = giftPeople();
      for (let i = 0; i < M.length; i++) await giftReveal(run, i, M[i]);
      clearText();
      World.focusGift(-1);
      World.cam.auto = true;
      await run.wait(1200);
    },

    async heart(run) {
      const F = C.finale || {};
      clearText();
      S.mode = 'finale';
      World.cam.auto = false;
      World.focusGift(-1);
      Sound.swell();
      await run.wait(300);
      World.heart.begin();
      await run.wait(2300);
      Sound.thump();
      await run.wait(560);
      Sound.thump();
      await run.wait(800);
      const L = finaleLayout();
      World.heart.burst();
      Sound.whoosh(1.4);
      Sound.sparkle();
      World.mosaic.begin(L, Photo.img);
      await run.wait(900);
      Titles.show(F.title || 'THANK YOU', { y: L.titleY, maxH: 0.085 });
      await run.wait(1400);
      Say.family(F.family || C.family, L.famTop);
      // the glyph picture keeps building up (coarse → sharp, gold → colour) …
      await run.wait(400);
      Sound.arp();
      await run.wait(2700);
      // … then a scan line wipes down and the real photo appears behind it
      Say.photo(L);
      World.mosaic.reveal();
      Sound.sparkle();
      await run.wait(2400);
      Say.signature(F.signature || `— from ${C.from}`, L.sigTop);
      Sound.chime();
      await run.wait(2800);
      if (F.line) Say.fine(F.line);
      await run.wait(1200);
    },

    async secret(run) {
      const s = C.secret;
      clearText();
      World.hearts.emit(70);
      Sound.sparkle();
      Titles.show(s.title, { color: '#ff8fb1' });
      await run.wait(900);
      Say.caption(s.line);
      await run.wait(readMs(s.line) + 1200);
    },
  };

  async function leaveFinale(run) {
    Say.clearFinale();
    Titles.hide();
    Say.hideCaption();
    World.mosaic.stop();
    World.heart.reset();
    S.mode = 'play';
    World.tree.progress = 0;
    World.tree.alpha = 1;
    for (const sys of [World.lights, World.star, World.gifts, World.floor, World.snow]) Tween.to(sys, { alpha: 1 }, 1500);
    World.cam.auto = true;
    World.focusGift(-1);
    await run.wait(500);
  }

  async function trigger(id) {
    if (S.mode === 'intro' || S.busy) return false;
    if (id !== 'secret' && !SCRIPTS[id]) return false;
    if (id === 'secret' && !secretOn()) return false;
    S.busy = true;
    updateUI();
    const run = runner();
    try {
      if (S.mode === 'finale') await leaveFinale(run);
      if (id !== 'tree' && World.tree.progress < 1) await growTree(run, true);
      await SCRIPTS[id](run, chapter(id) || {});
      if (id !== 'secret') S.done.add(id);
    } catch (e) {
      if (!(e instanceof Cancel)) console.error(e);
    } finally {
      if (run.ok()) { S.busy = false; updateUI(); }
    }
    return true;
  }

  /* ---------------- input ---------------- */
  function acceptMs(g) {
    if (S.mode === 'intro' || S.busy) return 0;
    if (S.mode === 'finale') return g === 'open' ? SET.holdMs : 0;
    const ch = byGesture(g);
    if (ch) return S.done.has(ch.id) ? SET.holdMs * 2 : SET.holdMs;
    if (secretOn() && g === C.secret.gesture) return SET.holdMs * 1.5;
    return 0;
  }
  function onGesture(g) {
    if (S.mode === 'finale') { if (g === 'open') trigger('tree'); return; }
    const ch = byGesture(g);
    if (ch) trigger(ch.id);
    else if (secretOn() && g === C.secret.gesture) trigger('secret');
  }

  // tap / → : skip the current pause, or play the next chapter
  function next() {
    if (S.mode === 'intro') return;
    if (S.busy) { if (S.skipFn) S.skipFn(); return; }
    if (S.mode === 'finale') { trigger('tree'); return; }
    const n = nextChapter();
    trigger(n ? n.id : 'heart');
  }
  function playIndex(i) {
    const ch = C.chapters[i];
    if (ch) trigger(ch.id);
  }

  function reset() {
    S.runId++;
    S.busy = false;
    S.skipFn = null;
    Tween.killAll();
    Titles.clear();
    Say.clearAll();
    World.reset();
    S.done.clear();
    if (S.mode !== 'intro') S.mode = 'play';
    Tween.to(World.floor, { reveal: 1 }, 1400, U.ease.out);
    updateUI();
  }

  /* ---------------- UI ---------------- */
  function toast(text, ms = 5000) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), ms);
  }
  function camStatus(text) {
    $('cam').querySelector('.status').textContent = text || '';
  }

  function updateUI() {
    const n = nextChapter();
    document.querySelectorAll('#rail .chip').forEach((el) => {
      const id = el.dataset.id;
      el.classList.toggle('done', S.done.has(id));
      el.classList.toggle('next', !S.busy && S.mode === 'play' && !!n && n.id === id);
    });
    let txt = '';
    if (!S.busy && S.mode === 'play') {
      if (n) txt = S.camera ? `${EMOJI[n.gesture] || '✦'}  ${n.hint || ''}` : `Tap or press →  ·  ${n.label || n.id}`;
      else txt = S.camera ? '🫶  Make a heart to see the message again  ·  move your hand to turn the tree' : 'Tap or press → to see the message again';
    } else if (!S.busy && S.mode === 'finale') {
      txt = S.camera ? '✋  Show an open hand to return to the tree' : 'Tap or press → to return to the tree';
    }
    document.body.classList.toggle('finale', S.mode === 'finale');
    const hint = $('hint');
    hint.textContent = txt;
    hint.classList.toggle('show', !!txt);
  }

  function buildUI() {
    $('kicker').textContent = (C.intro && C.intro.kicker) || '';
    $('introLine').textContent = (C.intro && C.intro.line) || '';
    $('brand').textContent = `${C.family} · Christmas ${C.year}`;
    document.title = `Merry Christmas, ${C.family}`;
    const rail = $('rail');
    rail.innerHTML = '';
    C.chapters.forEach((ch, i) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.id = ch.id;
      b.title = `${NAMES[ch.gesture] || ch.gesture} — ${ch.hint || ''}  (key ${i + 1})`;
      b.innerHTML = `<span class="em">${EMOJI[ch.gesture] || '✦'}</span><span class="lbl">${U.esc(ch.label || ch.id)}</span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); trigger(ch.id); });
      rail.appendChild(b);
    });
    $('helpList').innerHTML = C.chapters
      .map((ch, i) => `<li><span class="em">${EMOJI[ch.gesture] || '✦'}</span><b>${U.esc(NAMES[ch.gesture] || ch.gesture)}</b><span>${U.esc(ch.hint || '')}</span><kbd>${i + 1}</kbd></li>`)
      .join('');
  }

  function placeholderPhoto() {
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 900;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, '#3b2a20'); g.addColorStop(1, '#120c09');
    x.fillStyle = g; x.fillRect(0, 0, 1200, 900);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `hsla(${U.pick([40, 20, 350, 120, 200])}, 90%, 65%, ${U.rand(0.08, 0.3)})`;
      x.beginPath(); x.arc(U.rand(0, 1200), U.rand(0, 420), U.rand(8, 40), 0, U.TAU); x.fill();
    }
    x.fillStyle = '#e9d7bf';
    x.globalAlpha = 0.85;
    for (const [px, s] of [[230, 1.0], [395, 1.08], [555, 0.95], [700, 0.95], [850, 1.1], [1000, 0.82]]) {
      x.beginPath(); x.arc(px, 900 - 470 * s, 62 * s, 0, U.TAU); x.fill();
      x.beginPath(); x.ellipse(px, 960 - 120 * s, 125 * s, 340 * s, 0, Math.PI, 0); x.fill();
    }
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 780, 1200, 120);
    x.fillStyle = '#f3d58a'; x.font = '600 38px Georgia, serif'; x.textAlign = 'center';
    x.fillText('Your family photo goes here  →  assets/family.jpg', 600, 852);
    return c;
  }

  function loadPhoto() {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        Object.assign(Photo, { img, aspect: img.naturalWidth / img.naturalHeight || 4 / 3, url: C.photo, real: true });
        resolve();
      };
      img.onerror = () => {
        const c = placeholderPhoto();
        Object.assign(Photo, { img: c, aspect: 4 / 3, url: c.toDataURL('image/jpeg', 0.85), real: false });
        console.info(`No photo at "${C.photo}" yet — showing a placeholder.`);
        resolve();
      };
      img.src = C.photo;
    });
  }

  async function init() {
    buildUI();
    World.init(C.members, SET, C.pets);
    World.gifts.onCue = (name, arg) => { if (typeof Sound[name] === 'function') Sound[name](arg); };
    Hands.setAccept(acceptMs);
    Hands.onGesture(onGesture);
    await loadPhoto();
    const im = $('photo').querySelector('img');
    im.src = Photo.url;
    im.alt = `The ${C.family}`;
    World.seed.alpha = 0;
    World.floor.alpha = 0.45; // dimmer behind the start screen
    Tween.to(World.floor, { reveal: 1 }, 3200, U.ease.out);
    Tween.to(World.seed, { alpha: 1 }, 2400);
    try {
      await Promise.race([document.fonts.load('900 100px "Montserrat"'), new Promise((r) => setTimeout(r, 1800))]);
    } catch (e) { /* font loading is optional */ }
    if (S.mode === 'intro') Titles.show(C.intro.title, { y: 0.25, maxH: 0.09 });
  }

  async function begin(useCamera) {
    if (S.mode !== 'intro') return;
    Sound.init(SET);
    if (SET.music) Sound.startMusic();
    S.mode = 'play';
    document.body.classList.add('started', 'cinema');
    $('start').classList.add('hide');
    Titles.hide();
    Tween.to(World.floor, { alpha: 1 }, 1500);
    Sound.chime();
    updateUI();
    if (!useCamera) return;
    const cam = $('cam');
    cam.classList.add('on');
    try {
      await Hands.start(cam.querySelector('video'), cam.querySelector('canvas'), camStatus);
      S.camera = true;
      camStatus('hands ready ✓');
      setTimeout(() => camStatus(''), 2500);
    } catch (e) {
      console.warn('Camera / hand tracking unavailable:', e);
      S.camera = false;
      cam.classList.remove('on');
      Hands.stop();
      toast('Camera unavailable — no problem: tap the screen or press → to continue.', 7000);
    }
    updateUI();
  }

  // put the world in the state it has after the first `idx` chapters
  function prepare(idx, instant) {
    if (instant) { World.seed.alpha = 0; World.floor.reveal = 1; World.floor.alpha = 1; }
    else { Tween.to(World.seed, { alpha: 0 }, 1); Tween.to(World.floor, { reveal: 1, alpha: 1 }, 1); }
    World.tree.progress = 1;
    for (let i = 0; i < idx; i++) {
      const c = C.chapters[i].id;
      if (c === 'heart') continue;
      S.done.add(c);
      if (c === 'star') World.star.on = 1;
      if (c === 'lights') World.lights.progress = 1;
      if (c === 'snow') { World.snow.amount = 1; World.snow.accum = 0.5; }
      if (c === 'gifts') World.openAllGifts();
    }
  }

  // for testing: open the page with ?scene=lights (or tree, star, snow, gifts, heart, secret)
  // to skip straight to a chapter with everything before it already in place
  function jumpTo(id) {
    if (S.mode === 'intro') begin(false);
    const idx = id === 'secret' ? C.chapters.length : C.chapters.findIndex((c) => c.id === id);
    if (idx < 0) return;
    prepare(idx);
    if (id === 'tree') { World.tree.progress = 0; World.seed.alpha = 1; } // ?scene=tree plays the whole build
    trigger(id);
  }

  // for testing: ?build=0.4 freezes the tree-building animation at 40 %, camera move included
  function previewBuild(p) {
    if (S.mode === 'intro') begin(false);
    Tween.killAll();
    prepare(0, true);
    p = U.clamp(p);
    World.seed.alpha = U.clamp(1 - p / 0.12);
    World.tree.progress = p;
    World.tree.cine = 1;
    S.busy = true;
    updateUI();
    Titles.clear();                       // no fades: the frame is ready at once
    $('start').style.display = 'none';
  }

  // for testing: ?gift=2 plays the third gift's opening (the gifts before it already open);
  // ?gift=2&at=7 freezes it 7 seconds after it starts to open, with its name, role and words;
  // ?gift=2&at=end shows it afterwards, open, its present settled on it
  function previewGift(i, at) {
    const M = giftPeople(), m = M[i];
    if (!m) return;
    if (S.mode === 'intro') begin(false);
    Tween.killAll();
    prepare(Math.max(0, C.chapters.findIndex((c) => c.id === 'gifts')), true);
    World.warmGifts();
    World.wish.start(1e9); World.wish.finish(false); // every gift already under the tree, closed
    Tween.killAll();
    World.openAllGifts(i);
    World.cam.auto = false;
    S.busy = true;
    updateUI();
    $('start').style.display = 'none';
    if (at == null) {
      const run = runner();
      giftReveal(run, i, m)
        .catch((e) => { if (!(e instanceof Cancel)) console.error(e); })
        .finally(() => { if (run.ok()) { S.busy = false; updateUI(); } });
      return;
    }
    Titles.clear();
    if (at === Infinity) { World.openAllGifts(i + 1); World.focusGift(i, true); return; }
    World.showGiftAt(i, at);
    Titles.show(String(m.name || '').toUpperCase(), { color: m.color, maxH: 0.085 });
    if (m.role) Say.role(m.role);
    const R = World.giftClock(i), last = World.gifts.list[i].plan.end, after = afterLines(m);
    const sub = after.length ? after[R < last + 3 ? 0 : after.length - 1] : '';
    if (m.line) { Say.caption(m.line, after[after.length - 1]); if (R >= last && sub) Say.sub(sub); }
    else if (R >= last && sub) Say.caption(sub);
  }

  // for testing: ?wish=4.3 freezes the falling star 4.3 seconds in (the gifts chapter's opening)
  function previewWish(at) {
    if (S.mode === 'intro') begin(false);
    Tween.killAll();
    prepare(Math.max(0, C.chapters.findIndex((c) => c.id === 'gifts')), true);
    S.busy = true;
    updateUI();
    Titles.clear();
    $('start').style.display = 'none';
    World.wish.start(at);
  }

  function relayout() {
    if (S.mode !== 'finale') return;
    const L = finaleLayout();
    const ph = $('photo');
    if (ph.classList.contains('in')) Object.assign(ph.style, { left: `${L.x}px`, top: `${L.y}px`, width: `${L.w}px`, height: `${L.h}px` });
    $('family').style.top = `${Math.round(L.famTop)}px`;
    $('signature').style.top = `${Math.round(L.sigTop)}px`;
  }

  return {
    S, SET, EMOJI, init, begin, next, trigger, playIndex, reset, relayout, toast, jumpTo, previewBuild, previewGift, previewWish,
    get mode() { return S.mode; },
  };
})();
