// Usage: node test/shot.mjs <out.png> [seconds-in-game] [url-params]  (needs the dev server on :5173)
import { chromium } from 'playwright-core';
const [out, secs = '0', params = 'seed=5'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await page.goto(`http://localhost:5173/?${params}`);
await page.waitForTimeout(1500);
if (Number(secs) > 0) {
  await page.keyboard.press('Enter');
  const end = Date.now() + Number(secs) * 1000;
  while (Date.now() < end) {
    const g = await page.evaluate(() => { const r = window.__game.run, p = r.penguin; return { x: p.x, tx: window.__game.targetX() }; });
    await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
    if (g.tx - g.x > 0.4) await page.keyboard.down('KeyD'); else if (g.tx - g.x < -0.4) await page.keyboard.down('KeyA');
    await page.waitForTimeout(40);
  }
}
await page.screenshot({ path: out });
console.log(await page.evaluate(() => { const g = window.__game; return JSON.stringify({ state: g.state, hearts: g.run.hearts, dist: g.run.distance | 0, calls: g.renderer.info.render.calls }); }));
await browser.close();
