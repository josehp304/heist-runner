import { Config } from '@remotion/cli/config';

// Render with the system's Microsoft Edge instead of downloading Chrome Headless Shell.
// Override with REMOTION_BROWSER=<path to chrome/edge>, or delete this line to let Remotion download its own.
Config.setBrowserExecutable(process.env.REMOTION_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCodec('h264');
Config.setCrf(16);
Config.setConcurrency(4);

// The video imports the app's real <Pip> mascot (../app/src/components/bits.tsx). Make every import of
// React resolve to this project's copy so there is only one React in the bundle.
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...(config.resolve?.alias ?? {}),
      react: require.resolve('react').replace(/[\/]index\.js$/, ''),
      'react-dom': require.resolve('react-dom').replace(/[\/]index\.js$/, ''),
    },
  },
}));
