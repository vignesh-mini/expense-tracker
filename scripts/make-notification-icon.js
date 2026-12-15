/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Builds assets/notification-icon.png (lesson 28).
 *
 * Android draws the SMALL notification icon as a silhouette: it keeps only the
 * alpha channel and tints it with the colour from the expo-notifications
 * plugin config. The image must therefore be all white on a transparent
 * background (96x96), or Android shows a blank square. Our app icon is a full
 * colour painting, so this script derives a silhouette from it: the lamp and
 * open book at the top of assets/logo.png, with bright pixels (pages, flame,
 * glow) kept and the dark green background made transparent. A soft ramp
 * between the two thresholds keeps the edges anti-aliased.
 *
 * Run once, commit the output, re-run only when the logo changes:
 *   node scripts/make-notification-icon.js
 *
 * jimp-compact is not a direct dependency; it ships with @expo/image-utils,
 * which Expo uses to generate the app icons, so it is always present.
 */
const path = require('path');
const Jimp = require('jimp-compact');

const LOW = 120; // luminance where alpha starts to rise
const HIGH = 190; // luminance where alpha is full
const root = path.join(__dirname, '..');
const source = path.join(root, 'assets/logo.png');
const target = path.join(root, 'assets/notification-icon.png');

(async () => {
  const img = await Jimp.read(source);
  // the lamp + book region of the 512px logo, above the wordmark
  img.crop(36, 20, 440, 235);
  img.scan(0, 0, img.bitmap.width, img.bitmap.height, function keepBright(x, y, idx) {
    const d = this.bitmap.data;
    const lum = 0.2126 * d[idx] + 0.7152 * d[idx + 1] + 0.0722 * d[idx + 2];
    const t = Math.max(0, Math.min(1, (lum - LOW) / (HIGH - LOW)));
    d[idx] = 255;
    d[idx + 1] = 255;
    d[idx + 2] = 255;
    d[idx + 3] = Math.round(t * d[idx + 3]);
  });
  // keep the aspect ratio inside a square with transparent padding
  img.contain(96, 96);
  await img.writeAsync(target);
  console.log(`wrote ${path.relative(root, target)} (${img.bitmap.width}x${img.bitmap.height})`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
