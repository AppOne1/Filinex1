const config = {
  appId: 'ir.filelinx.app',
  appName: 'فایلینکس',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    buildOptions: {
      keystorePath: 'android-release/filinex-release.keystore',
      keystoreAlias: 'filinex',
      releaseType: 'APK',
    },
  },
};

export default config;
