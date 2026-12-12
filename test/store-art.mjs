// Makes the GamePix icon (512x512) and cover (1360x850) from live screenshots of the game. Needs `npm run dev`.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });

async function scene(w, h, { seed, dist, secs, cam }) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.goto(`http://localhost:5173/?seed=${seed}&dist=${dist}`);
  await page.waitForTimeout(1200);
  await page.keyboard.press('Enter');
  await page.evaluate(async (cam) => {
    window.__game.run.penguin.invuln = 1e9;
    if (cam) { const { CONFIG } = await import('/src/config.js'); Object.assign(CONFIG.camera.offset, cam.offset); CONFIG.camera.lookAhead = cam.lookAhead; }
  }, cam);
  const end = Date.now() + secs * 1000;
  while (Date.now() < end) {
    const g = await page.evaluate(() => ({ x: window.__game.run.penguin.x, tx: window.__game.targetX() }));
    await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
    if (g.tx - g.x > 0.4) await page.keyboard.down('KeyD'); else if (g.tx - g.x < -0.4) await page.keyboard.down('KeyA');
    await page.waitForTimeout(40);
  }
  await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD');
  // clean frame: hide the HUD and the speed-line canvas, keep the 3D scene
  await page.evaluate(() => {
    document.querySelector('#ui').style.display = 'none';
    const canvases = document.querySelectorAll('canvas'); canvases.forEach((c, i) => { if (i > 0) c.style.display = 'none'; });
  });
  await page.waitForTimeout(150);
  return page;
}

// ICON: close chase camera on the penguin, square, opaque, no title.
{
  const page = await scene(1024, 1024, { seed: 7, dist: 800, secs: 2.2, cam: { offset: { x: 0, y: 2.1, z: 4.4 }, lookAhead: 5 } });
  await page.screenshot({ path: 'store/icon-1024.png' });
  await page.close();
}
// COVER: wide gameplay frame with the title drawn over it.
{
  const page = await scene(1360, 850, { seed: 7, dist: 800, secs: 2.4 });
  await page.evaluate(() => {
    const t = document.createElement('div');
    t.innerHTML = 'Penguin<br>Plunge';
    t.style.cssText = "position:fixed;left:70px;top:70px;font:600 190px/0.92 'Fredoka',sans-serif;color:#fff;-webkit-text-stroke:16px #1F4E8C;paint-order:stroke fill;text-shadow:0 12px 0 #3F82BD;z-index:50;letter-spacing:2px";
    const s = document.createElement('div');
    s.textContent = 'Race down Frostpeak';
    s.style.cssText = "position:fixed;left:76px;top:440px;font:600 52px 'Fredoka',sans-serif;color:#1F4E8C;background:rgba(255,255,255,.85);padding:6px 24px;border-radius:18px;z-index:50";
    document.body.append(t, s);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'store/cover.png' });
  await page.close();
}
await browser.close();
console.log('done');
