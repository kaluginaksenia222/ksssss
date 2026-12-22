// node scripts/capcut-assets.mjs <папка> — подписи PNG и раскладка layout.json
import {bundle} from '@remotion/bundler';
import {getCompositions, renderStill} from '@remotion/renderer';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
const out = path.resolve(process.argv[2]);
const browserExecutable = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const comps = await getCompositions(serveUrl, {browserExecutable});
const get = (id) => comps.find((c) => c.id === id);
writeFileSync(`${out}/layout.json`, JSON.stringify(get('CapTitles').defaultProps, null, 1));
await renderStill({composition: get('CapLabels'), serveUrl, output: `${out}/labels.png`, imageFormat: 'png', browserExecutable});
console.log(get('CapTitles').durationInFrames, get('CapJoins').durationInFrames);
process.exit(0);
