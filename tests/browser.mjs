import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';

export async function preview() {
  const html = await readFile(new URL('../index.html', import.meta.url));
  const server = createServer((req, res) => {
    if (!['/', '/index.html'].includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    close: () => server.close()
  };
}

export function launch() {
  return ({ chromium, firefox, webkit })[process.env.QUIL_BROWSER || 'chromium'].launch();
}

export async function offlineAssets(page, origin) {
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    if (route.request().resourceType() === 'image') {
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><rect width="480" height="640" fill="#79879c"/><path d="M0 460L320 160L480 320V640H0Z" fill="#43536a"/></svg>' });
    }
    return route.abort('internetdisconnected');
  });
}

export const action = (page, name) => page.locator('[data-action="' + name + '"]:visible').first();

export async function verifyCode(page, code = '123456') {
  const inputs = page.locator('#otp-inputs input');
  for (const [index, digit] of [...code].entries()) await inputs.nth(index).fill(digit);
  await action(page, 'verify-otp').click();
}

export async function login(page, email = 'review@example.test') {
  await page.locator('#email').fill(email);
  await action(page, 'request-otp').click();
  await verifyCode(page);
  await page.waitForURL(url => !url.hash.includes('verify-email'));
}
