import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { action, launch, preview, verifyCode } from './browser.mjs';

const require=createRequire(import.meta.url);
const dir='artifacts/review';
await mkdir(dir,{recursive:true});
const site=await preview(),browser=await launch();
const results=[],errors=[],equivalents=[];
try{
 for(const [width,height] of [[320,640],[360,780],[390,844],[768,1024],[1024,600],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<800,reducedMotion:'reduce'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const scan=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('#toast').waitFor({state:'hidden'});
    await page.screenshot({path:dir+'/'+width+'-'+name+'.png'});
    const inspect=width===320||width===1440;
    if(inspect&&!await page.evaluate(()=>Boolean(window.axe)))await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    const sample=await page.evaluate(async inspect=>{
      const violations=inspect?(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations:[];
      return {overflow:document.documentElement.scrollWidth-innerWidth,violations:violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({
        target:n.target,objectId:document.querySelector(n.target[0])?.closest('#editor-canvas [data-object-id]')?.dataset.objectId,summary:n.failureSummary
      }))}))};
    },inspect);
    results.push({width,height,name,...sample});
  };
  await page.goto(site.url);
  await page.locator('.editorial-portrait img').evaluate(img=>img.decode());
  await scan('home');
  await page.locator('footer').scrollIntoViewIfNeeded();
  await scan('footer');
  await page.goto(site.url+'/#/sign-up');
  await scan('auth');
  await page.locator('#email').fill('audit@example.test');
  await action(page,'request-otp').click();
  await page.locator('#otp-inputs').waitFor();
  await scan('verification');
  await verifyCode(page);
  await page.locator('#project-search').waitFor();
  await scan('projects');
  for(const [path,name] of [['new','intake'],['settings','settings'],['p/forma','canvas']]){
    await page.goto(site.url+'/#/'+path);
    await scan(name);
    if(name==='intake'){
      await page.locator('#project-title').fill('Atlas of paper');
      await action(page,'intake-next').click();await scan('brief');
      await action(page,'intake-prompt').click();await action(page,'intake-next').click();await scan('audience');
      await action(page,'intake-next').click();await scan('blueprint-intake');
    }
  }
  await page.locator('#bottom-island .island-handle').press('Enter');
  await scan('page-strip');
  await page.locator('#bottom-island [data-action="assets-toggle"]').press('Enter');
  await scan('assets');
  await page.getByRole('button',{name:'Close assets'}).click();
  await page.locator('.workspace-view-menu summary').click();
  await page.locator('.workspace-view-options [data-value="left"]').click();
  await page.locator('.workspace-view-menu summary').click();
  await scan('layers');
  const targets=[];
  for(const id of ['heading','body','cta-shape','cta']){
    const layer=page.locator('#workspace-pages [data-action="object-layer"][data-value="'+id+'"]');
    const box=await layer.boundingBox();
    await layer.press('Enter');
    targets.push({id,width:box.width,height:box.height,selected:await page.locator('#editor-canvas [data-object-id="'+id+'"]').getAttribute('aria-pressed')});
  }
  equivalents.push({width,targets});
  await page.locator('#workspace-pages .dock-close').click();
  await page.locator('.object-format summary').press('Enter');
  await scan('format');
  await page.locator('.object-format summary').press('Enter');await action(page,'object-deselect').click();
  await page.locator('#top-island .island-handle').press('Enter');
  await page.locator('#workspace-modes [data-value="Review"]').click();
  await page.locator('#workspace-context [data-action="generate-proposal"]').click();
  await scan('review');
  await context.close();
  await writeFile(dir+'/audit.json',JSON.stringify({browser:browser.version(),results,errors,equivalents},null,2));
 }
 console.log(results.filter(r=>r.overflow||r.violations.length).map(r=>[r.width,r.name,r.overflow,r.violations.map(v=>v.id)]),errors);
 assert.deepEqual(errors,[]);
 for(const sample of results){
   assert.equal(sample.overflow,0,sample.width+' '+sample.name);
   for(const issue of sample.violations){
     assert.equal(issue.id,'target-size',sample.name+' '+issue.id);
     for(const node of issue.nodes){
       const target=equivalents.find(e=>e.width===sample.width).targets.find(t=>t.id===node.objectId);
       assert.ok(target?.width>=24&&target?.height>=24&&target.selected==='true',JSON.stringify(node));
     }
   }
 }

}finally{await browser.close();site.close();}
