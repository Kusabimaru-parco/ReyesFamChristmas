/* =========================================================
   audio.js — a music box & grand piano made in code (Web Audio)

   Plays "Silent Night" (Franz Gruber, 1818 — public domain)
   for the Christmas tree, and switches to a piano & celesta
   arrangement of "Sparkle" (RADWIMPS — Your Name) for Charl's
   secret storybook letter (or an optional audio file if set).
   ========================================================= */
const Sound = (() => {
  let ac = null, master, music, sfx, noiseBuf, timer = null;
  let evIdx = 0, loopStart = 0, vol = 0.7, muted = false, musicOn = true, theme = 'christmas';
  let extAudio = null, extUrl = '', extActive = false, extFade = null;
  const BEAT = 0.62;   // seconds per quarter note (Silent Night)
  const S_BEAT = 0.49; // seconds per quarter note (~122.4 BPM — "Sparkle" by RADWIMPS)
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // [midi note, beats]  — "Silent Night" melody in C major, 3/4 time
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

  /* ---------------------------------------------------------
     "Sparkle" (スパークル) — RADWIMPS (Key of B Major, 4/4)
     1. Iconic B4–C#5–F#5 cascading piano ostinato intro
     2. Verse ("Mada kono sekai wa...")
     3. Pre-chorus lift
     4. Full 16-bar Chorus ("Unmei da toka... Tokei no hari mo...
        Ikinuite ikou") + Bmaj turnaround back into the ostinato
     --------------------------------------------------------- */
  const S_VOICING = {
    BD:   [51, 59, 66],         // B/D#  (D#3, B3, F#4)
    B:    [47, 54, 59, 63],     // B     (B2, F#3, B3, D#4)
    E9:   [52, 59, 66, 68],     // Eadd9 (E3, B3, F#4, G#4)
    FS:   [54, 61, 66, 70],     // F#    (F#3, C#4, F#4, A#4)
    Gdim: [55, 61, 64, 70],     // Gdim7 (G3, C#4, E4, A#4)
    GSm:  [44, 56, 63, 68],     // G#m   (G#2, G#3, D#4, G#4)
    CSm:  [49, 56, 61, 64],     // C#m7  (C#3, G#3, C#4, E4)
    DSm:  [51, 58, 63, 66],     // D#m7  (D#3, A#3, D#4, F#4)
  };
  const S_LOOP_BEATS = 136;
  const S_EVENTS = (() => {
    const ev = [];
    const OST_MID = [71, 73, 78];  // B4, C#5, F#5 (signature intro ostinato)
    const OST_HIGH = [83, 85, 90]; // B5, C#6, F#6 (starlight ostinato above melody)

    const addOst = (b0, b1, notes, gain) => {
      let idx = 0;
      for (let b = b0; b < b1 - 0.05; b += 1 / 3) {
        ev.push({ b, n: notes[idx % 3], d: 0.42, kind: 'ost', gain });
        idx++;
      }
    };

    // 1. INTRO (beats 0..24): solo B4-C#5-F#5 ostinato, then B/D# → Eadd9 → F# enters
    addOst(0, 8, OST_MID, 0.078);
    addOst(8, 23, OST_MID, 0.072);
    ev.push({ b: 0, n: 90, d: 2.2, kind: 'glint', gain: 0.026 });
    ev.push({ b: 4, n: 83, d: 2.2, kind: 'glint', gain: 0.026 });
    [
      [8, 'BD', 2], [10, 'E9', 2], [12, 'FS', 4],
      [16, 'BD', 2], [18, 'E9', 2], [20, 'FS', 4],
    ].forEach(([b, c, cd]) => ev.push({ b, c, cd, arp: false }));

    // 2. VERSE 1 — "Mada kono sekai wa..." (beats 24..56)
    addOst(24, 56, OST_HIGH, 0.023);
    [
      [24, 'BD', 2], [26, 'E9', 2], [28, 'FS', 4],
      [32, 'BD', 2], [34, 'E9', 2], [36, 'FS', 2], [38, 'GSm', 1], [39, 'FS', 1],
      [40, 'BD', 2], [42, 'E9', 2], [44, 'FS', 4],
      [48, 'BD', 2], [50, 'E9', 2], [52, 'FS', 2], [54, 'B', 2],
    ].forEach(([b, c, cd]) => ev.push({ b, c, cd, arp: false }));

    const V = 24;
    [
      // "Ma-da ko-no se-ka-i wa"
      [0, 75, 0.5], [0.5, 75, 0.5], [1.0, 75, 0.5], [1.5, 75, 0.5],
      [2.0, 73, 0.5], [2.5, 73, 0.5], [3.0, 71, 0.5], [3.5, 71, 2.5],
      [6.5, 68, 0.5], [7.0, 66, 0.5], [7.5, 66, 0.5],
      // "boku wo kainarashitetai mitai da"
      [8.0, 75, 0.5], [8.5, 75, 0.5], [9.0, 75, 0.5], [9.5, 75, 0.5],
      [10.0, 73, 0.5], [10.5, 73, 0.5], [11.0, 71, 0.5], [11.5, 75, 0.5],
      [12.0, 75, 0.5], [12.5, 78, 1.0], [13.5, 73, 0.5], [14.0, 71, 2.0],
      // "Nozomidoori darou?"
      [16.0, 75, 0.5], [16.5, 75, 0.5], [17.0, 75, 0.5], [17.5, 75, 0.5],
      [18.0, 73, 0.5], [18.5, 73, 0.5], [19.0, 71, 0.5], [19.5, 71, 2.5],
      [22.5, 73, 0.5], [23.0, 75, 0.5], [23.5, 66, 0.5],
      // "utsukushiku mogaku yo"
      [24.0, 75, 0.5], [24.5, 75, 0.5], [25.0, 75, 0.5], [25.5, 75, 0.5],
      [26.0, 73, 0.5], [26.5, 73, 0.5], [27.0, 71, 0.5], [27.5, 75, 0.5],
      [28.0, 75, 0.5], [28.5, 78, 1.0], [29.5, 73, 0.5], [30.0, 71, 2.0],
    ].forEach(([o, n, d]) => ev.push({ b: V + o, n, d, kind: 'mel', gain: 0.125 }));

    // 3. PRE-CHORUS LIFT (beats 56..64): G#m → Eadd9 → B → F#
    addOst(56, 63, OST_HIGH, 0.025);
    [[56, 'GSm', 2], [58, 'E9', 2], [60, 'B', 2], [62, 'FS', 2]].forEach(([b, c, cd]) => ev.push({ b, c, cd, arp: true }));
    [
      [56.0, 75, 1.0], [57.0, 78, 1.0], [58.0, 80, 1.5], [59.5, 78, 0.5],
      [60.0, 75, 1.0], [61.0, 73, 1.0], [62.0, 73, 1.5],
    ].forEach(([b, n, d]) => ev.push({ b, n, d, kind: 'mel', gain: 0.13 }));

    // 4. CHORUS — "Unmei da toka mirai toka..." & "Tokei no hari mo..." (beats 64..128)
    const CH = 64;
    addOst(CH, CH + 64, OST_HIGH, 0.02);
    [
      [0, 'B', 4], [4, 'E9', 4], [8, 'FS', 2], [10, 'Gdim', 2], [12, 'GSm', 2], [14, 'FS', 2],
      [16, 'E9', 4], [20, 'BD', 4], [24, 'CSm', 4], [28, 'FS', 4],
      [32, 'B', 4], [36, 'E9', 4], [40, 'FS', 2], [42, 'Gdim', 2], [44, 'GSm', 2], [46, 'FS', 2],
      [48, 'CSm', 4], [52, 'DSm', 4], [56, 'E9', 4], [60, 'FS', 4],
    ].forEach(([o, c, cd]) => ev.push({ b: CH + o, c, cd, arp: true }));

    [
      // "Un-mei da to-ka | mi-rai to-ka tte"
      [0, 71, 0.5], [0.5, 71, 0.5], [1.0, 78, 1.0], [2.0, 78, 0.75], [2.75, 71, 1.25],
      [4.0, 71, 0.5], [4.5, 71, 0.5], [5.0, 80, 1.0], [6.0, 78, 1.0], [7.0, 71, 1.0],
      // "ko-to-ba ga do-re | da-ke te wo"
      [8.0, 73, 0.5], [8.5, 73, 0.5], [9.0, 75, 1.0], [10.0, 76, 1.0], [11.0, 75, 0.5], [11.5, 73, 0.5],
      [12.0, 71, 0.5], [12.5, 73, 0.5], [13.0, 75, 1.0], [14.0, 73, 2.0],
      // "no-ba-sou to | to-do-ka-nai"
      [16.0, 71, 0.5], [16.5, 71, 0.5], [17.0, 71, 1.0], [18.0, 66, 2.0],
      [20.0, 71, 0.5], [20.5, 71, 0.5], [21.0, 73, 1.0], [22.0, 71, 2.0],
      // "ba-sho de bo-ku-ra | koi wo su-ru" + "To-"
      [24.0, 75, 0.5], [24.5, 73, 0.5], [25.0, 75, 1.0], [26.0, 76, 1.0], [27.0, 75, 0.5], [27.5, 73, 0.5],
      [28.0, 71, 0.5], [28.5, 73, 0.5], [29.0, 75, 1.0], [30.0, 73, 1.5], [31.5, 66, 0.5],
      // "-kei no ha-ri mo | fu-ta-ri wo"
      [32.0, 71, 0.5], [32.5, 78, 1.0], [33.5, 78, 0.5], [34.0, 71, 0.75], [34.75, 70, 0.5], [35.25, 71, 0.75],
      [36.0, 71, 0.5], [36.5, 80, 1.0], [37.5, 78, 1.0], [38.5, 71, 1.5],
      // "yo-ko-me ni mi-na- | -ga-ra su-su-mu"
      [40.0, 73, 0.5], [40.5, 73, 0.5], [41.0, 75, 1.0], [42.0, 76, 1.0], [43.0, 75, 0.5], [43.5, 73, 0.5],
      [44.0, 71, 0.5], [44.5, 73, 0.5], [45.0, 71, 1.0], [46.0, 71, 2.0],
      // "Son-na se-kai wo | fu-ta-ri de is-shou"
      [48.0, 71, 0.5], [48.5, 71, 0.5], [49.0, 71, 1.0], [50.0, 66, 1.0], [51.0, 66, 1.0],
      [52.0, 71, 0.5], [52.5, 71, 0.5], [53.0, 73, 1.0], [54.0, 71, 1.0], [55.0, 78, 1.0],
      // "i-ya, nan-shou de-mo | i-ki-nu-i-te i-kou..."
      [56.0, 71, 0.75], [56.75, 80, 0.75], [57.5, 78, 1.0], [58.5, 71, 0.75], [59.25, 80, 0.75],
      [60.0, 78, 0.75], [60.75, 75, 0.5], [61.25, 73, 0.5], [61.75, 71, 0.5], [62.25, 73, 0.75], [63.0, 73, 1.0],
    ].forEach(([o, n, d]) => {
      ev.push({ b: CH + o, n, d, kind: 'mel', gain: 0.142, soar: n >= 78 && d >= 0.75 });
    });

    // 5. RESOLUTION & TURNAROUND (beats 128..136): resolves to B while ostinato blooms back in
    ev.push({ b: 128, c: 'B', cd: 4, arp: true });
    ev.push({ b: 132, c: 'E9', cd: 4, arp: false });
    ev.push({ b: 128, n: 71, d: 3.5, kind: 'mel', gain: 0.13 });
    addOst(128, 136, OST_MID, 0.068);

    return ev.sort((x, y) => x.b - y.b);
  })();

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
      if (document.hidden) {
        ac.suspend();
        if (extActive && extAudio) extAudio.pause();
      } else {
        ac.resume();
        if (extActive && extAudio && musicOn) extAudio.play().catch(() => {});
      }
    });
    const wake = () => {
      if (ac && ac.state === 'suspended') ac.resume();
      if (extActive && extAudio && extAudio.paused && musicOn) extAudio.play().catch(() => {});
    };
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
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

  // Warm grand / felt piano voice with subtle unison string chorus & hammer filter decay
  function piano(freq, t, { gain = 0.13, dur = 2.0, dest = music, light = false } = {}) {
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.85;
    const fTop = Math.min(4400, Math.max(1200, freq * (light ? 4.8 : 5.6)));
    const fEnd = Math.max(420, freq * 1.45);
    lp.frequency.setValueAtTime(fTop, t);
    lp.frequency.exponentialRampToValueAtTime(fEnd, t + Math.min(0.95, dur * 0.52));
    lp.connect(g);
    g.connect(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.007);
    g.gain.exponentialRampToValueAtTime(gain * 0.52, t + Math.min(0.22, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const partials = light
      ? [[1, 1, 'triangle'], [2, 0.28, 'sine']]
      : [[1, 0.65, 'triangle'], [1.0011, 0.45, 'sine'], [2.001, 0.32, 'sine'], [3.003, 0.11, 'sine']];
    for (const [m, a, tp] of partials) {
      const o = ac.createOscillator(), pg = ac.createGain();
      o.type = tp;
      o.frequency.value = freq * m;
      pg.gain.value = a;
      o.connect(pg);
      pg.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  function sparkleChord(name, t, durBeats = 4, doArp = false) {
    const v = S_VOICING[name];
    if (!v) return;
    const dur = durBeats * S_BEAT;
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 820;
    lp.connect(g);
    g.connect(music);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.016, t + 0.35);
    g.gain.linearRampToValueAtTime(0.011, t + Math.max(0.4, dur - 0.2));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.45);
    v.forEach((n, i) => {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = mtof(n);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.5);
      piano(mtof(n), t + i * (doArp ? 0.075 : 0.032), {
        gain: i === 0 ? 0.048 : 0.033,
        dur: Math.min(2.8, dur * 1.15),
        light: i > 0,
      });
    });
    // Second gentle rolled pulse halfway through 4-beat chorus bars for flowing anime-piano motion
    if (doArp && durBeats >= 4) {
      const t2 = t + 2 * S_BEAT;
      v.slice(1).forEach((n, i) => {
        piano(mtof(n), t2 + i * 0.075, { gain: 0.026, dur: 1.4, light: true });
      });
    }
  }

  function schedule() {
    if (!ac || ac.state !== 'running' || extActive) return;
    const ahead = ac.currentTime + 0.3;
    const isS = theme === 'sparkle';
    const evs = isS ? S_EVENTS : EVENTS;
    const bt = isS ? S_BEAT : BEAT;
    const loopB = isS ? S_LOOP_BEATS : LOOP_BEATS;
    for (let guard = 0; guard < 64; guard++) {
      if (evIdx >= evs.length) evIdx = 0;
      const e = evs[evIdx], t = loopStart + e.b * bt;
      if (t > ahead) break;
      if (t >= ac.currentTime - 0.02) {
        if (isS) {
          if (e.c) {
            sparkleChord(e.c, t, e.cd || 4, e.arp);
          } else if (e.kind === 'ost') {
            piano(mtof(e.n), t, { gain: e.gain || 0.06, dur: 0.95, light: true });
          } else if (e.kind === 'glint') {
            bell(mtof(e.n), t, { gain: e.gain || 0.025, dur: 2.0, bright: 0.65 });
          } else {
            piano(mtof(e.n), t, { gain: e.gain || 0.13, dur: Math.max(1.25, e.d * bt * 2.1), light: false });
            if (e.soar) bell(mtof(e.n + 12), t + 0.01, { gain: 0.022, dur: 1.5, bright: 0.55 });
          }
        } else {
          if (e.n) bell(mtof(e.n), t, { gain: 0.11, dur: Math.max(1.2, e.d * bt * 1.6) });
          else chord(e.c, t);
        }
      }
      if (++evIdx >= evs.length) { evIdx = 0; loopStart += loopB * bt; }
    }
  }

  function targetExtVol() {
    return muted ? 0 : Math.min(1, vol * 0.9);
  }

  function ensureExtAudio(url) {
    const u = String(url || '').trim();
    if (!u) return null;
    if (!extAudio || extAudio.dataset.src !== u) {
      if (extAudio) { try { extAudio.pause(); } catch (e) { /* ignore */ } }
      extAudio = new Audio(u);
      extAudio.dataset.src = u;
      extAudio.preload = 'auto';
      extAudio.loop = true;
    }
    return extAudio;
  }

  function preload(url) {
    const a = ensureExtAudio(url);
    if (a) { try { a.load(); } catch (e) { /* ignore */ } }
  }

  // Call synchronously inside a click/submit handler so iOS Safari unlocks the HTMLAudioElement
  function primeTrack(url) {
    const a = ensureExtAudio(url);
    if (!a || !musicOn) return;
    a.volume = 0;
    const p = a.play();
    if (p && p.then) {
      p.then(() => { if (!extActive) { a.pause(); a.currentTime = 0; } }).catch(() => {});
    }
  }

  function fadeExtTo(goal, ms, onDone) {
    if (extFade) { clearInterval(extFade); extFade = null; }
    if (!extAudio) { if (onDone) onDone(); return; }
    const start = extAudio.volume, steps = Math.max(1, Math.round(ms / 30));
    let i = 0;
    extFade = setInterval(() => {
      i++;
      const k = Math.min(1, i / steps);
      if (extAudio) extAudio.volume = Math.max(0, Math.min(1, start + (goal - start) * k));
      if (k >= 1) {
        clearInterval(extFade);
        extFade = null;
        if (onDone) onDone();
      }
    }, 30);
  }

  function stopExtAudio(immediate = false) {
    extActive = false;
    if (!extAudio) return;
    const a = extAudio;
    if (immediate) {
      if (extFade) { clearInterval(extFade); extFade = null; }
      try { a.pause(); a.currentTime = 0; } catch (e) { /* ignore */ }
      return;
    }
    fadeExtTo(0, 300, () => {
      if (!extActive && a) { try { a.pause(); a.currentTime = 0; } catch (e) { /* ignore */ } }
    });
  }

  function setTheme(next, customUrl = '') {
    if (next === 'liyue') next = 'sparkle';
    const url = String(customUrl || '').trim();
    if (next === theme && url === extUrl && (!url || extActive)) return;
    theme = next;
    extUrl = next === 'sparkle' ? url : '';

    if (next !== 'sparkle' || !url) stopExtAudio(false);

    if (ac) {
      const t = ac.currentTime;
      music.gain.cancelScheduledValues(t);
      music.gain.setValueAtTime(Math.max(0.0001, music.gain.value), t);
      music.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    }

    if (next === 'sparkle' && url && musicOn) {
      const a = ensureExtAudio(url);
      if (extFade) { clearInterval(extFade); extFade = null; }
      try { a.currentTime = 0; } catch (e) { /* ignore */ }
      a.volume = 0;
      extActive = true;
      const fallbackToSynth = () => {
        if (!extActive || theme !== 'sparkle') return;
        extActive = false;
        if (!ac) return;
        const nowT = ac.currentTime;
        evIdx = 0;
        loopStart = nowT + 0.25;
        music.gain.cancelScheduledValues(nowT);
        music.gain.setValueAtTime(0.0001, nowT);
        music.gain.linearRampToValueAtTime(0.9, nowT + 0.55);
      };
      a.onerror = fallbackToSynth;
      const p = a.play();
      if (p && p.then) {
        p.then(() => { if (extActive) fadeExtTo(targetExtVol(), 650); })
          .catch((err) => {
            // Keep extActive=true if autoplay is waiting for the user's first click (e.g. ?secret=1)
            if (err && err.name === 'NotAllowedError') { a.volume = targetExtVol(); return; }
            fallbackToSynth();
          });
      } else {
        fadeExtTo(targetExtVol(), 650);
      }
      return;
    }

    if (!ac) return;
    const t = ac.currentTime;
    music.gain.linearRampToValueAtTime(0.9, t + 0.88);
    evIdx = 0;
    loopStart = t + 0.42;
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
  // B-major starlight chime matching the key of "Sparkle" when opening Charl's letter
  function bChime() {
    if (!ac) return;
    const t = now();
    [83, 87, 90, 95].forEach((n, i) => bell(mtof(n), t + i * 0.075, { gain: 0.065, dur: 1.7, dest: sfx }));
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
    if (extFade) { clearInterval(extFade); extFade = null; }
    if (extAudio) extAudio.volume = targetExtVol();
  }

  return { init, startMusic, setTheme, preload, primeTrack, chime, bChime, sparkle, arp, whoosh, thump, drop, swell, pop, boing, giggle, bloop, click, scribble, clack, flip, bounce, meteor, charge, burst, land, setMuted, get muted() { return muted; } };
})();
