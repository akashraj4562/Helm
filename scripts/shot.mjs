// Usage: node scripts/shot.mjs <url> <out.png> [waitSelector] [clicks]
// clicks: '|'-separated steps; each is a CSS selector or "text=Button label".
import puppeteer from 'puppeteer-core';

const [url, out, waitSel, clicks] = process.argv.slice(2);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function clickStep(page, sel) {
  if (sel.startsWith('text=')) {
    const t = sel.slice(5);
    await page.evaluate((tt) => {
      const el = [...document.querySelectorAll('button, a')].find((e) => e.textContent.includes(tt));
      if (el) el.click();
    }, t);
  } else {
    await page.click(sel).catch((e) => console.error('click failed', sel, e.message));
  }
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1500, height: 950, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
  await page.waitForSelector(waitSel || 'main', { timeout: 15000 }).catch(() => {});
  if (clicks) {
    for (const step of clicks.split('|')) await clickStep(page, step);
  }
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: out });
  console.log('shot ->', out);
} finally {
  await browser.close();
}
