import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 420, height: 860 } });
page.on('console', (m) => console.log('[console]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e));
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
await page.waitForTimeout(6000);
const state = await page.evaluate(() => ({
  ready: document.body.classList.contains('ready'),
  veilGone: document.getElementById('veil')?.classList.contains('gone'),
  canvas: !!document.querySelector('canvas.webgl'),
  webgl: (() => {
    try {
      const c = document.createElement('canvas');
      return !!c.getContext('webgl2');
    } catch { return false; }
  })(),
}));
console.log(JSON.stringify(state));
await browser.close();
