// Generuje ikony PWA oraz favicon.svg (grafika własna, wektorowa).
// Uruchomienie: npm run icons
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const iconsDir = path.join(publicDir, 'icons');

/**
 * @param {{ scale?: number, rounded?: boolean }} options
 */
function buildLogoSvg({ scale = 1, rounded = false } = {}) {
  const bg = `
    <rect width="512" height="512" fill="#2f8ad9"/>
    <rect width="512" height="512" fill="url(#sky)"/>
    <circle cx="92" cy="86" r="74" fill="#ffffff" opacity="0.16"/>
    <circle cx="430" cy="70" r="46" fill="#ffffff" opacity="0.14"/>
    <circle cx="446" cy="180" r="22" fill="#ffffff" opacity="0.12"/>
    <path d="M0 430 C 86 388 170 388 256 424 C 342 460 426 458 512 412 L512 512 L0 512 Z" fill="rgba(10,58,120,0.34)"/>
    <path d="M0 468 C 92 440 180 442 270 470 C 352 494 430 490 512 462 L512 512 L0 512 Z" fill="rgba(6,42,96,0.4)"/>
  `;

  const tiles = `
    <g transform="translate(86 152) rotate(-7 78 78)">
      <rect x="0" y="8" width="156" height="156" rx="34" fill="#0d4a8e" opacity="0.3"/>
      <rect x="0" y="0" width="156" height="156" rx="34" fill="#fff8e8"/>
      <rect x="6" y="6" width="144" height="144" rx="29" fill="none" stroke="#e3ca96" stroke-width="3"/>
      <text x="78" y="114" text-anchor="middle" font-family="Arial, 'Segoe UI', sans-serif" font-weight="900" font-size="104" fill="#14395c">G</text>
    </g>
    <g transform="translate(272 104) rotate(6 80 80)">
      <rect x="0" y="8" width="160" height="160" rx="36" fill="#0d4a8e" opacity="0.3"/>
      <rect x="0" y="0" width="160" height="160" rx="36" fill="#ffd489"/>
      <rect x="6" y="6" width="148" height="148" rx="31" fill="none" stroke="#efb45c" stroke-width="3"/>
      <text x="80" y="118" text-anchor="middle" font-family="Arial, 'Segoe UI', sans-serif" font-weight="900" font-size="106" fill="#402400">W</text>
    </g>
    <g transform="translate(176 268) rotate(3 78 78)">
      <rect x="0" y="8" width="156" height="156" rx="34" fill="#0d4a8e" opacity="0.3"/>
      <rect x="0" y="0" width="156" height="156" rx="34" fill="#fff8e8"/>
      <rect x="6" y="6" width="144" height="144" rx="29" fill="none" stroke="#e3ca96" stroke-width="3"/>
      <text x="78" y="114" text-anchor="middle" font-family="Arial, 'Segoe UI', sans-serif" font-weight="900" font-size="104" fill="#14395c">S</text>
    </g>
  `;

  const content = scale === 1 ? tiles : `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${tiles}</g>`;

  const clip = rounded
    ? `<clipPath id="round"><rect width="512" height="512" rx="112"/></clipPath><g clip-path="url(#round)">`
    : '<g>';
  const clipEnd = '</g>';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b3e4ff"/>
      <stop offset="0.42" stop-color="#62bbf2"/>
      <stop offset="0.78" stop-color="#2f8ad9"/>
      <stop offset="1" stop-color="#1b6cbe"/>
    </linearGradient>
  </defs>
  ${clip}
  ${bg}
  ${content}
  ${clipEnd}
</svg>`;
}

async function renderPng(svg, size, file) {
  await sharp(Buffer.from(svg), { density: 144 })
    .resize(size, size, { fit: 'cover' })
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.log(`  ✓ ${path.relative(root, file)} (${size}×${size})`);
}

await mkdir(iconsDir, { recursive: true });

const iconSvg = buildLogoSvg({ scale: 1 });
const maskableSvg = buildLogoSvg({ scale: 0.8 });
const appleSvg = buildLogoSvg({ scale: 0.92 });
const faviconSvg = buildLogoSvg({ scale: 1, rounded: true });

await renderPng(iconSvg, 192, path.join(iconsDir, 'icon-192.png'));
await renderPng(iconSvg, 512, path.join(iconsDir, 'icon-512.png'));
await renderPng(maskableSvg, 512, path.join(iconsDir, 'icon-maskable-512.png'));
await renderPng(appleSvg, 180, path.join(iconsDir, 'apple-touch-icon.png'));
await writeFile(path.join(publicDir, 'favicon.svg'), faviconSvg, 'utf8');
console.log(`  ✓ public/favicon.svg`);

// Źródła SVG w repozytorium (przydatne przy edycji grafiki); nie trafiają do dist.
const designDir = path.join(root, 'design');
await mkdir(designDir, { recursive: true });
await writeFile(path.join(designDir, 'icon-source.svg'), iconSvg, 'utf8');
await writeFile(path.join(designDir, 'icon-maskable-source.svg'), maskableSvg, 'utf8');
