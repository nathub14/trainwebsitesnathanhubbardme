// Screenshot harness: node tools/shot.mjs [url] [outfile] [waitMs] [scrollY]
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173';
const out = process.argv[3] ?? 'shots/shot.png';
const waitMs = Number(process.argv[4] ?? 2500);
const scrollY = Number(process.argv[5] ?? 0);

const channel = process.env.SHOT_CHANNEL || 'msedge';
const browser = await chromium.launch({ channel, headless: process.env.SHOT_HEADED !== '1' });
const page = await browser.newPage({
  viewport: {
    width: Number(process.env.SHOT_W || 1600),
    height: Number(process.env.SHOT_H || 900),
  },
});
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'networkidle' });
if (scrollY > 0) await page.evaluate((y) => window.scrollTo(0, y), scrollY);
await page.waitForTimeout(waitMs);
await page.screenshot({ path: out });
if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
else console.log('OK no console errors');
await browser.close();
