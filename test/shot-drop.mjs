import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto('http://localhost:5173/?seed=7&dist=800');
await page.waitForTimeout(1200);
await page.keyboard.press('Enter');
await page.evaluate(() => { window.__game.run.penguin.invuln = 1e9; });
let shot = false;
for (let i = 0; i < 80 && !shot; i++) {
  const g = await page.evaluate(() => { const gm = window.__game; let falling = 0; for (const c of gm.run.chunks.chunks) for (const e of c.entries) if (e.kind === 'pickup' && e.fall) falling++; return { x: gm.run.penguin.x, tx: gm.targetX(), falling }; });
  await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
  if (g.tx - g.x > 0.4) await page.keyboard.down('KeyD'); else if (g.tx - g.x < -0.4) await page.keyboard.down('KeyA');
  if (g.falling >= 2 && i > 10) { await page.screenshot({ path: 'shots/drop.png' }); shot = true; console.log('captured with', g.falling, 'gifts falling'); }
  await page.waitForTimeout(40);
}
await page.waitForTimeout(150);
await browser.close();
