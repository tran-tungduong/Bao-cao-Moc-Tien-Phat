// Manager forms: create project, assign task, edit task — the screen must match what the server saved.
// Run: node tests/manager-forms.cjs  (Playwright + Edge, all data and network isolated)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const runtime = 'C:/Users/Duong/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || runtime + 'playwright');

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="toast-container"></div><div id="app"><main id="app-body-content"></main></div></body></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless: true, channel: 'msedge'});
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addStyleTag({content: fs.readFileSync('css/style.css', 'utf8')});
    await page.addScriptTag({content: fs.readFileSync('js/db.js', 'utf8').replace(/^import .*$/gm, '').replace('export const DB =', 'const DB =') + '\nwindow.DB=DB;'});
    await page.addScriptTag({content: fs.readFileSync('js/components.js', 'utf8').replaceAll('export const ', 'const ') + '\nwindow.Toast=Toast; window.Modal=Modal;'});
    await page.addScriptTag({content: 'window.Workflow={stageBadge:()=>"",projectInfoHtml:()=>"",decorateWorkerView(){},mountReportWatch(){},demoLoginHtml:()=>"",bindDemoLogin(){},openQuickAssign(){},openCreateProject(){}};'});
    await page.addScriptTag({content: "window.PushNotifications={emitEvent:async()=>true,isEnabled:async()=>false,syncExistingSubscription:async()=>false};"});
    await page.addScriptTag({content: "window.loadTodayDispatch=async()=>null; window.DispatchView={render(){},refresh(){}}; window.DispatchStore={load:async d=>({date:d,workers:{},report:{rows:[]}})};"});
    await page.addScriptTag({content: fs.readFileSync('js/ui.js', 'utf8').replace(/^import .*;\r?\n/gm, '').replaceAll('export const ', 'const ') + '\nwindow.UI=UI;'});
    await page.evaluate(() => {
      const users = [{id:'usr_luan',role:'manager',name:'Sếp'},{id:'lead',role:'lead_worker',name:'Cường (Thợ chính)'},{id:'ut',role:'lead_worker',name:'Út (Thợ chính)'}];
      localStorage.setItem('furni_report_db', JSON.stringify({users, attendance:[], systemLogs:[], projects:[
        {id:'p1',name:'NHÀ ANH MINH',step:1,deadline:'2027-01-10',assignees:[],isCompleted:false,history:[],dailyLogs:[],
         scope:[{room:'Phòng bếp',item:'Cả phòng'},{room:'Phòng ngủ',item:'Cả phòng'}],
         subtasks:[{id:'t1',title:'[Phòng bếp - Cả phòng]: Lắp tủ bếp dưới',assignedTo:'lead',status:'pending',type:'normal',items:[]}]}]}));
      window.manager = users[0];
      window.writes = [];
      window.failWrites = false;
      const fake = method => async (...args) => {
        writes.push({method, args});
        await new Promise(r => setTimeout(r, 20));
        if (failWrites) throw new Error('mất kết nối');
      };
      for (const m of ['sbInsertProject','sbInsertSubtask','sbUpdateSubtask','sbDeleteSubtask','sbInsertHistory','sbUpdateProject']) DB[m] = fake(m);
    });
    const toast = () => page.locator('#toast-container').innerText();
    const project = () => page.evaluate(() => DB.load().projects.find(p => p.id === 'p1'));

    // 1. Create project: Enter in the room box adds a room and does not submit the form.
    await page.evaluate(() => { window.created = 0; UI.openCreateProjectModal(manager, () => { window.created++; }); });
    await page.fill('#new-prj-name', 'NHÀ CHỊ LAN');
    await page.fill('#scope-add-name', 'Phòng khách');
    await page.press('#scope-add-name', 'Enter');
    await page.fill('#scope-add-name', 'Bếp');
    await page.press('#scope-add-name', 'Enter');
    assert.equal(await page.locator('.scope-room-card').count(), 2, 'Enter adds rooms');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'scope-add-name', 'focus stays for the next room');
    assert.equal(await page.evaluate(() => writes.filter(w => w.method === 'sbInsertProject').length), 0, 'Enter does not create the project');
    console.log('PASS Enter in room name adds the room and never submits the project form');

    await page.evaluate(() => { failWrites = true; });
    await page.click('#create-project-form button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#create-project-form button[type="submit"]').disabled);
    assert.match(await toast(), /Chưa lưu được công trình.*mất kết nối/);
    assert.equal(await page.locator('#create-project-form').isVisible(), true, 'form stays open with typed data');
    assert.equal(await page.inputValue('#new-prj-name'), 'NHÀ CHỊ LAN');
    assert.equal(await page.evaluate(() => DB.load().projects.some(p => p.name === 'NHÀ CHỊ LAN')), false, 'no local ghost project');
    assert.equal(await page.evaluate(() => created), 0);
    await page.evaluate(() => { failWrites = false; });
    await page.click('#create-project-form button[type="submit"]');
    await page.waitForFunction(() => window.created === 1);
    const lan = await page.evaluate(() => DB.load().projects.find(p => p.name === 'NHÀ CHỊ LAN'));
    assert.deepEqual(lan.scope.map(s => s.room), ['Phòng khách', 'Bếp']);
    assert.match(await toast(), /Đã tạo công trình mới/);
    assert.doesNotMatch(await toast(), /Bước 1/);
    console.log('PASS create project reports server failure, keeps the form, and saves on retry');

    // 2. Assign task: no worker preselected; failed save leaves nothing behind.
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay, #app-modal').forEach(m => m.remove()); UI.openAssignTaskModal('p1', manager, () => {}); });
    const kitchen = page.locator('.scope-task-card[data-room="Phòng ngủ"]').first();
    await kitchen.locator('.btn-trigger-inline-add').click();
    assert.equal(await kitchen.locator('.inline-worker-select').inputValue(), '', 'no worker chosen by default');
    await kitchen.locator('.inline-notes-input').fill('Lắp tủ áo');
    const before = await page.evaluate(() => writes.length);
    await kitchen.locator('.btn-submit-inline-task').click();
    assert.match(await toast(), /chọn thợ/);
    assert.equal(await page.evaluate(() => writes.length), before, 'no write without a worker');
    await kitchen.locator('.inline-worker-select').selectOption('ut');
    await page.evaluate(() => { failWrites = true; });
    await kitchen.locator('.btn-submit-inline-task').click();
    await page.waitForFunction(() => document.querySelector('#toast-container').innerText.includes('Chưa lưu được nhiệm vụ'));
    assert.equal((await project()).subtasks.length, 1, 'failed task removed locally');
    assert.equal(await kitchen.locator('.btn-submit-inline-task').isEnabled(), true, 'can retry');
    await page.evaluate(() => { failWrites = false; });
    await kitchen.locator('.btn-submit-inline-task').click();
    await page.waitForFunction(() => DB.load().projects.find(p => p.id === 'p1').subtasks.length === 2);
    const added = (await project()).subtasks[1];
    assert.equal(added.title, '[Phòng ngủ - Cả phòng]: Lắp tủ áo');
    assert.equal(added.assignedTo, 'ut');
    console.log('PASS assign task needs a worker, rolls back on server failure, saves on retry');

    // 3. Edit task: room is a picker, text is edited alone, title rebuilt with the prefix.
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay, #app-modal').forEach(m => m.remove()); window.edited = 0; UI.openEditSubtaskModal('p1', 't1', manager, () => { window.edited++; }); });
    assert.equal(await page.inputValue('#edit-subtask-title'), 'Lắp tủ bếp dưới', 'no [prefix] in the text box');
    assert.equal(await page.inputValue('#edit-subtask-room'), 'Phòng bếp - Cả phòng');
    await page.fill('#edit-subtask-title', 'Lắp tủ bếp trên');
    await page.selectOption('#edit-subtask-room', 'Phòng ngủ - Cả phòng');
    await page.evaluate(() => { failWrites = true; });
    await page.click('#edit-subtask-form button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#edit-subtask-form button[type="submit"]').disabled);
    assert.equal((await project()).subtasks[0].title, '[Phòng bếp - Cả phòng]: Lắp tủ bếp dưới', 'failed edit restored');
    await page.evaluate(() => { failWrites = false; });
    await page.click('#edit-subtask-form button[type="submit"]');
    await page.waitForFunction(() => window.edited === 1);
    assert.equal((await project()).subtasks[0].title, '[Phòng ngủ - Cả phòng]: Lắp tủ bếp trên');
    console.log('PASS edit task keeps the room separate from the text and restores on failure');

    // 4. Delete task: failure keeps it.
    await page.evaluate(() => { failWrites = true; });
    await assert.rejects(page.evaluate(() => DB.deleteSubtask('p1', 't1', 'usr_luan')));
    assert.ok((await project()).subtasks.some(t => t.id === 't1'));
    console.log('PASS failed delete keeps the task');

    assert.deepEqual(errors, []);
    console.log('PASS no browser exceptions');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => { console.error('FAIL', err); process.exit(1); });
