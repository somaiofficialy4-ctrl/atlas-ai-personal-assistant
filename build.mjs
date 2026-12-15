import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["src/main.ts", "src/preload.ts"],
  bundle: true,
  platform: "node",
  external: ["electron"],
  outdir: "dist",
  outExtension: { ".js": ".cjs" },
});
await build({
  entryPoints: ["src/ui.tsx"],
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  outdir: "dist",
});
copyFileSync("src/index.html", "dist/index.html");
