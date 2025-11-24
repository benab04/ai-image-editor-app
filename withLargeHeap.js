const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withLargeHeap(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;
    const app = androidManifest.manifest.application[0];
    // Enable largeHeap to allow 2GB+ model loading
    app.$['android:largeHeap'] = 'true'; 
    return config;
  });
};