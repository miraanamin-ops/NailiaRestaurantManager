// Metro with Sentry's settings: each bundle gets a debug id, so crash reports can be
// matched to the source maps the build uploads (see app.config.js).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
