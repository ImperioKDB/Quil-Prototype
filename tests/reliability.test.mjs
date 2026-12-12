import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { action, launch, login, offlineAssets, preview, verifyCode } from './browser.mjs';

let browser, site;
before(async () => { site = await preview(); browser = await launch(); });
after(async () => { await browser?.close(); site?.close(); });

async function journey(t, path, run) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.tracing.start({ screenshots: true, snapshots: true });
  try {
    await offlineAssets(page, site.url);
    await page.goto(site.url + '/#' + path);
    await run(page);
    assert.deepEqual(errors, []);
  } catch (error) {
    await mkdir('artifacts/traces', { recursive: true });
    await context.tracing.stop({ path: 'artifacts/traces/' + t.name.split(' ')[0] + '.zip' });
    throw error;
  } finally { await context.close(); }
}

const key = 'quil-demo-projects:review@example.test';
const projects = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);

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
    await page.locator('#workspace-pages [data-action="page"][data-value="'+copy+'"]').click();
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
  }));
