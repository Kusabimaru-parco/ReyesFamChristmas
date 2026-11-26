---
name: share-gift
description: Publish and deliver the Reyes Family Christmas gift — choose hosting (Netlify Drop, GitHub Pages, Vercel, Cloudflare Pages), get an https link so the camera works on phones and laptops, make a QR code or card, keep the family photo private-ish, and run the final "Christmas day" checklist. Use when Juric asks how to send, host, deploy, share or present the gift.
---

# Sharing the gift

The gift is a static folder (`index.html`, `content.js`, `css/`, `js/`, `assets/`). Anything that serves static files over **https** works. https is required for the camera (except on localhost).

## What to upload
Upload only: `index.html`, `content.js`, `css/`, `js/`, `assets/`. **Do not** upload `.claude/`, `tools/`, `shots/`, `README.md`, the reference videos or anything private. Offer to build a clean `dist/` copy:
```bash
rm -rf dist && mkdir dist && cp -r index.html content.js css js assets dist/ && rm -f dist/assets/PUT-FAMILY-PHOTO-HERE.txt
```

## Hosting options (recommend the first for a non-developer)
1. **Netlify Drop** (no account needed to try, free): app.netlify.com/drop → drag the `dist` folder → get `https://<random>.netlify.app`. Claim it with a free account to keep it beyond 24 h; rename the site to something friendly (e.g. `reyes-christmas-2026`).
2. **GitHub Pages**: push to a repo → Settings → Pages → deploy from branch. Note: a public repo exposes the photo and messages; Pages on a private repo needs a paid plan.
3. **Vercel / Cloudflare Pages**: drag-and-drop or CLI deploy of `dist/`.
Juric creates any account and signs in himself; Claude can prepare files and commands but never enters his credentials. Deploying publishes the family photo and names: confirm with Juric before any publish step and explain that anyone with the link can see it.

## Privacy touches already in place
- `<meta name="robots" content="noindex, nofollow">` keeps it out of search engines (not a password).
- Camera video is processed on-device; nothing is uploaded.
- For extra privacy, use an unguessable site name, or Netlify's password protection (paid) — or present it from his own laptop instead of hosting.

## Delivering it
- **In person (recommended)**: his laptop in fullscreen (`F`), sound on, good front lighting on hands, family ~1 m from the webcam. Do one run-through beforehand.
- **Link**: send the https URL with a one-line instruction ("Open on a laptop with a camera, click Begin, allow the camera, and follow the hand signs ✋☝️✌️👍🙌🫶 — or just tap to continue").
- **QR code** for a printed card: generate with any QR generator from the final URL, or locally: `npx qrcode -o qr.png "<url>"` (asks to download the `qrcode` package — confirm first).

## Christmas-day checklist
- [ ] Real photo in `assets/family.jpg`, finale checked (`?scene=heart`).
- [ ] All names spelled right; messages proofread (Juric's words).
- [ ] Tested on the actual device + browser that will be used (Chrome/Edge best; Safari OK).
- [ ] Camera permission allowed once; gestures tried in that room's lighting.
- [ ] Volume set; laptop charged; notifications off; fullscreen.
- [ ] Fallback known: tap / → works if the camera misbehaves.
