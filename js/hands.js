/* =========================================================
   hands.js — camera + hand-gesture recognition

   Uses Google MediaPipe "Gesture Recognizer" (runs entirely in
   the browser — the video never leaves the device).
   Built-in gestures:  Open_Palm, Pointing_Up, Victory,
   Thumb_Up, ILoveYou, Closed_Fist.  On top of those we detect
   two open hands ("two_open") and a two-hand heart ("heart").

   A gesture must be HELD for a moment (settings.holdMs) before
   it fires, so casual hand movements don't trigger anything.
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
      numHands: 2,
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
    const hands = (res.landmarks || []).map((lm, i) => {
      const top = res.gestures && res.gestures[i] && res.gestures[i][0];
      return { lm, name: top ? top.categoryName : 'None', score: top ? top.score : 0 };
    });
    state.handCount = hands.length;
    state.labels = hands.map((h) => `${h.name} ${Math.round(h.score * 100)}%`).join(' · ');
    cursorFrom(hands, now);
    const g = classify(hands);
    state.raw = g;
    hold(g, now);
    drawSkeleton(hands);
  }

  function classify(hands) {
    if (!hands.length) return null;
    if (hands.length >= 2) {
      if (isHeart(hands[0].lm, hands[1].lm)) return 'heart';
      if (hands[0].name === 'Open_Palm' && hands[1].name === 'Open_Palm') return 'two_open';
    }
    let best = null;
    for (const h of hands) if (MAP[h.name] && h.score > 0.55 && (!best || h.score > best.score)) best = h;
    return best ? MAP[best.name] : null;
  }

  // two hands: index fingertips touch (top of the heart), thumb tips touch (bottom point)
  function isHeart(a, b) {
    const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    const d = (p, q) => Math.hypot((p.x - q.x) * vw, (p.y - q.y) * vh);
    const palm = (d(a[0], a[9]) + d(b[0], b[9])) / 2;
    const thumbs = d(a[4], b[4]), tips = d(a[8], b[8]);
    const tipsY = ((a[8].y + b[8].y) / 2) * vh, thumbsY = ((a[4].y + b[4].y) / 2) * vh;
    return thumbs < palm * 0.9 && tips < palm * 0.9 && thumbsY - tipsY > palm * 0.3;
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

  function drawSkeleton(hands) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) return;
    if (overlay.width !== vw) { overlay.width = vw; overlay.height = vh; }
    octx.clearRect(0, 0, vw, vh);
    const lw = Math.max(2, vw / 220);
    octx.lineWidth = lw;
    octx.strokeStyle = 'rgba(255,255,255,.85)';
    octx.fillStyle = '#ffd6e0';
    for (const h of hands) {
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
    setAccept: (fn) => { acceptMs = fn; },
    onGesture: (fn) => { onGesture = fn; },
  };
})();
