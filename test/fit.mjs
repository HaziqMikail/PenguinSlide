// Does every menu screen and the HUD fit a small iframe-sized window with nothing cut?
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
for (const [w, h] of [[800, 450], [640, 480]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.goto('http://localhost:5173/?seed=7');
  await page.waitForTimeout(1200);
  const measure = (label) => page.evaluate((label) => {
    const el = document.querySelector('.screen.show') || document.querySelector('.hud');
    if (!el) return `${label}: nothing visible`;
    let top = 1e9, bottom = -1e9, left = 1e9, right = -1e9;
    for (const c of el.querySelectorAll('*')) { const r = c.getBoundingClientRect(); if (!r.width || !r.height) continue; top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); left = Math.min(left, r.left); right = Math.max(right, r.right); }
    const cut = top < -1 || bottom > innerHeight + 1 || left < -1 || right > innerWidth + 1;
    return `${label}: content ${Math.round(top)}..${Math.round(bottom)} of ${innerHeight}px high, ${Math.round(left)}..${Math.round(right)} of ${innerWidth}px wide -> ${cut ? 'CUT' : 'fits'}`;
  }, label);
  console.log(`--- ${w}x${h}`);
  console.log(await measure('title'));
  await page.click('[data-a="how"]'); console.log(await measure('how to play'));
  await page.click(".screen.show [data-a=back]"); await page.click("[data-a=credits]"); console.log(await measure('credits'));
  await page.click(".screen.show [data-a=back]"); await page.click("[data-a=start]"); await page.waitForTimeout(600);
  console.log(await measure('HUD'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); console.log(await measure('pause'));
  await page.evaluate(() => { const g = window.__game; g.state = 'playing'; g.menus.hide(); g.gameOver(); }); await page.waitForTimeout(200); console.log(await measure('game over'));
  await page.screenshot({ path: `shots/fit-${w}x${h}-over.png` });
  await page.close();
}
await browser.close();
