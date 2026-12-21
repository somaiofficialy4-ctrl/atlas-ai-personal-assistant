import { build } from "esbuild";
import { copyFileSync, writeFileSync } from "node:fs";
const main = await build({
  metafile: true,
  entryPoints: ["src/main.ts", "src/preload.ts"],
  bundle: true,
  platform: "node",
  external: ["electron"],
  outdir: "dist",
  outExtension: { ".js": ".cjs" },
});
const renderer = await build({
  metafile: true,
  entryPoints: ["src/ui.tsx"],
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  outdir: "dist",
});
copyFileSync("src/index.html", "dist/index.html");

writeFileSync(
  "dist/build-meta.json",
  JSON.stringify([main.metafile, renderer.metafile]),
);
