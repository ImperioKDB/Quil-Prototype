import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { action, preview, launch, offlineAssets, verifyCode } from './browser.mjs';

const live = process.argv.includes('--live');
const handoff = process.argv.includes('--handoff');
const original = handoff ? execFileSync('git', ['show', 'db9cd58:index.html']) : null;
const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || (handoff ? 'handoff-routes' : 'baseline');
const folder = 'artifacts/' + label + (live ? '-network' : '-fixture');
await mkdir(folder, { recursive: true });
const site = await preview();
const browser = await launch();
try {
  const report = { browser: browser.version(), live, handoff, failures: [], errors: [], samples: [] };
  for (const [width, height] of [[1440, 900], [1024, 600], [768, 1024], [390, 844], [360, 780], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 800 });
    const page = await context.newPage();
    page.on('requestfailed', req => report.failures.push([new URL(req.url()).hostname, req.failure()?.errorText]));
    page.on('pageerror', err => report.errors.push(err.message));
    if (!live) await offlineAssets(page, site.url);
    if (original) await page.route(site.url + '/', request => request.fulfill({contentType:'text/html; charset=utf-8',body:original}));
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
    await page.locator('#email').waitFor();
    await shot('sign-in');
    await page.locator('#email').fill('review@example.test');
    await action(page,'request-otp').click();
    await page.locator('#otp-inputs').waitFor();
    await shot('verification');
    await verifyCode(page);
    await page.locator('#editor-canvas').waitFor();
    await shot('workspace');
    for(const [path,selector,name] of [['/projects','#project-search','projects'],['/new','#project-title','intake'],['/settings','main h1','settings']]){
      await page.goto(site.url+'/#'+path);
      await page.locator(selector).waitFor();
      await shot(name);
    }
    await context.close();
    await writeFile(folder + '/report.json', JSON.stringify(report, null, 2));
  }
  console.log(folder, report.samples, report.errors);
} finally {
  await browser.close();
  site.close();
}
