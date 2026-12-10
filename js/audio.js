/* =========================================================
   audio.js — a music box made entirely in code (Web Audio)

   Plays "Silent Night" (Franz Gruber, 1818 — public domain)
   as soft bells over a warm pad, plus little sound effects
   for each moment. No audio files needed.
   ========================================================= */
const Sound = (() => {
  let ac = null, master, music, sfx, noiseBuf, timer = null;
  let evIdx = 0, loopStart = 0, vol = 0.7, muted = false, musicOn = true;
  const BEAT = 0.62; // seconds per quarter note
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // [midi note, beats]  — melody in C major, 3/4 time
  const MEL = [
    [67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
    [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1], [72, 3], [76, 3],
    [72, 1.5], [67, 0.5], [64, 1], [67, 1.5], [65, 0.5], [62, 1], [60, 6],
  ];
  const CHORDS = 'C C C C G G C C F F C C F F C C G G7 C C C G7 C C'.split(' ');
  const VOICING = { C: [48, 55, 64], G: [43, 50, 59], G7: [43, 53, 59], F: [41, 57, 60] };
  const EVENTS = (() => {
    const ev = [];
    let b = 0;
    for (const [n, d] of MEL) { ev.push({ b, n: n + 12, d }); b += d; } // +12 = music-box octave
    CHORDS.forEach((c, i) => ev.push({ b: i * 3, c }));
    return ev.sort((x, y) => x.b - y.b);
  })();
  const LOOP_BEATS = 78; // 72 beats of song + a breath

  function impulse(sec, decay) {
    const len = Math.floor(ac.sampleRate * sec), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init(opts = {}) {
    if (ac) { ac.resume && ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    vol = opts.volume != null ? opts.volume : 0.7;
    musicOn = opts.music !== false;
    master = ac.createGain();
    master.gain.value = vol;
    master.connect(ac.destination);
    const rev = ac.createConvolver();
    rev.buffer = impulse(2.8, 2.6);
    const wet = ac.createGain();
    wet.gain.value = 0.32;
    rev.connect(wet);
    wet.connect(master);
    music = ac.createGain(); music.gain.value = 0.9; music.connect(master); music.connect(rev);
    sfx = ac.createGain(); sfx.gain.value = 0.8; sfx.connect(master); sfx.connect(rev);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      if (document.hidden) ac.suspend(); else ac.resume();
    });
  }

  function bell(freq, t, { gain = 0.12, dur = 1.8, dest = music, bright = 1 } = {}) {
    const g = ac.createGain();
    g.connect(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [m, a] of [[1, 1], [2, 0.28 * bright], [3, 0.08 * bright], [4.2, 0.05 * bright]]) {
      const o = ac.createOscillator(), pg = ac.createGain();
      o.type = 'sine';
      o.frequency.value = freq * m;
      pg.gain.value = a;
      o.connect(pg);
      pg.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  function chord(name, t) {
    const v = VOICING[name];
    if (!v) return;
    const dur = 3 * BEAT;
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.connect(g);
    g.connect(music);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.022, t + 0.45);
    g.gain.linearRampToValueAtTime(0.016, t + dur - 0.2);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
    for (const n of v) {
      for (const det of [-5, 5]) {
        const o = ac.createOscillator();
        o.type = 'triangle';
        o.frequency.value = mtof(n);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.6);
      }
    }
    bell(mtof(v[0]), t, { gain: 0.05, dur: 1.8, bright: 0.2 });
  }

  function schedule() {
    if (!ac || ac.state !== 'running') return;
    const ahead = ac.currentTime + 0.3;
    for (let guard = 0; guard < 64; guard++) {
      const e = EVENTS[evIdx], t = loopStart + e.b * BEAT;
      if (t > ahead) break;
      if (t >= ac.currentTime - 0.02) {
        if (e.n) bell(mtof(e.n), t, { gain: 0.11, dur: Math.max(1.2, e.d * BEAT * 1.6) });
        else chord(e.c, t);
      }
      if (++evIdx >= EVENTS.length) { evIdx = 0; loopStart += LOOP_BEATS * BEAT; }
    }
  }

  function startMusic() {
    if (!ac || !musicOn || timer) return;
    loopStart = ac.currentTime + 0.6;
    evIdx = 0;
    timer = setInterval(schedule, 50);
  }

  /* ---- sound effects ---- */
  const now = () => ac.currentTime + 0.02;
  function chime() {
    if (!ac) return;
    const t = now();
    [84, 88, 91, 96].forEach((n, i) => bell(mtof(n), t + i * 0.075, { gain: 0.07, dur: 1.6, dest: sfx }));
  }
  function sparkle() {
    if (!ac) return;
    const t = now();
    for (let i = 0; i < 7; i++) bell(mtof(U.pick([88, 91, 93, 96, 98, 100, 103])), t + Math.random() * 0.7, { gain: 0.035, dur: 1.1, dest: sfx });
  }
  function arp() {
    if (!ac) return;
    const t = now();
    [72, 76, 79, 84, 88, 91, 96, 100].forEach((n, i) => bell(mtof(n), t + i * 0.12, { gain: 0.05, dur: 1.4, dest: sfx }));
  }
  function whoosh(dur = 1.2) {
    if (!ac) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(700, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(sfx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }
  function thump(level = 0.4) {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + 0.5);
  }
  function drop() {
    if (!ac) return;
    thump(0.18);
    bell(mtof(91), now() + 0.05, { gain: 0.06, dur: 1.2, dest: sfx });
  }
  function swell() {
    if (!ac) return;
    const t = now(), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(2200, t + 3);
    lp.connect(g); g.connect(sfx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 2.5);
    g.gain.linearRampToValueAtTime(0.0001, t + 7);
    for (const n of [60, 64, 67, 72, 76]) {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = mtof(n);
      o.connect(lp);
      o.start(t);
      o.stop(t + 7.2);
    }
  }

  // the gift opening: the lid pops, a jack-in-the-box springs out and giggles, the fish blows bubbles
  function blip(f0, f1, t, dur, gain, type = 'sine') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }
  function pop() {
    if (!ac) return;
    const t = now();
    blip(380, 1400, t, 0.12, 0.16);
    bell(mtof(96), t + 0.03, { gain: 0.05, dur: 0.9, dest: sfx });
  }
  // a tennis ball hitting the box: a hollow "pok" and a soft thud, quieter each bounce (level 0 … 1)
  function bounce(level = 1) {
    if (!ac) return;
    const t = now(), k = Math.max(0.05, Math.min(1, level));
    blip(620, 280, t, 0.08, 0.12 * k, 'sine');
    blip(1250, 900, t, 0.03, 0.03 * k, 'triangle');
    thump(0.2 * k);
  }
  function boing() {
    if (!ac) return;
    const t = now(), o = blip(170, 360, t, 0.7, 0.13, 'triangle');
    o.frequency.cancelScheduledValues(t);
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(360, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.6);
    const lfo = ac.createOscillator(), lg = ac.createGain(); // the spring's wobble
    lfo.frequency.value = 16;
    lg.gain.setValueAtTime(45, t);
    lg.gain.exponentialRampToValueAtTime(1, t + 0.65);
    lfo.connect(lg); lg.connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + 0.72);
  }
  function giggle() {
    if (!ac) return;
    const t = now();
    [91, 88, 91, 86, 89].forEach((n, i) => blip(mtof(n), mtof(n - 3), t + i * 0.11, 0.09, 0.05, 'triangle'));
  }
  function bloop() {
    if (!ac) return;
    const t = now();
    [0, 0.16, 0.3].forEach((d, i) => blip(300 + i * 120, (300 + i * 120) * 2.4, t + d, 0.12, 0.07));
  }
  // a short burst of the noise buffer through a band-pass filter, shaped by `env(gainNode, t)`; returns the filter
  function hiss(t, dur, freq, q, env) {
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    src.loop = dur > 1.5;
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    env(g.gain, t);
    src.connect(bp); bp.connect(g); g.connect(sfx);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return bp;
  }
  // the pen's cap coming off: a small, bright click
  function click() {
    if (!ac) return;
    const t = now();
    blip(3400, 2300, t, 0.03, 0.06, 'square');
    blip(1800, 1500, t + 0.012, 0.04, 0.04);
  }
  // a nib scratching across paper for `dur` seconds, in little strokes
  function scribble(dur = 3) {
    if (!ac) return;
    hiss(now(), dur + 0.15, 4200, 0.9, (g, t) => {
      for (let x = t; x < t + dur;) {
        const len = 0.1 + Math.random() * 0.2;
        g.linearRampToValueAtTime(0.05 + Math.random() * 0.04, x + len * 0.35);
        g.linearRampToValueAtTime(0.008, x + len);
        x += len;
      }
      g.linearRampToValueAtTime(0.0001, t + dur + 0.12);
    });
  }
  // the clapperboard snapping shut: a sharp wooden clack
  function clack() {
    if (!ac) return;
    const t = now();
    hiss(t, 0.12, 2300, 1.2, (g) => { g.exponentialRampToValueAtTime(0.45, t + 0.002); g.exponentialRampToValueAtTime(0.0001, t + 0.1); });
    blip(1150, 760, t, 0.08, 0.12, 'triangle');
    thump(0.2);
  }
  // a page turning over
  function flip() {
    if (!ac) return;
    const t = now();
    const bp = hiss(t, 0.36, 700, 0.8, (g) => { g.exponentialRampToValueAtTime(0.05, t + 0.06); g.exponentialRampToValueAtTime(0.0001, t + 0.34); });
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(3000, t + 0.25);
  }

  // the wish (the gifts chapter): a falling star crosses the sky, gathers light, bursts, and its stars land one by one
  function meteor() { // its glittering tail: high bells sliding down
    if (!ac) return;
    const t = now();
    [103, 100, 98, 96, 93, 91, 88, 86].forEach((n, i) => bell(mtof(n), t + i * 0.24 + Math.random() * 0.05, { gain: 0.028, dur: 1.5, dest: sfx }));
  }
  function charge() { // light gathering: a rising shimmer
    if (!ac) return;
    const t = now(), o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(330, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 1.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.12);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 1.2);
    whoosh(1.1);
  }
  function burst() { // it bursts: a deep thump under a bright bell chord
    if (!ac) return;
    const t = now();
    thump(0.3);
    [72, 79, 84, 88, 91, 96].forEach((n, i) => bell(mtof(n), t + i * 0.025, { gain: 0.055, dur: 2.6, dest: sfx }));
    sparkle();
  }
  const LAND = [79, 81, 84, 86, 88, 91, 93, 96];
  function land(i = 0) { // a star lands and becomes a gift: one note each, climbing
    if (!ac) return;
    bell(mtof(LAND[i % LAND.length]), now(), { gain: 0.07, dur: 1.6, dest: sfx });
    thump(0.07);
  }

  function setMuted(m) {
    muted = m;
    if (ac) master.gain.setTargetAtTime(m ? 0 : vol, ac.currentTime, 0.12);
  }

  return { init, startMusic, chime, sparkle, arp, whoosh, thump, drop, swell, pop, boing, giggle, bloop, click, scribble, clack, flip, bounce, meteor, charge, burst, land, setMuted, get muted() { return muted; } };
})();
