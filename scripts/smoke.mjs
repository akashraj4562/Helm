// Visits every route and fails on an uncaught error, a Vite error overlay, or a missing <h1>.
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const ai = ['/today', '/decisions', '/studio', '/simulate', '/scale', '/adanalytics', '/brand/campaigns', '/brand/audiences', '/brand/store', '/brand/wallet', '/selection', '/playground', '/pnl', '/growth', '/cash', '/wins', '/policy', '/console', '/architecture'];
const mods = Array.from({ length: 31 }, (_, i) => `/m/m${String(i + 1).padStart(2, '0')}`);
const routes = [...ai, ...mods];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
let pageErr = '';
page.on('pageerror', (e) => { pageErr = e.message; });

let ok = 0;
const bad = [];
for (const r of routes) {
  pageErr = '';
  await page.goto(base + r, { waitUntil: 'networkidle2', timeout: 20000 }).catch((e) => (pageErr = e.message));
  const h1 = await page.$eval('h1', (el) => el.textContent).catch(() => null);
  const overlay = await page.$('vite-error-overlay');
  if (pageErr || overlay || !h1) bad.push(`${r} :: ${overlay ? 'OVERLAY ' : ''}${!h1 ? 'NO-H1 ' : ''}${pageErr}`);
  else ok++;
}
console.log(`OK ${ok}/${routes.length}`);
if (bad.length) { console.log('FAILURES:'); bad.forEach((b) => console.log('  -', b)); }
await browser.close();
process.exit(bad.length ? 1 : 0);
