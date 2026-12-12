// Fast-forward through several zone changes in the real browser and watch heap / pooled counts / draw calls.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto('http://localhost:5173/?seed=8&dist=1800');
await page.waitForTimeout(1000);
await page.keyboard.press('Enter');
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => { const g = window.__game; g.run.penguin.invuln = 1e9; g.run.hearts = 3; });
  for (let k = 0; k < 20; k++) {
    const g = await page.evaluate(() => ({ x: window.__game.run.penguin.x, tx: window.__game.targetX() }));
    await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
    if (g.tx - g.x > 0.4) await page.keyboard.down('KeyD'); else if (g.tx - g.x < -0.4) await page.keyboard.down('KeyA');
    await page.waitForTimeout(50);
  }
  console.log(await page.evaluate(() => { const g = window.__game, st = g.run.chunks.stats(); return JSON.stringify({ dist: g.run.distance | 0, zone: g.run.chunks.chunks[2]?.spec.zone, cave: +g.cave.toFixed(2), heapMB: (performance.memory.usedJSHeapSize / 1e6).toFixed(1), geos: g.renderer.info.memory.geometries, calls: g.renderer.info.render.calls, ...st, caves: g.run.chunks.cavePool.created }); }));
  // jump ahead ~900m by rebuilding the run at a later distance (also exercises the zone boundaries)
  await page.evaluate((n) => { const g = window.__game; g.run.start(g.seed, 1800 + (n + 1) * 800); g.run.penguin.invuln = 1e9; }, i);
}
await browser.close();
