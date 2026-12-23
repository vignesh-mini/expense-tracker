/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * The app icon set, from one emblem (lesson 28).
 *
 * The KaasuPlan emblem (assets/emblem.png: a gold rupee coin, rising bars and
 * an arrow on a navy-to-blue tile, drawn by scripts/make-emblem.js) is the
 * single source. Until the rename it was the designer's KV "Growth Emblem".
 * This script cuts every PNG the app needs from it, so the brand lives in one
 * file and every size is made the same way:
 *
 *   assets/icon.png                      1024  iOS / fallback: the emblem, corners filled navy
 *   assets/android-icon-foreground.png   1024  adaptive icon layer: the emblem, inside the safe zone
 *   assets/android-icon-background.png   1024  adaptive icon layer: the navy-to-blue ground
 *   assets/android-icon-monochrome.png   1024  Android 13+ themed icon: the mark as a white silhouette
 *   assets/splash-icon.png               1024  splash: the rounded emblem on transparent
 *   assets/notification-icon.png           96  status bar: the mark's silhouette (Android tints it)
 *   assets/favicon.png                     48  web
 *
 * The emblem is a raster with BLACK rounded corners (no alpha), so the script
 * first masks it to its own rounded tile. Silhouettes cannot be "drawn" from a
 * painting, so they are LIFTED from it: the gold coin and the white bars are
 * warm (high red, blue no higher than red) and the ground is blue, so warmth
 * becomes alpha; the navy rupee sign stays a hole in the coin.
 *
 * Rendering uses sharp (a dev dependency), so run:
 *   node scripts/make-emblem.js && node scripts/make-icons.js
 * and commit the PNGs. Expo reads the PNGs, never this file.
 */
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const SIZE = 1024;
const assets = path.join(__dirname, '..', 'assets');
const EMBLEM = path.join(assets, 'emblem.png');

// The emblem's own ground: its darkest edge and its lit upper-right edge.
const NAVY = '#04234A';
const BLUE = '#14508F';

// Measured on the 1254px source: the tile fills the square and the black starts
// 74px in along the diagonal, so the corner radius is 74 / (1 - 1/sqrt 2) ≈ 253.
const CORNER = 253 / 1254;

// The coin, bars and arrow inside the emblem (source pixels), for the silhouettes.
// make-emblem.js draws them inside this box; change both together.
const MARK = { left: 195, top: 165, width: 945, height: 830 };

/** A rounded-rectangle mask, white where the tile is. */
function roundedMask(size, radius) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`,
  );
}

/** The navy-to-blue ground, the same diagonal light as the emblem. */
function ground(size) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${BLUE}"/>
      </linearGradient></defs>
      <rect width="${size}" height="${size}" fill="url(#g)"/>
    </svg>`,
  );
}

/** The emblem at `size`, its black corners made transparent. */
async function roundedEmblem(size) {
  return sharp(EMBLEM)
    .resize(size, size)
    .ensureAlpha()
    .composite([{ input: roundedMask(size, Math.round(size * CORNER)), blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/**
 * The mark lifted off its tile, fitted into `inner` px: warm pixels (coin, bars,
 * arrow) keep their alpha, the blue ground becomes transparent. `white` paints
 * every kept pixel white (the silhouettes); otherwise the colours stay (the
 * adaptive foreground, which sits on its own ground layer).
 */
async function liftMark(inner, white) {
  const { data, info } = await sharp(EMBLEM)
    .extract(MARK)
    .resize(inner, inner, { fit: 'contain', background: '#000' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
    // Warmth: red, minus however much bluer than red the pixel is. White and
    // the shaded gold score high; the blue ground and the blue bars go negative.
    const warmth = data[i] - Math.max(0, data[i + 2] - data[i]);
    // A soft ramp (90..150) instead of a hard cut keeps the edges anti-aliased.
    const alpha = Math.max(0, Math.min(255, ((warmth - 90) / 60) * 255));
    out[o] = white ? 255 : data[i];
    out[o + 1] = white ? 255 : data[i + 1];
    out[o + 2] = white ? 255 : data[i + 2];
    out[o + 3] = alpha;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}

/** `layer` centred on a transparent (or `background`) square of `size`. */
async function onSquare(layer, size, background) {
  const base = background
    ? sharp(background).resize(size, size)
    : sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  return base
    .composite([{ input: layer, gravity: 'centre' }])
    .png()
    .toBuffer();
}

async function write(name, buffer, size = SIZE) {
  await sharp(buffer).resize(size, size).png().toFile(path.join(assets, name));
  console.log(`wrote assets/${name} (${size}x${size})`);
}

(async () => {
  // The full icon: the emblem edge to edge, its corners filled with the ground
  // (iOS wants no transparency and masks its own squircle anyway).
  const full = await onSquare(await roundedEmblem(SIZE), SIZE, ground(SIZE));
  await write('icon.png', full);
  await write('favicon.png', full, 48);

  // Adaptive icon layers. The background layer IS the tile's ground, so the
  // foreground is the mark alone (not the whole rounded emblem, which read as a
  // tile inside a tile). Launchers show the centre 66% and may mask it to a
  // circle, so the mark fits 48%: the arrow tip keeps a margin inside a circle.
  await write('android-icon-background.png', ground(SIZE));
  await write('android-icon-foreground.png', await onSquare(await liftMark(Math.round(SIZE * 0.48), false), SIZE));
  await write('android-icon-monochrome.png', await onSquare(await liftMark(Math.round(SIZE * 0.5), true), SIZE));

  // Splash: the rounded emblem on transparent, so the pale page shows around
  // it. Android 12+ masks the splash icon to a circle, hence the same 60%.
  await write('splash-icon.png', await onSquare(await roundedEmblem(Math.round(SIZE * 0.6)), SIZE));

  // Status bar: Android keeps the alpha channel and tints it with the plugin's colour.
  await write('notification-icon.png', await onSquare(await liftMark(Math.round(SIZE * 0.9), true), SIZE), 96);

  // Lesson 31: the Play listing assets. The listing icon must be 512px and under
  // 1 MB; the feature graphic (1024x500) is the banner above the screenshots:
  // the emblem beside the wordmark on the same navy-to-blue ground, so the
  // store page matches the app icon.
  const store = path.join(__dirname, '..', 'store');
  fs.mkdirSync(store, { recursive: true });
  await sharp(full)
    .resize(512, 512)
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(store, 'icon-512.png'));
  console.log('wrote store/icon-512.png (512x512)');
  const banner = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
      <defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${BLUE}"/>
      </linearGradient></defs>
      <rect width="1024" height="500" fill="url(#g)"/>
    </svg>`,
  );
  // The wordmark is TEXT in the app's typeface (Manrope ExtraBold), white "Kaasu" and gold
  // "Plan" like the login screen; sharp renders it with Pango from the font file itself.
  const wordmark = await sharp({
    text: {
      text: '<span foreground="#FFFFFF">Kaasu</span><span foreground="#E9BE4A">Plan</span>',
      fontfile: require.resolve('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'),
      font: 'Manrope ExtraBold',
      width: 440,
      height: 120,
      rgba: true,
    },
  })
    .png()
    .toBuffer();
  const tagline = await sharp({
    text: {
      // the login screen's tagline; a point size (not a box) so it stays small under the name
      text: '<span foreground="#B8DCCB">Learn · Calculate · Grow</span>',
      fontfile: require.resolve('@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf'),
      font: 'Manrope SemiBold 22',
      dpi: 96,
      rgba: true,
    },
  })
    .png()
    .toBuffer();
  const wordmarkHeight = (await sharp(wordmark).metadata()).height;
  await sharp(banner)
    .composite([
      { input: await roundedEmblem(340), left: 96, top: 80 },
      { input: wordmark, left: 500, top: 250 - Math.round(wordmarkHeight / 2) - 20 },
      { input: tagline, left: 506, top: 250 + Math.round(wordmarkHeight / 2) - 4 },
    ])
    .png()
    .toFile(path.join(store, 'feature-graphic.png'));
  console.log('wrote store/feature-graphic.png (1024x500)');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
