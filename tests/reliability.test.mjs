import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { action, launch, login, offlineAssets, preview, verifyCode } from './browser.mjs';

let browser, site;
before(async () => { site = await preview(); browser = await launch(); });
after(async () => { await browser?.close(); site?.close(); });

async function journey(t, path, run, options={}) {
  const context = await browser.newContext({ reducedMotion: 'reduce',...options });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  const externalRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request',request=>{
    const url=new URL(request.url());
    if(url.protocol.startsWith('http')&&url.origin!==site.url)externalRequests.push(url.hostname);
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  try {
    await offlineAssets(page, site.url);
    await page.addInitScript(()=>{
      window.canvasBeforeSignIn=false;
      const observer=new MutationObserver(records=>{
        if(records.some(record=>Array.from(record.addedNodes).some(node=>node.nodeType===1&&(node.id==='editor-canvas'||node.querySelector('#editor-canvas')))))window.canvasBeforeSignIn=true;
      });
      observer.observe(document,{childList:true,subtree:true});
    });
    await page.goto(site.url + '/#' + path);
    await run(page);
    assert.deepEqual(errors, []);
    assert.deepEqual([...new Set(externalRequests)],t.name.startsWith('A12 ')?['unavailable.example.test']:[]);
  } catch (error) {
    await mkdir('artifacts/traces', { recursive: true });
    await context.tracing.stop({ path: 'artifacts/traces/' + (process.env.QUIL_BROWSER||'chromium') + '-' + t.name.split(' ')[0] + '.zip' });
    throw error;
  } finally { await context.close(); }
}

const key = 'quil-demo-projects:review@example.test';
const projects = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);

const obj=(page,id)=>page.locator('#editor-canvas [data-object-id="'+id+'"]');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=2,'Expected '+expected+' ±2, got '+actual);
async function drag(page,start,dx,dy,finish=true){
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(start.x+dx,start.y+dy,{steps:5});
  if(finish)await page.mouse.up();
}
const center=box=>({x:box.x+box.width/2,y:box.y+box.height/2});

test('A14c stale writes preserve the current record and recover an independent copy',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const heading=obj(page,'heading');
  await heading.dblclick();await heading.fill('Saved original');await heading.press('Enter');
  await page.evaluate(k=>{const rows=JSON.parse(sessionStorage.getItem(k));rows[0].title='Other saved edit';sessionStorage.setItem(k,JSON.stringify(rows));},key);
  await heading.dblclick();await heading.fill('My pending edit');await heading.press('Enter');
  assert.equal((await projects(page))[0].title,'Other saved edit');
  await action(page,'save-recovered').click();
  const rows=await projects(page);assert.equal(rows.length,4);
  assert.equal(rows.find(p=>p.id==='forma').title,'Other saved edit');
  assert.equal(rows[0].title,'My pending edit');assert.notEqual(rows[0].id,'forma');
  await page.reload();assert.equal(await heading.innerText(),'My pending edit');
}));

test('A02b timed expiry denies protected content and recovers active typing only after verification',t=>journey(t,'/p/forma',async page=>{
  await page.clock.install();await login(page);
  const heading=obj(page,'heading');
  await heading.dblclick();await heading.fill('Work in progress');
  await page.clock.fastForward(3601000);
  await page.locator('#email').waitFor();
  assert.equal(await page.locator('#editor-canvas').count(),0);
  await login(page);assert.equal(await heading.innerText(),'Work in progress');
  await action(page,'retry-sync').click();assert.equal((await projects(page))[0].title,'Work in progress');
}));

async function island(page,side){
  const handle=page.locator('#'+side+'-island .island-handle');
  if(await handle.getAttribute('aria-expanded')!=='true')await handle.press('Enter');
}
async function panel(page,key){
  const view=page.locator('.workspace-view-menu summary');
  await view.click();
  await page.locator('.workspace-view-options [data-value="'+key+'"]').click();
  await view.click();
}

test('A01 homepage links, loaded portrait and keyboard entry',t=>journey(t,'/',async page=>{
  assert.ok(await page.locator('.editorial-portrait img').evaluate(async n=>{await n.decode();return n.naturalWidth>0;}));
  for(const link of await page.locator('header [data-scroll],footer [data-scroll],.editorial-link').all()){
    const id=await link.getAttribute('data-scroll')||await link.getAttribute('data-value');
    await link.click();assert.equal(await page.locator('#'+id).count(),1);
    assert.equal(new URL(page.url()).hash,'#/');
  }
  for(const href of await page.locator('footer a[href],header a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))){
    assert.match(href,/^#(\/($|sign-in$|sign-up$)|product$|workflow$|decisions$)/);
  }
  await page.locator('.editorial-main a').press('Enter');await page.locator('#email').waitFor();
  assert.equal(new URL(page.url()).hash,'#/sign-up');
  await page.goBack();await page.locator('.editorial-title').waitFor();
  await page.setViewportSize({width:390,height:844});
  const aside=page.getByRole('heading',{name:/One product/});
  assert.match(await aside.innerText(),/One product\.\s+One design\s+language\./);
}));

test('A15 touch and keyboard settings, canvas double tap, additive selection and island recovery',t=>journey(t,'/settings',async page=>{
  await login(page);
  await page.locator('#contrast-preference').selectOption('strong');
  await page.locator('#motion-preference').selectOption('reduce');await page.reload();
  assert.equal(await page.locator('#motion-preference').inputValue(),'reduce');
  assert.equal(await page.locator('html').getAttribute('data-contrast'),'strong');
  const leave=page.locator('main [data-action="sign-out"]');
  await leave.tap();await page.keyboard.press('Escape');
  assert.ok(await leave.evaluate(n=>document.activeElement===n));
  await page.goto(site.url+'/#/p/forma');
  const top=page.locator('#top-island .island-handle'),bottom=page.locator('#bottom-island .island-handle'),title=obj(page,'heading');
  await top.tap();assert.equal(await top.getAttribute('aria-expanded'),'true');
  await bottom.tap();assert.equal(await top.getAttribute('aria-expanded'),'false');
  await page.locator('#bottom-island [data-action="object-multi"]').tap();
  await bottom.tap();await title.tap();await obj(page,'brand').tap();
  assert.equal(await page.locator('#editor-canvas .object-selected').count(),2);
  await action(page,'object-deselect').tap();
  const board=page.locator('#artboards'),initial=await board.evaluate(n=>n.style.zoom);
  const point=center(await title.boundingBox());
  await page.touchscreen.tap(point.x,point.y);await page.touchscreen.tap(point.x,point.y);
  assert.equal(await title.getAttribute('contenteditable'),'plaintext-only');
  assert.equal(await board.evaluate(n=>n.style.zoom),initial);
  await title.press('Escape');await page.touchscreen.tap(8,100);await page.touchscreen.tap(8,100);
  assert.ok(Number(await board.evaluate(n=>n.style.zoom))>Number(initial));
  await top.tap();await page.locator('#top-island [data-action="assets-toggle"]').tap();
  await page.locator('#asset-grid [data-value="architecture"]').tap();
  assert.equal(await page.locator('#editor-canvas .asset-image').count(),1);
  await page.goto(site.url+'/#/settings');await leave.tap();await action(page,'confirm-sign-out').tap();
  await page.locator('#email').waitFor();
},{viewport:{width:390,height:844},hasTouch:true}));

test('A08 precise picking, caret, paste, zoom, hand pan and keyboard navigation',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const canvas=page.locator('#editor-canvas'),board=page.locator('#artboards'),label=obj(page,'cta'),shape=obj(page,'cta-shape');
  const zoom=async value=>{await island(page,'bottom');await page.locator('#bottom-island [data-value="'+value+'"]').click();};
  for(const level of [100,60,150]){
    let current=Number(await board.evaluate(n=>n.style.zoom))*100;
    while(Math.round(current)!==level){await zoom(current<level?'zoom-in':'zoom-out');current=Math.round(Number(await board.evaluate(n=>n.style.zoom))*100);}
    await canvas.focus();await page.keyboard.press('Escape');
    await label.click();assert.equal(await label.getAttribute('aria-pressed'),'true');assert.equal(await label.getAttribute('contenteditable'),null);
    await action(page,'object-deselect').click();
    await shape.click({position:{x:2,y:3}});assert.equal(await shape.getAttribute('aria-pressed'),'true');
    await action(page,'object-deselect').click();
  }
  await label.dblclick();assert.equal(await label.getAttribute('contenteditable'),'plaintext-only');
  await label.fill('Discard');await label.press('Escape');assert.equal(await label.innerText(),'Explore our work');
  await label.dblclick();await label.fill('Visit the studio');await label.press('Enter');
  assert.equal((await projects(page))[0].canvasEdits.Home.cta,'Visit the studio');
  await label.dblclick();await label.fill('Read the catalogue');await canvas.focus();
  assert.equal((await projects(page))[0].canvasEdits.Home.cta,'Read the catalogue');
  await label.dblclick();await label.press('End');
  await label.evaluate(n=>{
    const paste=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
    paste.clipboardData.setData('text/html','<b> today</b>');
    paste.clipboardData.setData('text/plain',' today');
    n.dispatchEvent(paste);
  });
  assert.equal(await label.innerText(),'Read the catalogue today');assert.equal(await label.locator('b').count(),0);
  await label.press('Enter');
  await canvas.hover();await page.mouse.wheel(0,340);
  await page.waitForFunction(()=>document.querySelector('#editor-canvas').scrollTop>0);
  await canvas.press('h');const before=await canvas.evaluate(n=>n.scrollTop);
  await drag(page,{x:600,y:400},0,70);
  assert.ok(await canvas.evaluate(n=>n.scrollTop)<before);
  await canvas.press('v');await island(page,'bottom');await action(page,'canvas-fit').click();
  const fit=Number(await board.evaluate(n=>n.style.zoom));
  await action(page,'canvas-width').click();assert.ok(Number(await board.evaluate(n=>n.style.zoom))>=fit);
  await canvas.press('Escape');await page.mouse.dblclick(30,150);
  assert.ok(Number(await board.evaluate(n=>n.style.zoom))>1);
  assert.equal(await canvas.locator('.frame-name span').first().innerText(),'Home');
}));

test('A10 group membership, marquee, movement, proportional resize, alignment and ordering',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const canvas=page.locator('#editor-canvas'),title=obj(page,'heading'),body=obj(page,'body');
  await title.click();await body.click({modifiers:['Shift']});await body.click({modifiers:['Shift']});
  assert.equal(await canvas.locator('.object-selected').count(),1);
  await body.click({modifiers:['Shift']});await canvas.press('Control+g');
  assert.equal((await projects(page))[0].canvasEdits.Home.groups[0].length,2);
  const t0=await title.boundingBox(),b0=await body.boundingBox();
  await drag(page,center(t0),24,12);
  near((await body.boundingBox()).x,b0.x+24);near((await title.boundingBox()).y,t0.y+12);
  const overlay=page.locator('#object-selection-box'),prior=await overlay.boundingBox();
  await page.keyboard.down('Shift');
  await drag(page,center(await page.locator('[data-object-resize="se"]').boundingBox()),32,0);
  await page.keyboard.up('Shift');
  const after=await overlay.boundingBox();near(after.width/after.height*prior.height,prior.width);
  await title.click({modifiers:['Control']});
  assert.equal(await canvas.locator('.object-selected').count(),1);
  await canvas.press('Control+Shift+g');assert.deepEqual((await projects(page))[0].canvasEdits.Home.groups,[]);
  await action(page,'object-deselect').click();
  const t1=await title.boundingBox(),b1=await body.boundingBox(),start={x:Math.min(t1.x,b1.x)-7,y:t1.y-7};
  await drag(page,start,Math.max(t1.x+t1.width,b1.x+b1.width)+7-start.x,b1.y+b1.height+7-start.y);
  assert.equal(await canvas.locator('.object-selected').count(),2);
  await page.locator('.object-format summary').click();
  await page.locator('[data-action="object-command"][data-value="align-left"]').click();
  near((await title.boundingBox()).x,(await body.boundingBox()).x);
  await canvas.press('Control+a');assert.ok(await canvas.locator('.object-selected').count()>=7);
  await page.locator('.object-format summary').click();await page.locator('[data-value="space-x"]').click();
  assert.ok(Object.keys((await projects(page))[0].canvasEdits.Home.objects).length>=7);
  const rects=await canvas.locator('.object-selected').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {left:b.left,right:b.right};}).sort((a,b)=>a.left-b.left));
  const gaps=rects.slice(1).map((r,i)=>r.left-rects[i].right);
  assert.ok(Math.max(...gaps)-Math.min(...gaps)<=2);
}));

test('A12 reusable images, HTTPS validation, failures, independent edits and drop coordinates',t=>journey(t,'/p/forma',async page=>{
  await login(page);await island(page,'top');await page.locator('#top-island [data-action="assets-toggle"]').click();
  const library=page.locator('#workspace-assets'),asset=library.locator('[data-value="architecture"]');
  await library.locator('[data-value="Images"]').click();await page.locator('#asset-search').fill('missing');
  assert.match(await library.innerText(),/No matching/);
  await page.locator('#asset-search').fill('Architecture');
  await asset.press('Enter');await asset.click();
  const inserts=page.locator('#editor-canvas .asset-image');
  assert.equal(await inserts.count(),2);
  const end={x:660,y:420},start=center(await asset.boundingBox());
  await drag(page,start,end.x-start.x,end.y-start.y);
  assert.equal(await inserts.count(),3);
  const placed=center(await inserts.last().boundingBox());
  near(placed.x,end.x);near(placed.y,end.y);
  await library.getByRole('button',{name:'Close assets'}).click();
  await action(page,'canvas-image-replace').click();
  await page.locator('#canvas-image-url').fill('http://example.test/image');
  await action(page,'canvas-image-confirm').click();assert.match(await page.locator('#canvas-image-error').innerText(),/valid HTTPS/);
  await page.route('https://unavailable.example.test/**',r=>r.abort());
  await page.locator('#canvas-image-url').fill('https://unavailable.example.test/photo');
  await action(page,'canvas-image-confirm').click();
  await page.locator('#canvas-image-error').getByText(/could not be loaded/).waitFor();
  await page.locator('#canvas-image-source').selectOption({label:'Interior'});
  await action(page,'canvas-image-confirm').click();
  await inserts.last().click();await action(page,'canvas-image-edit').click();
  await page.locator('#canvas-image-fit').selectOption('contain');await page.locator('#canvas-image-position').selectOption('right');
  await page.locator('#canvas-image-alt').fill('Light through the studio window');await action(page,'canvas-image-confirm').click();
  assert.equal(await inserts.last().locator('img').getAttribute('alt'),'Light through the studio window');
  assert.notEqual(await inserts.first().locator('img').getAttribute('src'),await inserts.last().locator('img').getAttribute('src'));
  await inserts.last().click();await action(page,'canvas-image-delete').click();await action(page,'canvas-image-confirm').click();
  assert.equal(await inserts.count(),2);await page.locator('#editor-canvas').press('Control+z');
  assert.equal(await inserts.count(),3);
}));

test('A11 text and shape formatting, numeric geometry and layer operations',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const title=obj(page,'heading'),body=obj(page,'body'),canvas=page.locator('#editor-canvas');
  const format=page.locator('.object-format summary'),property=key=>page.locator('[data-object-property="'+key+'"]');
  const numeric=async (key,val)=>{const field=property(key);await field.fill(String(val));await field.press('Tab');};
  const command=value=>page.locator('[data-action="object-command"][data-value="'+value+'"]').click();
  await title.click();await format.click();
  for(const [key,val] of Object.entries({font:'monospace',weight:'700',italic:'italic',decoration:'underline',align:'right',effect:'shadow'}))await property(key).selectOption(val);
  await numeric('fontSize',28);await numeric('spacing',2);
  await property('color').fill('#663399');
  await property('opacity').press('Home');
  await numeric('angle',15);
  await numeric('posX',45);
  await numeric('posY',100);
  await numeric('width',220);
  await numeric('height',52);
  const record=(await projects(page))[0].canvasEdits.Home.objects;
  assert.deepEqual([record.heading.fontSize,record.heading.spacing,record.heading.angle,record.heading.color,record.heading.opacity],[28,2,15,'#663399',.1]);
  assert.equal(record.body,undefined);
  assert.deepEqual(await title.evaluate(n=>[n.style.fontFamily,n.style.fontWeight,n.style.fontStyle,n.style.textDecoration,n.style.textAlign,n.style.letterSpacing]),['monospace','700','italic','underline','right','2px']);
  assert.match(await title.evaluate(n=>n.style.filter),/drop-shadow/);
  near((await title.boundingBox()).width,220);near((await title.boundingBox()).height,52);
  await command('duplicate');
  const copy=page.locator('#editor-canvas [data-object-id^="asset-"]').first();
  assert.equal(await copy.innerText(),await title.innerText());
  await format.click();await command('remove');assert.equal(await copy.isVisible(),false);
  await canvas.press('Control+z');assert.equal(await copy.isVisible(),true);
  await panel(page,'left');
  for(const [key,label] of [['locked','Unlock'],['hidden','Show']]){
    const control=page.locator('[data-action="layer-state"][data-value="heading"][data-key="'+key+'"]');
    await control.click();assert.match(await control.innerText(),new RegExp(label));
    assert.ok(await page.locator('[data-action="object-layer"][data-value="heading"]').isDisabled());
    await control.click();
  }
  await page.locator('[data-action="object-layer"][data-value="cta-shape"]').click();await format.click();
  await property('fill').fill('#553399');await property('stroke').fill('#224488');await numeric('strokeWidth',3);await numeric('radius',10);
  const shape=obj(page,'cta-shape');
  assert.deepEqual(await shape.evaluate(n=>[n.style.borderWidth,n.style.borderRadius,n.style.backgroundColor]),['3px','10px','rgb(85, 51, 153)']);
  await command('front');await format.click();await command('back');
  assert.ok((await projects(page))[0].canvasEdits.Home.objects['cta-shape'].layer<0);
  assert.equal((await projects(page))[0].canvasEdits.Home.objects.body,undefined);
  assert.ok(await body.isVisible());
  for(let change=0;change<3;change++)await canvas.press('Control+z');
  assert.notEqual(await shape.evaluate(n=>n.style.borderRadius),'10px');
  assert.equal(await shape.evaluate(n=>n.style.borderWidth),'3px');
  await canvas.press('Control+Shift+z');
  assert.equal(await shape.evaluate(n=>n.style.borderRadius),'10px');
}));

test('A09b overlapping layers pick the front object and grouped deletion cleans saved references',t=>journey(t,'/p/forma',async page=>{
  await login(page);await panel(page,'left');
  const canvas=page.locator('#editor-canvas');
  const layer=id=>page.locator('[data-action="object-layer"][data-value="'+id+'"]');
  const order=async value=>{await page.locator('.object-format summary').click();await page.locator('[data-action="object-command"][data-value="'+value+'"]').click();await action(page,'object-deselect').click();};
  const pick=async()=>{const pt=center(await obj(page,'cta').boundingBox());await page.mouse.click(pt.x,pt.y);return canvas.locator('.object-selected').getAttribute('data-object-id');};
  await layer('cta-shape').click();await order('front');assert.equal(await pick(),'cta-shape');
  await order('back');assert.equal(await pick(),'cta');
  await layer('heading').click();await layer('body').click({modifiers:['Shift']});
  await canvas.press('Control+g');await layer('heading').click();
  await page.locator('.object-format summary').click();await page.locator('[data-value="remove"]').click();
  await page.reload();await canvas.waitFor();assert.equal(await layer('heading').count(),0);
  assert.deepEqual((await projects(page))[0].canvasEdits.Home.groups,[]);
}));

test('A13 compare, reject, approve and undo a scoped sample while keeping the canvas mounted',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const canvas=page.locator('#editor-canvas');
  await canvas.press('PageDown');await canvas.evaluate(n=>window.reviewCanvas=n.id);
  const mode=async value=>{await island(page,'top');await page.locator('#workspace-modes [data-value="'+value+'"]').click();};
  await mode('Review');
  const review=page.locator('#workspace-context');
  const click=name=>review.locator('[data-action="'+name+'"]').click();
  await click('generate-proposal');assert.equal(await review.locator('.color-chip').count(),2);
  await click('reject-proposal');assert.match(await review.innerText(),/No pending/);
  await canvas.press('Control+z');assert.equal((await projects(page))[0].proposal.value,'#465C99');
  await canvas.press('Control+Shift+z');assert.equal((await projects(page))[0].proposal,null);
  await click('generate-proposal');await page.locator('#editor-scope').selectOption('page');
  await click('approve-proposal');assert.match(await page.locator('#toast').innerText(),/Only global/);
  await page.locator('#editor-scope').selectOption('global');
  const original=await canvas.elementHandle();
  await click('approve-proposal');
  assert.ok(await original.evaluate(n=>n.isConnected));
  await mode('Rules');assert.match(await review.innerText(),/Entire product/);
  assert.equal(await canvas.locator('.frame-name span').first().innerText(),'About');
  await canvas.press('Control+z');assert.equal((await projects(page))[0].rules.length,0);
  await canvas.press('Control+Shift+z');await page.reload();
  await mode('Rules');assert.match(await review.innerText(),/Primary action colour/);
}));

test('A14b offline, local failure, session recovery, conflict and retry',t=>journey(t,'/p/forma',async page=>{
  await login(page);await panel(page,'status');
  const scenario=async value=>{await island(page,'bottom');await page.locator('#scenario-select').selectOption(value);};
  const title=obj(page,'heading');
  await scenario('offline');await title.dblclick();await title.fill('Stored while offline');await title.press('Enter');
  assert.equal((await projects(page))[0].title,'Stored while offline');
  await page.reload();await page.locator('#editor-banner').getByText(/Offline/).waitFor();
  await scenario('conflict');await action(page,'conflict-recovery').click();await action(page,'close-modal').click();
  await page.reload();await action(page,'conflict-recovery').waitFor();
  await scenario('error');await action(page,'retry-sync').click();
  await page.waitForFunction(()=>document.querySelector('#editor-statuses')?.textContent.includes('Synced (demo)'));
  await scenario('local-error');await title.dblclick();await title.fill('Recovered after expiry');await title.press('Enter');
  assert.equal((await projects(page))[0].title,'Stored while offline');
  await scenario('expired');await login(page);
  assert.equal(await title.innerText(),'Recovered after expiry');
  await action(page,'retry-sync').click();assert.equal((await projects(page))[0].title,'Recovered after expiry');
}));

test('A06 overlays preserve the View anchor, artboard, inspector draft and focus preferences', t =>
  journey(t,'/p/forma',async page=>{
    await login(page);
    const canvas=page.locator('#editor-canvas'),view=page.locator('.workspace-view-menu summary');
    const anchor=await view.boundingBox(),bounds=await canvas.boundingBox();
    await view.click();
    for(const key of ['left','right','header','modes','tools','pages','status']){
      const toggle=page.locator('[data-action="workspace-visibility"][data-value="'+key+'"]').first();
      for(let count=0;count<2;count++){
        await toggle.click();
        assert.deepEqual(await view.boundingBox(),anchor);
        assert.deepEqual(await canvas.boundingBox(),bounds);
      }
    }
    await page.locator('.workspace-view-options [data-value="right"]').click();
    await view.click();
    await page.locator('#headline-input').fill('Unapplied headline');
    await canvas.press('PageDown');
    assert.deepEqual(await view.boundingBox(),anchor);
    assert.equal(await page.locator('#headline-input').inputValue(),'Unapplied headline');
    await canvas.press('Shift+F');
    assert.equal(await view.isVisible(),false);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#headline-input').isVisible(),true);
    await obj(page,'heading').click();
    assert.deepEqual(await view.boundingBox(),anchor);
    await action(page,'object-deselect').click();
    assert.deepEqual(await view.boundingBox(),anchor);
    const top=page.locator('#top-island .island-handle');
    await top.hover();
    await canvas.evaluate(node=>{window.mountedCanvas=node;});
    for(const mode of ['Blueprint','Review','Rules']){
      await page.locator('#workspace-modes [data-value="'+mode+'"]').click();
      assert.equal(await canvas.evaluate(node=>node===window.mountedCanvas),true);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const bottom=page.locator('#bottom-island .island-handle');
    await bottom.press('Enter');
    assert.equal(await bottom.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await bottom.getAttribute('aria-expanded'),'false');
    await bottom.hover();await page.keyboard.press('Escape');
    await page.mouse.wheel(0,80);
    await page.waitForFunction(()=>document.querySelector('#bottom-island .island-handle').getAttribute('aria-expanded')==='true');
  }));

test('A09 pointer transforms all eight handles on one and two objects with atomic undo', t =>
  journey(t,'/p/forma',async page=>{
    await login(page);
    const title=obj(page,'heading'),body=obj(page,'body'),canvas=page.locator('#editor-canvas');
    for(const multi of [false,true]){
      for(const handle of ['nw','n','ne','e','se','s','sw','w']){
        await title.click();
        if(multi)await body.click({modifiers:['Shift']});
        const overlay=page.locator('#object-selection-box');
        const before=await overlay.boundingBox();
        const start=center(await page.locator('[data-object-resize="'+handle+'"]').boundingBox());
        const dx=handle.includes('w')?-12:handle.includes('e')?12:0;
        const dy=handle.includes('n')?-8:handle.includes('s')?8:0;
        await drag(page,start,dx,dy);
        const after=await overlay.boundingBox();
        near(after.width,before.width+Math.abs(dx));near(after.height,before.height+Math.abs(dy));
        await canvas.press('Control+z');
        assert.equal((await projects(page))[0].canvasEdits?.Home?.objects?.heading?.sx,undefined);
      }
    }
    const original=await title.boundingBox();
    await drag(page,center(original),37,24,false);
    await page.keyboard.press('Escape');
    await page.mouse.move(original.x+120,original.y+65);
    await page.mouse.up();
    near((await title.boundingBox()).x,original.x);
    const before=(await projects(page))[0].revision;
    await drag(page,center(original),37,24);
    near((await title.boundingBox()).x,original.x+37);
    assert.equal((await projects(page))[0].revision,before+1);
    await canvas.press('Shift+ArrowDown');
    near((await title.boundingBox()).y,original.y+34);
    await canvas.press('ArrowRight');
    near((await title.boundingBox()).x,original.x+38);
  }));

test('A07 point zoom anchors scrollable content and snapping follows board coordinates at different zooms',t=>journey(t,'/p/forma',async page=>{
  await login(page);
  const canvas=page.locator('#editor-canvas'),board=page.locator('#artboards'),title=obj(page,'heading');
  await canvas.hover();await page.mouse.wheel(0,140);await page.waitForFunction(()=>document.querySelector('#editor-canvas').scrollTop>0);
  const frame=await board.boundingBox(),point={x:frame.x-8,y:270},ratio=Number(await board.evaluate(n=>n.style.zoom));
  await page.mouse.dblclick(point.x,point.y);
  const changed=await board.boundingBox(),next=Number(await board.evaluate(n=>n.style.zoom));
  near((point.y-frame.y)/ratio,(point.y-changed.y)/next);
  await title.scrollIntoViewIfNeeded();await title.click();await page.locator('.object-format summary').click();
  await page.locator('[data-object-snap]').check();await page.locator('.object-format summary').click();
  await drag(page,center(await title.boundingBox()),29,14);
  const doc=canvas.locator('.frame-document'),box=await doc.boundingBox(),moved=await title.boundingBox();
  near((moved.x-box.x)/next,Math.round((moved.x-box.x)/next/8)*8);
  near((moved.y-box.y)/next,Math.round((moved.y-box.y)/next/8)*8);
  await island(page,'bottom');await page.locator('#bottom-island [data-value="zoom-out"]').click();
  await action(page,'canvas-fit').click();
  await page.locator('#bottom-island [data-action="assets-toggle"]').click();
  const card=page.locator('#asset-grid [data-value="rectangle"]');
  await card.scrollIntoViewIfNeeded();
  const origin=center(await card.boundingBox()),art=await doc.boundingBox();
  const target={x:art.x+art.width*.55,y:art.y+art.height*.65};
  const hit=point=>page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.outerHTML.slice(0,240),point);
  assert.match(await hit(origin),/asset-card/);
  assert.ok(await canvas.evaluate((n,point)=>n.contains(document.elementFromPoint(point.x,point.y)),target),await hit(target));
  await drag(page,origin,target.x-origin.x,target.y-origin.y);
  const placed=center(await canvas.locator('.asset-shape').last().boundingBox());
  near(placed.x,target.x);near(placed.y,target.y);
},{viewport:{width:1024,height:600}}));

test('A05 page identity, migration, edits, order, history and last-page guard', t =>
  journey(t, '/p/forma', async page => {
    await login(page);
    const canvas=page.locator('#editor-canvas');
    const heading=canvas.locator('[data-edit-text="heading"]');
    await canvas.waitFor();
    const old=[{id:'forma',name:'Legacy document',title:'Original title',accent:'#45654f',revision:7,
      rules:[],canvasEdits:{About:{heading:'Retained page',body:'A hand-written introduction.'}}}];
    await page.evaluate(([k,data])=>sessionStorage.setItem(k,JSON.stringify(data)),[key,old]);
    await page.reload();
    await canvas.press('PageDown');
    assert.equal(await heading.innerText(),'Retained page');
    const view=page.locator('.workspace-view-menu summary');
    await view.click();
    await page.locator('[data-action="workspace-visibility"][data-value="left"]').click();
    await view.click();
    const manage=page.locator('#workspace-pages [data-action="manage-page"]');
    const change=async (operation,name) => {
      await manage.click();
      if(name)await page.locator('#page-name').fill(name);
      await page.locator('#modal [data-value="'+operation+'"]').click();
      if(operation==='delete')await page.locator('#modal [data-value="confirm-delete"]').click();
    };
    await change('duplicate');
    const copy=(await projects(page))[0].pages[2].id;
    assert.equal(await heading.innerText(),'Retained page');
    await change('rename','Interview notes');
    await change('earlier');
    await change('add');
    const added=(await projects(page))[0].pages[2].id;
    assert.notEqual(added,copy);
    await change('delete');
    await canvas.press('Control+z');
    assert.equal((await projects(page))[0].pages[2].id,added);
    await canvas.press('Control+Shift+z');
    await page.reload();
    await canvas.waitFor();
    await island(page,'bottom');
    // Real pointer coordinates on artwork, not a locator's potentially caption-only hit box.
    const card=page.locator('.thumbnail-tile').filter({has:page.locator('.page-thumbnail[data-value="'+copy+'"]')});
    await card.scrollIntoViewIfNeeded();
    const artwork=await card.locator('.thumbnail-art').boundingBox();
    assert.ok(artwork&&artwork.width>0&&artwork.height>0);
    const point={x:artwork.x+artwork.width/2,y:artwork.y+artwork.height/2};
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('[data-action="page"]')?.dataset.value,point),copy);
    await page.mouse.click(point.x,point.y);
    assert.equal(await card.locator('.page-thumbnail').getAttribute('aria-pressed'),'true');
    assert.equal(await heading.innerText(),'Retained page');
    const other=page.locator('.page-thumbnail').first();
    await other.press('Enter');
    assert.equal(await other.getAttribute('aria-pressed'),'true');
    await card.locator('.page-thumbnail').press('Space');
    assert.equal(await card.locator('.page-thumbnail').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(),'Retained page');
    assert.equal(await canvas.locator('.frame-name span').first().innerText(),'Interview notes');
    assert.equal(await canvas.locator('.frame-document').count(),1);
    await change('delete');
    await change('delete');
    await change('delete');
    await manage.click();
    assert.equal(await page.locator('#modal [data-value="delete"]').isDisabled(),true);
    assert.equal((await projects(page))[0].pages.length,1);
  }));

test('A04 conversational intake protects drafts, rechecks availability and creates once', t =>
  journey(t, '/new', async page => {
    await login(page);
    const name = page.locator('#project-title');
    await name.fill(' FORMA   STUDIO ');
    assert.match(await page.locator('#name-availability').innerText(), /already used/);
    await action(page, 'intake-name-choice').click();
    assert.match(await page.locator('#name-availability').innerText(), /available/);
    await name.fill('Paper room');
    await name.press('Enter');
    assert.equal(await name.count(), 0);
    await page.locator('#intake-search').fill('qqqz');
    assert.equal(await page.locator('#prompt-no-results').isVisible(), true);
    await page.locator('#intake-search').fill('portfolio');
    await action(page, 'intake-prompt').click();
    const brief = 'A catalogue for independent paper makers.';
    await page.locator('#project-description').fill(brief);
    await action(page, 'intake-prompt').click();
    await action(page, 'close-modal').click();
    assert.equal(await page.locator('#project-description').inputValue(), brief);
    await action(page, 'intake-next').click();
    assert.equal(await page.locator('.intake-review').count(), 0);
    await action(page, 'audience').last().click();
    await action(page, 'intake-back').click();
    await page.reload();
    assert.equal(await page.locator('#project-description').inputValue(), brief);
    await action(page, 'intake-next').click();
    await action(page, 'intake-next').click();
    assert.match(await page.locator('.intake-review').innerText(), /Paper room/);
    await page.evaluate(k => sessionStorage.setItem(k, JSON.stringify([{id:'existing',name:'Paper room',title:'Earlier work',revision:1,rules:[]}])), key);
    await action(page, 'intake-next').click();
    assert.match(await page.locator('#name-availability').innerText(), /already used/);
    await name.fill('Paper archive');
    for (let step = 0; step < 4; step++) await action(page, 'intake-next').click();
    await page.locator('#editor-canvas').waitFor();
    const rows = await projects(page);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].description, brief);
    await page.goto(site.url + '/#/projects');
    await page.getByRole('button', { name: 'List view' }).click();
    assert.equal(await page.locator('.projects-grid.list').count(), 1);
    await page.getByRole('button', { name: 'Grid view' }).click();
    await page.locator('#project-order').selectOption('name');
    assert.equal(await page.locator('.project-name strong').first().innerText(), 'Paper archive');
    await page.locator('#project-search').fill('qqqz');
    assert.match(await page.locator('#project-results').innerText(), /No matching/);
    await action(page, 'clear-search').click();
    for (const title of ['Paper archive', 'Paper room']) {
      await page.getByRole('button', { name: 'Options for ' + title }).click();
      await action(page, 'delete-project').click();
      await action(page, 'confirm-delete').click();
    }
    assert.match(await page.locator('#project-results').innerText(), /Your studio is ready/);
    assert.deepEqual(await projects(page), []);
  }));

test('A02 protected entry, invalid and expired OTP, resend, restore, logout and account isolation', t =>
  journey(t, '/p/forma', async page => {
    await page.locator('#email').waitFor();
    assert.equal(await page.locator('#editor-canvas').count(), 0);
    assert.equal(await page.evaluate(()=>window.canvasBeforeSignIn),false);
    await page.locator('#email').fill('review@example.test');
    await page.locator('#email').press('Enter');
    await verifyCode(page, '000001');
    assert.match(await page.locator('#otp-error').innerText(), /incorrect/);
    await action(page, 'expire-otp').click();
    await verifyCode(page);
    assert.match(await page.locator('#otp-error').innerText(), /expired/);
    await action(page, 'resend-otp').click();
    await verifyCode(page);
    await page.locator('#editor-canvas').waitFor();
    await page.reload();
    await page.locator('#editor-canvas').waitFor();
    const heading = page.locator('[data-edit-text="heading"]').first();
    await heading.dblclick();
    await heading.fill('Private studio title');
    await heading.press('Enter');
    await page.goto(site.url + '/#/settings');
    await action(page, 'sign-out').click();
    await action(page, 'confirm-sign-out').click();
    await page.goto(site.url + '/#/sign-up');
    await login(page, 'second@example.test');
    await page.goto(site.url + '/#/p/forma');
    await heading.waitFor();
    assert.notEqual(await heading.innerText(), 'Private studio title');
    await page.goto(site.url + '/#/settings');
    await action(page, 'expire-session').click();
    await login(page);
    await page.goto(site.url + '/#/p/forma');
    assert.equal(await heading.innerText(), 'Private studio title');
  }));

test('A03 duplicate rename and storage failure preserve projects', t =>
  journey(t, '/projects', async page => {
    await login(page);
    await page.getByRole('button', { name: 'Options for Atlas' }).click();
    await action(page, 'rename-project').click();
    await page.locator('#rename-input').fill('  FORMA   studio ');
    await action(page, 'confirm-rename').click();
    assert.equal(await page.locator('#modal').evaluate(node => node.open), true);
    assert.match(await page.locator('#modal').innerText(), /already used/i);
    await page.locator('#rename-input').fill('Atlas field notes');
    await action(page, 'confirm-rename').click();
    assert.equal((await projects(page)).find(p => p.id === 'atlas').name, 'Atlas field notes');
    await page.getByRole('button', { name: 'Options for Atlas field notes' }).click();
    await action(page, 'delete-project').click();
    await action(page, 'close-modal').click();
    await action(page, 'delete-project').click();
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw Error('quota fixture'); }; });
    await action(page, 'confirm-delete').click();
    assert.match(await page.locator('#toast').innerText(), /could not be saved/);
    assert.equal((await projects(page)).length, 3);
  }));

test('A14 unreadable storage stays intact across retry, navigation and reload', t =>
  journey(t, '/projects', async page => {
    await login(page);
    await page.evaluate(k => sessionStorage.setItem(k, 'unfinished json'), key);
    await page.reload();
    await action(page, 'retry-projects').waitFor();
    await action(page, 'retry-projects').click();
    await action(page, 'retry-projects').waitFor();
    await page.goto(site.url + '/#/new');
    await page.locator('#project-title').fill('New work');
    assert.match(await page.locator('#name-availability').innerText(), /Cannot confirm/);
    await page.reload();
    assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), 'unfinished json');
    const damaged=JSON.stringify([{id:'forma',name:'Earlier work',title:'Working title',canvasEdits:{Home:{extraAssets:[null]}}}]);
    await page.evaluate(([k,data])=>sessionStorage.setItem(k,data),[key,damaged]);
    await page.goto(site.url+'/#/projects');
    await page.reload();
    await action(page,'retry-projects').waitFor();
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),damaged);
    await page.evaluate(k=>sessionStorage.setItem(k,'[]'),key);
    await action(page,'retry-projects').click();
    await page.waitForFunction(()=>!document.querySelector('[data-action="retry-projects"]')&&document.querySelector('#directory-project-count')?.textContent==='0');
  }));
