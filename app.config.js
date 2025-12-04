import 'dotenv/config';
import appJson from './app.base.json';

// app.config.js reads environment variables (from .env during local dev)
// and injects them into Expo's `extra` so `Constants.expoConfig.extra` is available
// at runtime. This keeps secrets out of source control (use EAS secrets for
// production).

const extra = {
  ...(appJson.expo.extra || {}),
  CLERK_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_ADOBE_API_BASECLERK_PUBLISHABLE_KEY ,
};

export default {
  ...appJson,
  expo: {
    ...appJson.expo,
    extra,
    ios: {
      bundleIdentifier: "com.anonymous.photoshop"
    },
    android: {
      package: "com.anonymous.photoshop"
    },
    web: {
      output: "static"
    }
  },
};