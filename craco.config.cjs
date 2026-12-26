const webpack = require("webpack");

// Only these settings may become part of the public website. Everybody can read them.
// A new name has to be added here on purpose. Everything else stays out, whatever it is called.
const PUBLIC_SETTINGS = require("./public-settings.json");

module.exports = {
  webpack: {
    configure: (webpackConfig) => {
      for (const plugin of webpackConfig.plugins) {
        for (const values of [plugin?.definitions?.["process.env"], plugin?.replacements]) {
          if (!values || typeof values !== "object") continue;
          for (const key of Object.keys(values)) if (/^REACT_APP_/i.test(key) && !PUBLIC_SETTINGS.includes(key)) delete values[key];
        }
      }
      webpackConfig.resolve.fallback = {
        ...webpackConfig.resolve.fallback,
        buffer: require.resolve("buffer/"),
        crypto: require.resolve("crypto-browserify"),
        stream: require.resolve("stream-browserify"),
        assert: require.resolve("assert/"),
        process: require.resolve("process/browser.js"),
        http: false,
        https: false,
        os: false,
        url: false,
        zlib: false,
      };
      webpackConfig.plugins = [
        ...webpackConfig.plugins,
        new webpack.ProvidePlugin({
          Buffer: ["buffer", "Buffer"],
          process: "process/browser.js",
        }),
      ];
      return webpackConfig;
    },
  },
};
