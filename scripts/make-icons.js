/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * The app icon set, from one drawing (lesson 28).
 *
 * The icon is DRAWN here as SVG and rendered to every PNG the app needs, so
 * the brand lives in one place and every size is pixel-exact:
 *
 *   assets/icon.png                      1024  iOS / fallback: glyph on the green tile
 *   assets/android-icon-foreground.png   1024  adaptive icon layer: glyph only, inside the safe zone
 *   assets/android-icon-background.png   1024  adaptive icon layer: the green tile
 *   assets/android-icon-monochrome.png   1024  Android 13+ themed icon: white silhouette
 *   assets/splash-icon.png               1024  splash: glyph only (Android 12+ masks it to a circle)
 *   assets/notification-icon.png           96  status bar: white silhouette (Android tints it)
 *   assets/favicon.png                     48  web
 *   assets/icon.svg                             the master drawing, for designers
 *
 * Why a glyph and no words: the painted logo (lamp, book, lotus and the name)
 * is lovely at 512px and mud at 48px, which is the size a launcher shows.
 * Modern icons are one bold shape on a simple ground. The lamp and the open
 * book ARE the brand (kanaku = accounts, vazhaku = practice), so they stay;
 * the wordmark stays on the auth screen, where there is room to read it.
 *
 * Rendering uses sharp (a dev dependency; librsvg inside), so run:
 *   node scripts/make-icons.js
 * and commit the PNGs. Expo reads the PNGs, never this file.
 */
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const SIZE = 1024;
const assets = path.join(__dirname, '..', 'assets');

// Brand colours (the theme's hero and primary greens, the wordmark's gold).
const GREEN_LIGHT = '#15966A';
const GREEN = '#0E5E42';
const GREEN_DEEP = '#0B3A2B';
const GOLD = '#D9A441';
const GOLD_DARK = '#B9801F';
const GOLD_LIGHT = '#FFE08A';
const CREAM = '#FFF6DC';
const FLAME_TOP = '#FFE27A';
const FLAME_BOTTOM = '#FF9A1F';

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${GREEN_LIGHT}"/>
      <stop offset="0.55" stop-color="${GREEN}"/>
      <stop offset="1" stop-color="${GREEN_DEEP}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFD66B" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFD66B" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bowl" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F2C14E"/>
      <stop offset="1" stop-color="${GOLD_DARK}"/>
    </linearGradient>
    <linearGradient id="flame" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${FLAME_TOP}"/>
      <stop offset="1" stop-color="${FLAME_BOTTOM}"/>
    </linearGradient>
  </defs>`;

/** The green tile with two faint rings, the motif the auth header also uses. */
const tile = `
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <circle cx="880" cy="160" r="270" fill="none" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="44"/>
  <circle cx="880" cy="160" r="140" fill="none" stroke="#FFFFFF" stroke-opacity="0.05" stroke-width="30"/>`;

/**
 * The glyph, drawn around (512, 563) in a 1024 box. `scale` grows it about
 * its own centre; `mono` draws one white silhouette for the themed icon and
 * the status bar, where Android keeps only the shape.
 */
function glyph(scale, mono) {
  const fill = (colour) => (mono ? '#FFFFFF' : colour);
  const transform = `translate(512 512) scale(${scale}) translate(-512 -563)`;
  const glow = mono ? '' : `<circle cx="512" cy="440" r="230" fill="url(#glow)"/>`;
  // Page lines give the cream pages some depth; a silhouette has no use for them.
  const pageLines = mono
    ? ''
    : `
    <g fill="none" stroke="#E6D3A0" stroke-width="9" stroke-linecap="round">
      <path d="M 306 676 C 360 660, 418 664, 466 690"/>
      <path d="M 306 708 C 360 692, 418 696, 466 722"/>
      <path d="M 718 676 C 664 660, 606 664, 558 690"/>
      <path d="M 718 708 C 664 692, 606 696, 558 722"/>
    </g>`;
  const spine = mono
    ? ''
    : `<path d="M 512 678 L 512 750" stroke="#B98A2C" stroke-opacity="0.6" stroke-width="10" stroke-linecap="round"/>`;
  const oil = mono ? '' : `<ellipse cx="512" cy="560" rx="96" ry="14" fill="#8A5A14" fill-opacity="0.45"/>`;
  const innerFlame = mono
    ? ''
    : `<path d="M 512 410 C 544 450, 548 486, 512 520 C 476 486, 480 450, 512 410 Z" fill="#FFF7D6" fill-opacity="0.9"/>`;

  return `
  <g transform="${transform}">
    ${glow}
    <!-- the book: a gold cover under cream pages -->
    <path d="M 512 700 C 430 648, 330 636, 236 664 L 236 752 C 330 724, 430 736, 512 788 C 594 736, 694 724, 788 752 L 788 664 C 694 636, 594 648, 512 700 Z" fill="${fill(GOLD)}"/>
    <path d="M 512 676 C 436 630, 346 620, 262 644 L 262 720 C 346 696, 436 706, 512 752 C 588 706, 678 696, 762 720 L 762 644 C 678 620, 588 630, 512 676 Z" fill="${fill(CREAM)}"/>
    ${pageLines}
    ${spine}
    <!-- the lamp: a bowl with a lit rim -->
    <path d="M 402 560 A 110 72 0 0 0 622 560 Z" fill="${mono ? '#FFFFFF' : 'url(#bowl)'}"/>
    <ellipse cx="512" cy="560" rx="110" ry="22" fill="${fill(GOLD_LIGHT)}"/>
    ${oil}
    <!-- the flame -->
    <path d="M 512 338 C 574 412, 586 470, 512 536 C 438 470, 450 412, 512 338 Z" fill="${mono ? '#FFFFFF' : 'url(#flame)'}"/>
    ${innerFlame}
  </g>`;
}

function svg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${defs}${body}</svg>`;
}

async function render(name, body, size = SIZE) {
  const file = path.join(assets, name);
  await sharp(Buffer.from(svg(body)))
    .resize(size, size)
    .png()
    .toFile(file);
  console.log(`wrote assets/${name} (${size}x${size})`);
}

(async () => {
  // The full icon: tile + glyph, a little larger than the adaptive safe zone allows.
  const full = tile + glyph(1.18, false);
  await render('icon.png', full);
  await render('favicon.png', full, 48);
  fs.writeFileSync(path.join(assets, 'icon.svg'), svg(full));
  console.log('wrote assets/icon.svg');

  // Adaptive icon layers. Android shows the centre 66% of the foreground, so
  // the glyph stays at scale 1 (it spans about 54% of the box).
  await render('android-icon-background.png', tile);
  await render('android-icon-foreground.png', glyph(1, false));
  await render('android-icon-monochrome.png', glyph(1, true));

  // Splash: glyph only on transparent, so on the pale page only the lamp and book fade in.
  await render('splash-icon.png', glyph(1.1, false));

  // Status bar: Android keeps the alpha channel and tints it with the plugin's colour.
  await render('notification-icon.png', glyph(1.45, true), 96);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
