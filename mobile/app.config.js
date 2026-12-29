// Settings that come from the environment rather than app.json (step 50, phase 4).
// Sign in with Google needs the iOS client's "reversed client ID" as a URL scheme
// (Google Cloud > Credentials > the iOS OAuth client, e.g.
// com.googleusercontent.apps.1234-abcd). Until it's set, the Google sign-in plugin is
// left out so builds still work, and the app hides the Google button.
//   EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME  com.googleusercontent.apps....
// Crash reports (Sentry): the plugin is always in, so the native crash handler is built
// into every build. With SENTRY_AUTH_TOKEN (an EAS secret) the build uploads source maps
// and debug files, so stack traces show our code; without it the upload is skipped and
// the build still works. The app only sends reports when EXPO_PUBLIC_SENTRY_DSN is set.
//   SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT  (EAS environment variables)
module.exports = ({ config }) => {
  const scheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
  const plugins = [...(config.plugins ?? [])];
  if (scheme) plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: scheme }]);
  plugins.push([
    '@sentry/react-native',
    {
      organization: process.env.SENTRY_ORG || undefined,
      project: process.env.SENTRY_PROJECT || undefined,
      disableAutoUpload: !process.env.SENTRY_AUTH_TOKEN,
    },
  ]);
  return { ...config, plugins };
};
