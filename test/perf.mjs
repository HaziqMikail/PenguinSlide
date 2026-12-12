import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto('http://localhost:5173/?seed=9&level=5');
await page.waitForTimeout(1000);
await page.keyboard.press('Enter');
for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(8000);
  console.log(await page.evaluate(() => { const g = window.__game, st = g.run.chunks.stats(); return JSON.stringify({ state: g.state, dist: g.run.distance | 0, hearts: g.run.hearts, heapMB: (performance.memory.usedJSHeapSize / 1e6).toFixed(1), geos: g.renderer.info.memory.geometries, ...st }); }));
  await page.evaluate(() => { const g = window.__game; g.run.hearts = 3; });
}
await browser.close();
