import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, login, preview } from './browser.mjs';
const dir='artifacts/review';
await mkdir(dir,{recursive:true});
const site=await preview(),browser=await launch();
try{
 const keyboard=await browser.newContext({viewport:{width:1280,height:960},reducedMotion:'reduce'});
 const page=await keyboard.newPage();
 await page.goto(site.url+'/#/settings');
 await login(page);
 await page.reload();
 await page.locator('#motion-preference').waitFor();
 await page.keyboard.press('Tab');
 assert.equal(await page.locator('.skip-link').evaluate(n=>n===document.activeElement),true);
 await page.keyboard.press('Enter');
 assert.equal(await page.locator('main').evaluate(n=>n===document.activeElement),true);
 await page.addStyleTag({content:`html { zoom:2 } p, label { line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important; } p {margin-bottom:2em!important}`});
 const visited=[];
 for(let i=0;i<20;i++){
   await page.keyboard.press('Tab');
   const focus=await page.evaluate(()=>{
     const node=document.activeElement,rect=node.getBoundingClientRect(),style=getComputedStyle(node);
     const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
     return {label:node.id||node.dataset.action||node.textContent.trim().slice(0,36),
       visible:node.contains(document.elementFromPoint(x,y)),outline:style.outlineStyle};
   });
   visited.push(focus);
   if(focus.label==='expire-session')break;
 }
 assert.ok(visited.some(f=>f.label==='contrast-preference')&&visited.some(f=>f.label==='motion-preference'));
 assert.equal(visited.at(-1).label,'expire-session');
 for(const focus of visited){assert.ok(focus.visible&&focus.outline!=='none',JSON.stringify(focus));}
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:dir+'/settings-200-percent.png'});
 await page.goto(site.url+'/#/p/forma');
 await page.reload();
 const heading=page.locator('#editor-canvas [data-object-id="heading"]');
 const box=await heading.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 const cdp=await keyboard.newCDPSession(page);
 const gesture=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await heading.click();
 const key='quil-demo-projects:review@example.test';
 const before=await page.evaluate(k=>sessionStorage.getItem(k),key);
 await gesture('touchStart',[{x,y}]);await gesture('touchMove',[{x:x+28,y:y+32}]);
 const moved=await heading.boundingBox();
 assert.ok(Math.abs(moved.x-box.x)>10);
 await gesture('touchCancel',[]);
 assert.deepEqual(await heading.boundingBox(),box);
 assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),before);
 assert.equal(await page.locator('#top-island .island-expanded').evaluate(n=>getComputedStyle(n).transitionDuration),'0s');
 await writeFile(dir+'/keyboard-touch.json',JSON.stringify({browser:browser.version(),zoom:2,visited,cancelledTouch:{box,moved,restored:true},reducedMotion:true},null,2));
 await keyboard.close();
}finally{await browser.close();site.close();}
