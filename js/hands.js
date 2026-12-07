/* =========================================================
   hands.js — camera + hand-gesture recognition

   Uses Google MediaPipe "Gesture Recognizer" (runs entirely in
   the browser — the video never leaves the device).
   Built-in gestures:  Open_Palm, Pointing_Up, Victory,
   Thumb_Up, ILoveYou, Closed_Fist.  On top of those we detect
   two open hands ("two_open") and a two-hand heart ("heart").

   A gesture must be HELD for a moment (settings.holdMs) before
   it fires, so casual hand movements don't trigger anything.

   A whole family watches together, so only ONE person steers:
   the "conductor", whoever's hands are nearest the camera (the
   biggest on screen). Up to 4 hands are tracked; the conductor's
   one or two hands are used and everyone else's are ignored (they
   show dimmed in the camera preview). The conductor stays in charge
   until they drop their hands, or someone comes clearly nearer.

   Both hands open vs. the heart: open hands have straight fingers
   (however the hands are tilted) and don't touch; a heart needs
   bent fingers, the index tips and thumb tips touching, and a gap
   between the hands. Hands in between
   count as neither, and each frame's answer is a vote over the
   last few frames, so the two never flicker into each other.
   ========================================================= */
const Hands = (() => {
  const VERSION = '0.10.14';
  const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
  const MAP = { Open_Palm: 'open', Pointing_Up: 'point', Victory: 'victory', Thumb_Up: 'thumb', ILoveYou: 'love', Closed_Fist: 'fist' };
  const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

  const state = { status: 'off', raw: null, cand: null, progress: 0, handCount: 0, labels: '', cursor: { x: 0.5, y: 0.5, vis: false } };
  let rec = null, video = null, overlay = null, octx = null, stream = null;
  let lastVT = -1, lastRun = 0, candSince = 0, lastSeen = 0, latched = null, prevT = 0, speed = 0;
  let acceptMs = () => 600;
  let onGesture = () => {};

  async function start(videoEl, overlayEl, onStatus = () => {}) {
    video = videoEl;
    overlay = overlayEl;
    octx = overlay.getContext('2d');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no-camera-api');
    state.status = 'camera';
    onStatus('asking for camera…');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream;
    await video.play();
    state.status = 'loading';
    onStatus('loading hand tracking…');
    const mod = await import(`${CDN}/vision_bundle.mjs`);
    const api = mod.GestureRecognizer ? mod : mod.default;
    const files = await api.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: 4, // everyone in view; the conductor's hands are picked out below
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      rec = await api.GestureRecognizer.createFromOptions(files, opts('GPU'));
    } catch (e) {
      console.warn('GPU hand tracking unavailable, using CPU', e);
      rec = await api.GestureRecognizer.createFromOptions(files, opts('CPU'));
    }
    state.status = 'ready';
    onStatus('');
  }

  function stop() {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    state.status = 'off';
    state.cursor.vis = false;
  }

  function tick(now) {
    if (state.status !== 'ready' || !video || video.readyState < 2) return;
    if (now - lastRun < 33 || video.currentTime === lastVT) return; // ~30 fps is plenty
    lastRun = now;
    lastVT = video.currentTime;
    let res;
    try { res = rec.recognizeForVideo(video, now); } catch (e) { console.warn(e); return; }
    const hd = res.handedness || res.handednesses || [];
    const hands = (res.landmarks || []).map((lm, i) => {
      const top = res.gestures && res.gestures[i] && res.gestures[i][0], side = hd[i] && hd[i][0];
      return { lm, name: top ? top.categoryName : 'None', score: top ? top.score : 0, side: side ? side.categoryName : '', sideScore: side ? side.score : 0 };
    });
    VW = video.videoWidth || 640; VH = video.videoHeight || 480;
    const mine = conductor(hands, now);
    state.handCount = hands.length;
    state.labels = mine.map((h) => `${h.name} ${Math.round(h.score * 100)}%`).join(' · ') + (hands.length > mine.length ? `  (+${hands.length - mine.length} ignored)` : '');
    cursorFrom(mine, now);
    const g = vote(classify(mine));
    state.raw = g;
    hold(g, now);
    drawSkeleton(hands, mine);
  }

  /* ---- the conductor: whose hands steer ---- */
  let VW = 640, VH = 480, lead = null; // lead: where the conductor's hands were {x, y, s, t}
  const dist = (p, q) => Math.hypot((p.x - q.x) * VW, (p.y - q.y) * VH); // landmark distance in camera pixels
  function measure(h) { // a hand's centre and size (pixels): its palm, whichever way it's turned
    let x = 0, y = 0;
    for (const i of [0, 5, 9, 13, 17]) { x += h.lm[i].x; y += h.lm[i].y; }
    h.cx = (x / 5) * VW; h.cy = (y / 5) * VH;
    h.size = Math.max(dist(h.lm[0], h.lm[9]), 1.25 * dist(h.lm[5], h.lm[17]), 1);
  }
  function conductor(hands, now) {
    if (!hands.length) { if (lead && now - lead.t > 900) lead = null; return []; }
    hands.forEach(measure);
    const biggest = hands.reduce((a, h) => (h.size > a.size ? h : a));
    let main = null;
    if (lead && now - lead.t < 900) { // stay with the same person: the hand nearest where their hands were
      let near = Infinity;
      for (const h of hands) {
        const d = Math.hypot(h.cx - lead.x, h.cy - lead.y);
        if (h.size > 0.6 * lead.s && d < 5 * lead.s && d < near) { main = h; near = d; }
      }
      if (main && biggest.size > 1.35 * main.size) main = null; // someone came clearly nearer: they take over
    }
    if (!main) main = biggest;
    // their other hand: about as big (as near the camera), within an arm's reach, and not a second left/right hand
    let partner = null;
    for (const h of hands) {
      if (h === main) continue;
      const r = h.size / main.size, gap = Math.hypot(h.cx - main.cx, h.cy - main.cy) / ((h.size + main.size) / 2);
      const sameSide = h.side && h.side === main.side && h.sideScore > 0.85 && main.sideScore > 0.85;
      if (r < 0.65 || r > 1 / 0.65 || gap > 7 || sameSide) continue;
      if (!partner || gap < Math.hypot(partner.cx - main.cx, partner.cy - main.cy) / ((partner.size + main.size) / 2)) partner = h;
    }
    const mine = partner ? [main, partner] : [main];
    const s = mine.reduce((a, h) => a + h.size, 0) / mine.length;
    lead = { x: mine.reduce((a, h) => a + h.cx, 0) / mine.length, y: mine.reduce((a, h) => a + h.cy, 0) / mine.length, s, t: now };
    return mine;
  }

  /* ---- what the conductor's hands are doing ---- */
  // how straight a finger is: tip distance from the wrist ÷ palm length (open ≈ 1.8–2.1, curled ≈ 1 or less)
  const reach = (h, tip) => dist(h.lm[0], h.lm[tip]) / Math.max(1, dist(h.lm[0], h.lm[9]));
  const isOpen = (h) => {
    if (h.name === 'Open_Palm' && h.score > 0.5) return [8, 12, 16, 20].filter((t) => reach(h, t) > 1.35).length >= 3;
    return [8, 12, 16, 20].every((t) => reach(h, t) > 1.55) && reach(h, 4) > 0.9; // the recognizer hesitated, but it is plainly open
  };
  // how straight the index, middle and ring fingers are: knuckle→tip distance ÷ the length along the finger.
  // Open hands ≈ 0.95–1; a heart's fingers bend over to meet ≈ 0.6–0.85. This holds however the hands are tilted.
  const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]];
  const straightness = (h) => FINGERS.reduce((s, [a, b, c, d]) => {
    const path = dist(h.lm[a], h.lm[b]) + dist(h.lm[b], h.lm[c]) + dist(h.lm[c], h.lm[d]);
    return s + dist(h.lm[a], h.lm[d]) / Math.max(1, path);
  }, 0) / FINGERS.length;
  const STRAIGHT = 0.9;
  function classify(hands) {
    if (!hands.length) return null;
    if (hands.length >= 2) {
      const [a, b] = hands, palm = (a.size + b.size) / 2;
      const flat = straightness(a) >= STRAIGHT && straightness(b) >= STRAIGHT; // fingers straight: open hands, never a heart
      if (!flat && isHeart(a.lm, b.lm, palm)) return 'heart';
      // both hands open: spread about shoulder-width (index tips over 2.5 palm lengths apart), or, if the fingers
      // are plainly straight, any position where the hands don't touch (tilted, or held closer together)
      const tips = dist(a.lm[8], b.lm[8]), wrists = dist(a.lm[0], b.lm[0]), thumbs = dist(a.lm[4], b.lm[4]);
      const apart = (tips > 2.5 * palm && wrists > 2.5 * palm) || (flat && tips > 0.6 * palm && thumbs > 0.6 * palm && wrists > 1.6 * palm);
      if (apart && isOpen(a) && isOpen(b)) return 'two_open';
      // hands close together but not a clean heart: open hands are probably becoming one, so they count for
      // nothing; a clear one-hand sign (thumbs up, peace …) still counts
      if (!apart) hands = hands.filter((h) => h.name !== 'Open_Palm');
    }
    let best = null;
    for (const h of hands) if (MAP[h.name] && h.score > 0.55 && (!best || h.score > best.score)) best = h;
    return best ? MAP[best.name] : null;
  }

  // two hands: index fingertips touch (top of the heart), thumb tips touch (its point, lower down), and there's
  // a hole between them (the index knuckles stay apart; palms pressed flat together are not a heart)
  function isHeart(a, b, palm) {
    const tips = dist(a[8], b[8]), thumbs = dist(a[4], b[4]), knuckles = dist(a[5], b[5]);
    const drop = ((a[4].y + b[4].y) / 2 - (a[8].y + b[8].y) / 2) * VH; // thumbs below the index tips
    return tips < 0.75 * palm && thumbs < 0.85 * palm && knuckles > 0.6 * palm && drop > 0.35 * palm;
  }

  // the answer is what most of the last 7 frames (~0.23 s) agree on, so one odd frame can't flip it
  const VOTES = [];
  function vote(g) {
    VOTES.push(g);
    if (VOTES.length > 7) VOTES.shift();
    const n = {};
    let best = null;
    for (const v of VOTES) if (v) { n[v] = (n[v] || 0) + 1; if (!best || n[v] > n[best]) best = v; }
    return best && n[best] >= 4 ? best : null;
  }

  function hold(g, now) {
    if (g) lastSeen = now;
    if (g !== state.cand) {
      const dropout = !g && state.cand && now - lastSeen < 260; // tracking blinked — keep the gesture
      if (!dropout) { state.cand = g; candSince = now; }
    }
    if (latched && state.cand !== latched) latched = null;
    const need = state.cand && state.cand !== latched ? acceptMs(state.cand) : 0;
    if (!need || speed > 0.9) { candSince = now; state.progress = 0; return; }
    state.progress = Math.min(1, (now - candSince) / need);
    if (state.progress >= 1) {
      latched = state.cand;
      state.progress = 0;
      onGesture(state.cand);
    }
  }

  function cursorFrom(hands, now) {
    const c = state.cursor;
    if (!hands.length) { c.vis = false; speed = 0; return; }
    let x = 0, y = 0, n = 0;
    for (const h of hands) for (const i of [0, 5, 9, 13, 17]) { x += h.lm[i].x; y += h.lm[i].y; n++; }
    x = 1 - x / n; // mirror, like a selfie
    y = y / n;
    const tx = U.clamp((x - 0.5) * 1.4 + 0.5), ty = U.clamp((y - 0.5) * 1.4 + 0.5);
    if (!c.vis) { c.x = tx; c.y = ty; }
    const px = c.x, py = c.y;
    c.x += (tx - c.x) * 0.5;
    c.y += (ty - c.y) * 0.5;
    c.vis = true;
    const dt = prevT ? Math.max(0.016, (now - prevT) / 1000) : 0.033;
    prevT = now;
    speed += (Math.hypot(c.x - px, c.y - py) / dt - speed) * 0.4;
  }

  // the conductor's hands in gold, everyone else's faint
  function drawSkeleton(hands, mine = hands) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) return;
    if (overlay.width !== vw) { overlay.width = vw; overlay.height = vh; }
    octx.clearRect(0, 0, vw, vh);
    const lw = Math.max(2, vw / 220);
    octx.lineWidth = lw;
    for (const h of hands) {
      const on = mine.includes(h);
      octx.strokeStyle = on ? 'rgba(255,226,150,.95)' : 'rgba(255,255,255,.25)';
      octx.fillStyle = on ? '#ffd27a' : 'rgba(255,255,255,.3)';
      octx.beginPath();
      for (const [a, b] of LINKS) {
        octx.moveTo(h.lm[a].x * vw, h.lm[a].y * vh);
        octx.lineTo(h.lm[b].x * vw, h.lm[b].y * vh);
      }
      octx.stroke();
      for (const p of h.lm) {
        octx.beginPath();
        octx.arc(p.x * vw, p.y * vh, lw * 1.4, 0, U.TAU);
        octx.fill();
      }
    }
  }

  return {
    state, start, stop, tick,
    // for tests: run the picking and reading on made-up hands (no camera needed)
    _test: { conductor, classify, vote, reset() { lead = null; VOTES.length = 0; }, size(w, h) { VW = w; VH = h; } },
    setAccept: (fn) => { acceptMs = fn; },
    onGesture: (fn) => { onGesture = fn; },
  };
})();
