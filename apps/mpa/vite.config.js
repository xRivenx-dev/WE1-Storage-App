import tailwindcss from "@tailwindcss/vite";
import { sync as globSync } from "glob";
import { resolve } from "path";
import { defineConfig } from "vite";

const htmlFiles = globSync("html/**/*.html");
const input = Object.fromEntries(
  htmlFiles.map((file) => {
    const name = file.replace(/^html\//, "").replace(/\.html$/, "");
    return [name, resolve(__dirname, file)];
  }),
);

input.main = resolve(__dirname, "index.html");

/**
 * @returns {import("vite").PluginOption}
 */
function injectRybbitPlugin() {
  return {
    name: "inject-rybbit",
    apply: "build",
    transformIndexHtml(html) {
      const script = `<script src="https://rybbit-ksckc8840gwcs44wckkcgk80.app.jospace.de/api/script.js" data-site-id="1" defer></script>`;
      return html.replace("</head>", `${script}\n</head>`);
    },
  };
}

/**
 * @returns {import("vite").PluginOption}
 */
function injectRuntimeConfigPlugin() {
  return {
    name: "inject-runtime-config",
    apply: "build",
    transformIndexHtml(html) {
      const script = `<script src="/config.js"></script>`;
      return html.replace("<head>", `<head>\n${script}`);
    },
  };
}

export default defineConfig({
  root: ".",
  publicDir: "public",
  plugins: [tailwindcss(), injectRybbitPlugin(), injectRuntimeConfigPlugin()],
  build: {
    outDir: "dist",
    emptyDirBeforeWrite: true,
    rollupOptions: {
      input,
    },
  },
  server: {
    port: 3001,
  },
});
