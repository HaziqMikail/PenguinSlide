// Usage: node test/shot-at.mjs <out.png> <distance> [seed] [godmode]  — teleports the run to a distance and screenshots.
import { chromium } from 'playwright-core';
const [out, dist, seed = '5'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 200)); });
await page.goto(`http://localhost:5173/?seed=${seed}&dist=${dist}`);
await page.waitForTimeout(1200);
await page.keyboard.press('Enter');
await page.evaluate(() => { window.__game.run.penguin.invuln = 1e9; });   // screenshots only: don't die
for (let i = 0; i < 40; i++) {
  const g = await page.evaluate(() => ({ x: window.__game.run.penguin.x, tx: window.__game.targetX() }));
  await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
  if (g.tx - g.x > 0.4) await page.keyboard.down('KeyD'); else if (g.tx - g.x < -0.4) await page.keyboard.down('KeyA');
  await page.waitForTimeout(60);
}
await page.screenshot({ path: out });
console.log(await page.evaluate(() => { const g = window.__game; return JSON.stringify({ dist: g.run.distance | 0, cave: +g.cave.toFixed(2), calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }); }));
await browser.close();
