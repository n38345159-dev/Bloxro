// Makes the pictures of the ready-made things (public/img/kit) and of the starter games (public/img).
// Run it again after changing shared/kit.js or shared/templates.js. It needs Playwright and a running
// server:  npm start   and then   npm run pictures   (add names to only make those: npm run pictures tree obby)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const IMG = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/img'), URL = process.env.BLOXRO || 'http://localhost:3000', only = process.argv.slice(2);
// where the camera stands and what it looks at
const CAMS = { baseplate: [[20, 13, 26], [0, 0, -2]], obby: [[24, 21, 30], [-2, 3, -22]], factory: [[17, 21, 36], [0, 4, -10]], coins: [[30, 20, 40], [-2, 1, -4]], zombies: [[20, 11, 26], [-8, 3, -10]], hangout: [[27, 14, 38], [0, 4, -5]], shop: [[-18, 14, 36], [6, 7, -8]], arena: [[21, 15, 42], [-1, 4, 0]], fling: [[44, 32, 58], [0, -2, 0]] };
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on('pageerror', e => console.log(e.message)); page.setDefaultTimeout(60000);
await page.addInitScript(() => { localStorage.setItem('bloxro.settings', '{"gfx":"high","vol":0}'); }); // the prettiest pictures
await page.goto(URL + '/studio?make'); await page.waitForFunction(() => window.studio);
const write = (file, data) => { fs.mkdirSync(path.dirname(path.join(IMG, file)), { recursive: true }); fs.writeFileSync(path.join(IMG, file), Buffer.from(data.split(',')[1], 'base64')); console.log(file, Math.round(fs.statSync(path.join(IMG, file)).size / 102.4) / 10 + ' KB'); };
const keys = await page.evaluate(() => studio.PREFABS.map(f => f.key)); await page.evaluate(() => { studio.ed.paused = true; });
for (const k of keys) if (!only.length || only.includes(k)) write(`kit/${k}.webp`, await page.evaluate(id => studio.shot(studio.PREFABS.find(f => f.key === id).make()), k));
await page.evaluate(() => { studio.ed.paused = false; });
for (const [k, [pos, look]] of Object.entries(CAMS)) if (!only.length || only.includes(k)) {
  const u = await page.evaluate(async ([id, from, to]) => { studio.openGame(studio.TEMPLATES[id].make()); studio.ed.view(from, to); for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame); return studio.picture(1280, 720); }, [k, pos, look]);
  write(k + '.jpg', await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 640, 360); return c.toDataURL('image/jpeg', 0.86); }, u));
}
await browser.close();
