// Full-resolution screenshots of any chapter, using headless Chrome / Edge.
// Needs the preview server running (node tools/serve.js).
//
//   node tools/shot.js                       → intro
//   node tools/shot.js tree 8000             → the tree chapter after 8 s
//   node tools/shot.js heart 14000 390x844   → the finale on a phone-sized screen
//   node tools/shot.js all                   → every chapter, into ./shots/
//
// args: <scene|all> [waitMs] [WxH] [outDir]
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const [scene = 'intro', wait = '', size = '1280x720', outDir = 'shots'] = process.argv.slice(2);
const port = Number(process.env.PORT) || 5173;
const WAITS = { intro: 5000, tree: 8500, star: 5500, lights: 8000, snow: 7000, gifts: 8000, heart: 14500, secret: 5000 };

const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) { console.error('No Chrome/Edge found. Set CHROME=path/to/chrome'); process.exit(1); }

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-shot-'));
fs.mkdirSync(outDir, { recursive: true });
const [w, h] = size.split('x');

function shoot(name, ms) {
  const url = `http://localhost:${port}/${name === 'intro' ? '' : `?scene=${name}`}`;
  const out = path.resolve(outDir, `${name}-${size}.png`);
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run',
    `--user-data-dir=${profile}`, `--window-size=${w},${h}`, `--virtual-time-budget=${ms}`,
    `--screenshot=${out}`, url,
  ], { stdio: 'ignore', timeout: 120000 });
  console.log(`📸 ${out}`);
}

const list = scene === 'all' ? Object.keys(WAITS) : [scene];
for (const s of list) shoot(s, Number(wait) || WAITS[s] || 8000);
fs.rmSync(profile, { recursive: true, force: true });
