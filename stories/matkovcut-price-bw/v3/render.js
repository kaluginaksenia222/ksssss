// node render.js → out/matkovcut_bw_v3_1..3.png (2160×3840)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: 3240, height: 1920 },
    deviceScaleFactor: 2,
  });
  await p.goto("file://" + __dirname + "/index.html");
  await p.evaluate(() => document.fonts.ready);
  const s = await p.$$("section");
  for (let i = 0; i < s.length; i++)
    await s[i].screenshot({ path: `${__dirname}/out/matkovcut_bw_v3_${i + 1}.png` });
  await b.close();
})();
