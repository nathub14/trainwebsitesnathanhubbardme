// Motion + perf probe: takes two screenshots 4s apart and measures FPS.
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: process.env.SHOT_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(5000);
await page.screenshot({ path: 'shots/motion-a.png' });
const fps = await page.evaluate(() => new Promise((res) => {
  let frames = 0;
  const t0 = performance.now();
  const tick = () => {
    frames++;
    if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
    else res(frames / ((performance.now() - t0) / 1000));
  };
  requestAnimationFrame(tick);
}));
await page.screenshot({ path: 'shots/motion-b.png' });
console.log('FPS (headless, software GL likely):', fps.toFixed(1));
await browser.close();
