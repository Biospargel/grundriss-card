// Baut dist/grundriss-card.js (Karten-Elemente) und dist/grundriss-editor.js (Editor) – ohne Fremdcode, ohne CDN.
import { build } from "esbuild";
import { readFileSync, copyFileSync, mkdirSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const common = {
  bundle: true,
  format: "iife",
  target: "es2022",
  legalComments: "none",
  define: { __VERSION__: JSON.stringify(pkg.version) },
  logLevel: "info",
};

mkdirSync("dist", { recursive: true });
await build({ ...common, entryPoints: ["src/elements/index.ts"], outfile: "dist/grundriss-card.js", minify: true, sourcemap: false });
await build({ ...common, entryPoints: ["src/editor/main.js"], outfile: "dist/grundriss-editor.js", minify: false });
copyFileSync("src/editor/editor.html", "dist/editor.html");
copyFileSync("src/editor/editor.css", "dist/editor.css");
