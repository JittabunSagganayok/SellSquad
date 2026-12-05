import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = resolve(root, "dist");
mkdirSync(outdir, { recursive: true });

copyFileSync(resolve(root, "public/manifest.json"), resolve(outdir, "manifest.json"));
copyFileSync(resolve(root, "public/popup.html"), resolve(outdir, "popup.html"));

const isWatch = process.argv.includes("--watch");

const buildOptions = {
  entryPoints: [
    resolve(root, "src/background.ts"),
    resolve(root, "src/content.ts"),
    resolve(root, "src/popup.ts"),
  ],
  bundle: true,
  outdir,
  format: "iife",
  target: "chrome120",
  sourcemap: true,
};

if (isWatch) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  console.log("⚡ SellSquad Chrome Extension watching -> dist/");
} else {
  await esbuild.build(buildOptions);
  console.log("⚡ SellSquad Chrome Extension built -> apps/extension/dist");
}
