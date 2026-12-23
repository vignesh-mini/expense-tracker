/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * The KaasuPlan emblem (lesson 31, the rename): DRAWN here as SVG and rendered
 * to assets/emblem.png, the single source scripts/make-icons.js cuts every
 * icon from. Run this first, then make-icons:
 *
 *   node scripts/make-emblem.js && node scripts/make-icons.js
 *
 * The picture says the name: a gold coin with the rupee sign ("kaasu", money)
 * and white bars rising beside it under an arrow ("plan", where it is going),
 * on the same navy-to-blue tile the old emblem used, so the adaptive-icon
 * ground and the feature graphic keep their colours.
 *
 * No words on the icon: at launcher size (about 48 dp) text is a smudge, so
 * the name lives in the wordmark (login screen, feature graphic) instead.
 *
 * make-icons lifts the monochrome and notification silhouettes from WARM pixels
 * (gold and white) against the blue ground, so everything that belongs to the
 * mark is gold or white, and the rupee sign is cut out of the coin in navy.
 * The geometry below matches make-icons' MARK box; change both together.
 */
const path = require('path');
const sharp = require('sharp');

const S = 1254; // the source size make-icons was measured on
const R = 253; // its corner radius
const NAVY = '#04234A';
const BLUE = '#14508F';
const GOLD_LIGHT = '#F7D774';
const GOLD = '#D9A92E';
const GOLD_DARK = '#A87A12';
const WHITE = '#FFFFFF';

// The coin, left of centre; the bars and the arrow to its right.
const COIN = { cx: 500, cy: 690, r: 290 };
const BARS = [
  { x: 845, h: 170 },
  { x: 945, h: 290 },
  { x: 1045, h: 410 },
];
const BAR_W = 70;
const BAR_BOTTOM = 980;

/** The rupee sign drawn as strokes, centred on (0, 0) and about 320 tall. */
const RUPEE = `
  <g fill="none" stroke="${NAVY}" stroke-width="40">
    <path d="M -100 -150 H 100" />
    <path d="M -100 -78 H 100" />
    <path d="M -100 -150 H -18 A 86 86 0 0 1 -18 22 H -100" stroke-linejoin="round" />
    <path d="M -55 22 L 95 170" stroke-linecap="round" />
  </g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <linearGradient id="ground" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="${NAVY}"/>
      <stop offset="1" stop-color="${BLUE}"/>
    </linearGradient>
    <radialGradient id="coin" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="${GOLD_LIGHT}"/>
      <stop offset="0.55" stop-color="${GOLD}"/>
      <stop offset="1" stop-color="${GOLD_DARK}"/>
    </radialGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${WHITE}"/>
      <stop offset="1" stop-color="#DCE8F7"/>
    </linearGradient>
    <linearGradient id="light" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <!-- black outside the tile, like the designer's raster; make-icons masks it off -->
  <rect width="${S}" height="${S}" fill="#000"/>
  <rect width="${S}" height="${S}" rx="${R}" fill="url(#ground)"/>
  <!-- a soft diagonal light across the upper left, for depth -->
  <path d="M 0 ${R} Q 0 0 ${R} 0 H 760 L 0 760 Z" fill="url(#light)"/>

  <!-- coin: gold disc, an engraved inner ring, the rupee sign cut out in navy -->
  <circle cx="${COIN.cx}" cy="${COIN.cy}" r="${COIN.r}" fill="url(#coin)"/>
  <circle cx="${COIN.cx}" cy="${COIN.cy}" r="${COIN.r - 34}" fill="none" stroke="${GOLD_DARK}" stroke-width="12" stroke-opacity="0.55"/>
  <g transform="translate(${COIN.cx + 4} ${COIN.cy - 8})">${RUPEE}</g>

  <!-- the plan: three rising bars -->
  ${BARS.map(
    (b) => `<rect x="${b.x}" y="${BAR_BOTTOM - b.h}" width="${BAR_W}" height="${b.h}" rx="18" fill="url(#bar)"/>`,
  ).join('\n  ')}

  <!-- and the arrow that climbs over them -->
  <path d="M 700 470 Q 900 430 1060 250" fill="none" stroke="${GOLD}" stroke-width="40" stroke-linecap="round"/>
  <path d="M 1110 190 L 1112 330 L 990 262 Z" fill="${GOLD}" stroke="${GOLD}" stroke-width="16" stroke-linejoin="round"/>
</svg>`;

sharp(Buffer.from(svg))
  .png()
  .toFile(path.join(__dirname, '..', 'assets', 'emblem.png'))
  .then(() => console.log(`wrote assets/emblem.png (${S}x${S})`))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
