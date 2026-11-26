/* =========================================================
   glyphs.js — the "everything is made of characters" renderer

   The screen is a grid of cells. Each frame, scene systems call
   plot(x, y, depth, glyph, r, g, b). The nearest thing wins a
   cell (a z-buffer). render() then draws every filled cell with
   its glyph in its colour, plus a soft bloom glow.

   How colouring stays fast: glyphs are stamped in white from a
   pre-drawn atlas, then a tiny cols×rows colour image is
   stretched over them with 'source-in' compositing.
   ========================================================= */
const Glyphs = (() => {
  const CHARS = [...' .,:;\'"`-~=+*^!?|/\\()[]{}<>_#%&@$0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ•·★✦❄♥◆○●'];
  const IDX = {};
  CHARS.forEach((c, i) => { IDX[c] = i; });
  const SCRAMBLE = [...'#%&@$*+=<>/\\|{}[]()?!0123456789ABCDEFGHKMNRSXZ'].map((c) => IDX[c]);

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.mask = document.createElement('canvas');
      this.mctx = this.mask.getContext('2d');
      this.colorCanvas = document.createElement('canvas');
      this.cctx = this.colorCanvas.getContext('2d');
      this.bloom = document.createElement('canvas');
      this.bctx = this.bloom.getContext('2d');
      this.atlas = document.createElement('canvas');
      this.bloomStrength = 0.75;
      this.count = 0;
    }

    resize(W, H, dpr) {
      this.W = W; this.H = H; this.dpr = dpr;
      // cell height in CSS px: smaller cells = finer detail, more work
      const ch = U.clamp(Math.round(Math.min(H / 80, W / 48)), 8, 13);
      this.chD = Math.max(6, Math.round(ch * dpr));
      this.cwD = Math.max(4, Math.round(ch * 0.6 * dpr));
      this.cw = this.cwD / dpr;
      this.ch = this.chD / dpr;
      this.cols = Math.ceil(W / this.cw);
      this.rows = Math.ceil(H / this.ch);
      const n = this.cols * this.rows;
      this.glyph = new Uint8Array(n);
      this.depth = new Float32Array(n);
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      this.mask.width = this.cols * this.cwD;
      this.mask.height = this.rows * this.chD;
      this.colorCanvas.width = this.cols;
      this.colorCanvas.height = this.rows;
      this.colorData = this.cctx.createImageData(this.cols, this.rows);
      this.cdata = this.colorData.data;
      this.bloom.width = Math.max(1, Math.round(W / 3));
      this.bloom.height = Math.max(1, Math.round(H / 3));
      this.bg = null;
      this.buildAtlas();
    }

    buildAtlas() {
      const cw = this.cwD, ch = this.chD, a = this.atlas;
      a.width = cw * CHARS.length;
      a.height = ch;
      const x = a.getContext('2d');
      x.clearRect(0, 0, a.width, a.height);
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = `500 ${Math.round(ch * 0.82)}px "JetBrains Mono", Consolas, "Courier New", monospace`;
      for (let i = 1; i < CHARS.length; i++) {
        const c = CHARS[i];
        const w = x.measureText(c).width;
        const s = w > cw ? cw / w : 1;
        x.save();
        x.beginPath();
        x.rect(i * cw, 0, cw, ch);
        x.clip();
        x.translate(i * cw + cw / 2, ch / 2 + ch * 0.04);
        x.scale(s, s);
        x.fillText(c, 0, 0);
        x.restore();
      }
    }

    clear() {
      this.glyph.fill(0);
      this.depth.fill(1e9);
    }

    /* x, y in CSS pixels; z = distance (smaller = in front) */
    plot(x, y, z, g, r, gr, b) {
      if (x < 0 || y < 0) return;
      const c = (x / this.cw) | 0, rr = (y / this.ch) | 0;
      if (c >= this.cols || rr >= this.rows) return;
      const i = rr * this.cols + c;
      if (z >= this.depth[i]) return;
      this.depth[i] = z;
      this.glyph[i] = g;
      const p = i << 2, d = this.cdata;
      d[p] = r; d[p + 1] = gr; d[p + 2] = b; d[p + 3] = 255;
    }

    plotCell(c, rr, z, g, r, gr, b) {
      if (c < 0 || rr < 0 || c >= this.cols || rr >= this.rows) return;
      const i = rr * this.cols + c;
      if (z >= this.depth[i]) return;
      this.depth[i] = z;
      this.glyph[i] = g;
      const p = i << 2, d = this.cdata;
      d[p] = r; d[p + 1] = gr; d[p + 2] = b; d[p + 3] = 255;
    }

    render() {
      const ctx = this.ctx, m = this.mctx, cw = this.cwD, ch = this.chD;
      const cols = this.cols, rows = this.rows, g = this.glyph, A = this.atlas;
      const CW = this.canvas.width, CH = this.canvas.height;

      // night-sky background
      if (!this.bg) {
        const grd = ctx.createRadialGradient(CW / 2, CH * 0.42, 0, CW / 2, CH * 0.42, Math.hypot(CW, CH) * 0.62);
        grd.addColorStop(0, '#0f1827');
        grd.addColorStop(0.55, '#080c15');
        grd.addColorStop(1, '#030407');
        this.bg = grd;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.bg;
      ctx.fillRect(0, 0, CW, CH);

      // 1) stamp white glyphs
      m.globalCompositeOperation = 'source-over';
      m.clearRect(0, 0, this.mask.width, this.mask.height);
      let n = 0;
      for (let r = 0, i = 0; r < rows; r++) {
        const y = r * ch;
        for (let c = 0; c < cols; c++, i++) {
          const gi = g[i];
          if (gi !== 0) { m.drawImage(A, gi * cw, 0, cw, ch, c * cw, y, cw, ch); n++; }
        }
      }
      this.count = n;

      // 2) colour them
      this.cctx.putImageData(this.colorData, 0, 0);
      m.globalCompositeOperation = 'source-in';
      m.imageSmoothingEnabled = false;
      m.drawImage(this.colorCanvas, 0, 0, cols * cw, rows * ch);
      m.globalCompositeOperation = 'source-over';

      // 3) composite + bloom
      ctx.drawImage(this.mask, 0, 0);
      const b = this.bctx, bw = this.bloom.width, bh = this.bloom.height;
      b.globalCompositeOperation = 'source-over';
      b.clearRect(0, 0, bw, bh);
      b.filter = 'blur(3px)';
      b.drawImage(this.mask, 0, 0, bw, bh);
      b.filter = 'none';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.bloomStrength;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.bloom, 0, 0, CW, CH);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  return { CHARS, IDX, SCRAMBLE, Renderer };
})();
