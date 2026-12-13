import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from './browser.mjs';

const site=await preview(),browser=await chromium.launch(),samples=[];
try{
 for(const profile of [{name:'native',cpu:1,latency:0,mbps:0},{name:'mobile-4G',cpu:4,latency:80,mbps:4},{name:'slow-4G',cpu:4,latency:150,mbps:1.6}]){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  const page=await context.newPage(),cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});
  if(profile.mbps)await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latency,downloadThroughput:profile.mbps*125000,uploadThroughput:125000});
  await page.addInitScript(()=>{
    window.vitals={lcp:0,cls:0};
    new PerformanceObserver(list=>{for(const e of list.getEntries())window.vitals.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
    let start=-Infinity,last=-Infinity,score=0;
    new PerformanceObserver(list=>{
      for(const e of list.getEntries()){
        if(e.hadRecentInput)continue;
        if(e.startTime-last>1000||e.startTime-start>5000){start=e.startTime;score=0;}
        score+=e.value;last=e.startTime;window.vitals.cls=Math.max(window.vitals.cls,score);
      }
    }).observe({type:'layout-shift',buffered:true});
  });
  for(const cache of ['cold','warm']){
    await page.goto(site.url,{waitUntil:'load'});
    await page.locator('.editorial-portrait img').evaluate(n=>n.decode());await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(1200);
    samples.push({profile,cache,...await page.evaluate(()=>({
      ...window.vitals,transferBytes:[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].reduce((n,r)=>n+r.transferSize,0),
      requests:performance.getEntriesByType('resource').length+1
    }))});
  }
  await context.close();
 }
 await mkdir('artifacts/review',{recursive:true});
 await writeFile('artifacts/review/performance.json',JSON.stringify({browser:browser.version(),samples},null,2));
 console.log(samples);
}finally{await browser.close();site.close();}
