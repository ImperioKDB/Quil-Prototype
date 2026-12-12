import { mkdir, writeFile } from 'node:fs/promises';
import { preview, launch, offlineAssets, login } from './browser.mjs';

const live = process.argv.includes('--live');
const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || 'baseline';
const folder = 'artifacts/' + label + (live ? '-network' : '-fixture');
await mkdir(folder, { recursive: true });
const site = await preview();
const browser = await launch();
try {
  const report = { browser: browser.version(), live, failures: [], errors: [], samples: [] };
  for (const [width, height] of [[1440, 900], [1024, 600], [768, 1024], [390, 844], [360, 780], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 800 });
    const page = await context.newPage();
    page.on('requestfailed', req => report.failures.push([new URL(req.url()).hostname, req.failure()?.errorText]));
    page.on('pageerror', err => report.errors.push(err.message));
    if (!live) await offlineAssets(page, site.url);
    await page.addInitScript(() => {
      window.paintSample = { lcp: null, cls: 0 };
      for (const type of ['largest-contentful-paint', 'layout-shift']) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (type === 'largest-contentful-paint') window.paintSample.lcp = entry.startTime;
            else if (!entry.hadRecentInput) window.paintSample.cls += entry.value;
          }
        }).observe({ type, buffered: true });
      }
    });
    await page.goto(site.url);
    await page.locator('.editorial-title').waitFor();
    await page.waitForTimeout(1200);
    report.samples.push(await page.evaluate(() => ({
      width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth,
      portraitWidth: document.querySelector('.editorial-portrait img').naturalWidth,
      bytes: performance.getEntriesByType('navigation')[0].decodedBodySize, ...window.paintSample
    })));
    const shot = name => page.screenshot({ path: folder + '/' + width + '-' + name + '.png', animations: 'disabled' });
    await shot('home');
    await page.locator('footer').scrollIntoViewIfNeeded();
    await shot('footer');
    await page.goto(site.url + '/#/p/forma');
    await login(page);
    await page.locator('#editor-canvas').waitFor();
    await shot('workspace');
    await context.close();
    await writeFile(folder + '/report.json', JSON.stringify(report, null, 2));
  }
  console.log(folder, report.samples, report.errors);
} finally {
  await browser.close();
  site.close();
}
