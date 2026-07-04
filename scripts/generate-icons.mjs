/**
 * Generates the PWA icon set into public/icons/ from an inline SVG
 * (the app's streak-dial motif on the dark palette).
 *
 *   npm run icons
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "../public/icons");

// ringScale < 1 shrinks the dial into the maskable safe zone (~80% radius)
function dialSvg(ringScale = 1) {
  const r = 30 * ringScale;
  const c = 2 * Math.PI * r;
  const arc = c * 0.78; // open ring, like the form dial mid-streak
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#0B0D11"/>
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#5E93AE"/>
      <stop offset="100%" stop-color="#D6F0FC"/>
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="${r}" fill="none" stroke="#191E26" stroke-width="${7 * ringScale}"/>
  <circle cx="50" cy="50" r="${r}" fill="none" stroke="url(#g)" stroke-width="${7 * ringScale}"
    stroke-linecap="round" stroke-dasharray="${arc} ${c}" transform="rotate(-90 50 50)"/>
</svg>`;
}

const targets = [
  { file: "apple-touch-icon.png", size: 180, ringScale: 1 },
  { file: "icon-192.png", size: 192, ringScale: 1 },
  { file: "icon-512.png", size: 512, ringScale: 1 },
  { file: "icon-maskable-192.png", size: 192, ringScale: 0.72 },
  { file: "icon-maskable-512.png", size: 512, ringScale: 0.72 },
];

await mkdir(OUT, { recursive: true });
for (const t of targets) {
  await sharp(Buffer.from(dialSvg(t.ringScale)), { density: 300 })
    .resize(t.size, t.size)
    .png()
    .toFile(path.join(OUT, t.file));
  console.log(`✓ ${t.file} (${t.size}px)`);
}
