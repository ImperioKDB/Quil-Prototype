export { preview } from '../scripts/preview.mjs';
import { chromium, firefox, webkit } from 'playwright';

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
