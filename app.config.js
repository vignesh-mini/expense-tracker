/**
 * Lesson 40, phase B: app.json stays the app's config; this file only ADJUSTS it per build.
 *
 * The bank SMS module (modules/kaasuplan-sms) declares RECEIVE_SMS and READ_SMS. Google Play
 * allows those only after a Permissions Declaration review, so the Play build (eas.json
 * "production" sets KAASUPLAN_SMS=off) blocks them; the module then reports itself unsupported
 * and the app hides the feature. The personal APK ("preview") keeps them.
 *
 * Expo passes app.json in as `config`; whatever this returns is the config the build uses.
 * Check the result with: npx expo config --type public
 */
module.exports = ({ config }) => {
  if (process.env.KAASUPLAN_SMS !== 'off') return config;
  return {
    ...config,
    android: {
      ...config.android,
      blockedPermissions: [
        ...(config.android?.blockedPermissions ?? []),
        'android.permission.RECEIVE_SMS',
        'android.permission.READ_SMS',
      ],
    },
  };
};
