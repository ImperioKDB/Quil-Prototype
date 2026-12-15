import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { start } from './server.mjs';
const site=await start({env:{},demo:true,port:0});
const browser=await chromium.launch();
const dir='artifacts/prelaunch';
await mkdir(dir,{recursive:true});
try{
 for(const [width,height] of [[1440,900],[768,1024],[390,844],[320,640]]){
   const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<800});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(site.url);await page.evaluate(()=>document.fonts.ready);
   await page.locator('.editorial-portrait img').evaluate(img=>img.decode());
   await page.screenshot({path:dir+'/'+width+'-homepage.png'});
   await page.locator('.editorial-main a[href="#waitlist"]').click();
   await page.locator('#waitlist-email').waitFor();
   assert.equal(await page.locator('#waitlist-email').isEnabled(),true);
   assert.match(await page.locator('#waitlist-notice').innerText(),/Local preview only/);
   await page.locator('#waitlist-form').scrollIntoViewIfNeeded();
   await page.screenshot({path:dir+'/'+width+'-waitlist.png'});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.locator('#waitlist-email').fill('designer@example.test');
   await page.locator('[name="consent"]').check();
   await page.locator('#waitlist-submit').click();
   await page.waitForFunction(()=>document.querySelector('#waitlist-status').textContent.includes('No registration was saved'));
   await page.screenshot({path:dir+'/'+width+'-preview-success.png'});
   assert.deepEqual(errors,[]);
   await context.close();
 }
 console.log('Pre-launch browser preview and screenshots passed.');
}finally{await browser.close();await site.close();}
