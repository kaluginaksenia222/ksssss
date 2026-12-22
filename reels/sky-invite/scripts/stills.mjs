// Кадры для проверки: node scripts/stills.mjs <папка> 1.2 2.8 5.5 …  (секунды)
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import path from "node:path";
const [out, ...times] = process.argv.slice(2);
const exe =
  "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const puppeteerInstance = await openBrowser("chrome", {
  browserExecutable: exe,
});
const composition = await selectComposition({
  serveUrl,
  id: "SkyInvite",
  puppeteerInstance,
});
const q = [...times];
await Promise.all(
  [0, 1, 2].map(async () => {
    while (q.length) {
      const t = q.shift();
      await renderStill({
        serveUrl,
        composition,
        puppeteerInstance,
        frame: Math.round(Number(t) * 30),
        scale: 0.33,
        imageFormat: "jpeg",
        output: path.join(out, `${Number(t).toFixed(2).padStart(5, "0")}.jpg`),
      });
    }
  }),
);
await puppeteerInstance.close({ silent: true });
