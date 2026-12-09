// Webpack config shared by the Nest services: main.js runs the local server, lambda.js is the
// AWS Lambda entry point. Used from each service's webpack.config.js.
const { NxAppWebpackPlugin } = require("@nx/webpack/app-plugin");
const { join } = require("path");
const { IgnorePlugin } = require("webpack");

// Packages Nest loads only when installed. Leave them out of the bundle unless they are.
const optionalNestPackages =
  /^(@nestjs\/(microservices|websockets)|class-(transformer|validator))(\/|$)/;
const isMissing = (request) => {
  try {
    require.resolve(request);
    return false;
  } catch {
    return true;
  }
};

/** @param {string} service the folder name under services/ */
function nestServiceWebpackConfig(service) {
  return {
    output: {
      path: join(__dirname, "../../dist/services", service),
      clean: true,
      library: { type: "commonjs2" },
      ...(process.env.NODE_ENV !== "production" && {
        devtoolModuleFilenameTemplate: "[absolute-resource-path]",
      }),
    },
    // Expected when bundling Nest and express: optional dynamic requires, libraries without sources.
    ignoreWarnings: [/Critical dependency/, /Failed to parse source map/],
    plugins: [
      new NxAppWebpackPlugin({
        target: "node",
        compiler: "tsc",
        main: "./src/main.ts",
        additionalEntryPoints: [{ entryName: "lambda", entryPath: "./src/lambda.ts" }],
        tsConfig: "./tsconfig.app.json",
        // Bundle node_modules too: a Lambda zip has no node_modules folder.
        externalDependencies: "none",
        optimization: false,
        outputHashing: "none",
        generatePackageJson: false,
        sourceMap: true,
      }),
      new IgnorePlugin({
        checkResource: (request) => optionalNestPackages.test(request) && isMissing(request),
      }),
    ],
  };
}

module.exports = { nestServiceWebpackConfig };
