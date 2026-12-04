// Dời hạn công trình: who sees it, quick +N days, required reason, history, rollback.
// Run: node tests/postpone-deadline.cjs  (Playwright + Edge, all data and network isolated)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const runtime = 'C:/Users/Duong/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || runtime + 'playwright');

const vnDate = (offset = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date(Date.now() + offset * 86400000));
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="toast-container"></div><div id="app"><main id="app-body-content"><div id="manager-tab-content"></div></main></div></body></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless: true, channel: 'msedge'});
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addStyleTag({content: fs.readFileSync('css/style.css', 'utf8')});
    await page.addScriptTag({content: fs.readFileSync('js/db.js', 'utf8').replace(/^import .*$/gm, '').replace('export const DB =', 'const DB =') + '\nwindow.DB=DB;'});
    await page.addScriptTag({content: fs.readFileSync('js/components.js', 'utf8').replaceAll('export const ', 'const ') + '\nwindow.Toast=Toast; window.Modal=Modal;'});
    await page.addScriptTag({content: 'window.Workflow={stageBadge:()=>"",projectInfoHtml:()=>"",decorateWorkerView(){},mountReportWatch(){},demoLoginHtml:()=>"",bindDemoLogin(){},openQuickAssign(){},openCreateProject(){}};'});
    await page.addScriptTag({content: "window.PushNotifications={emitEvent:async()=>true,isEnabled:async()=>false,syncExistingSubscription:async()=>false};"});
    await page.addScriptTag({content: "window.loadTodayDispatch=async()=>null; window.DispatchView={render(){},refresh(){}}; window.DispatchStore={load:async d=>({date:d,workers:{},report:{rows:[]}})};"});
    await page.addScriptTag({content: fs.readFileSync('js/ui.js', 'utf8').replace(/^import .*;\r?\n/gm, '').replaceAll('export const ', 'const ') + '\nwindow.UI=UI;'});
    const future = vnDate(5), overdue = vnDate(-4);
    await page.evaluate(({future, overdue}) => {
      const users = [{id:'usr_luan',role:'manager',name:'Sếp'},{id:'usr_long',role:'kts',name:'Long'},{id:'usr_duong',role:'marketing',name:'Dương'},{id:'lead',role:'lead_worker',name:'Cường'}];
      const prj = (id, name, deadline) => ({id,name,step:1,deadline,originalDeadline:deadline,assignees:[],isCompleted:false,history:[],dailyLogs:[],scope:[{room:'Bếp',item:'Cả phòng'}],subtasks:[]});
      localStorage.setItem('furni_report_db', JSON.stringify({users, attendance:[], systemLogs:[], projects:[prj('p1','NHÀ ANH MINH',future), prj('p2','CĂN HỘ CHỊ LAN',overdue)]}));
      window.users = users;
      window.writes = [];
      window.failWrites = false;
      const fake = method => async (...args) => {
        writes.push({method, args});
        await new Promise(r => setTimeout(r, 20));
        if (failWrites) throw new Error('mất kết nối');
      };
      for (const m of ['sbUpdateProject','sbInsertHistory','sbInsertSubtask','sbUpdateSubtask']) DB[m] = fake(m);
    }, {future, overdue});
    const toast = () => page.locator('#toast-container').innerText();
    const project = id => page.evaluate(id => DB.load().projects.find(p => p.id === id), id);
    const board = role => page.evaluate(role => { document.getElementById('app-modal')?.remove(); UI.renderProgressBoard(users.find(u => u.role === role)); }, role);

    // 1. Who can move the deadline.
    for (const role of ['manager', 'kts']) {
      await board(role);
      assert.equal(await page.locator('.btn-postpone-deadline').count(), 2, `${role} sees the deadline button on every card`);
    }
    await board('marketing');
    assert.equal(await page.locator('.btn-postpone-deadline').count(), 0, 'marketing cannot move deadlines');
    console.log('PASS Sếp and Long can tap "Hạn bàn giao"; Marketing only reads it');

    // 2. Quick +7 days from the current deadline; reason is required.
    await board('kts');
    await page.locator('.btn-postpone-deadline[data-project="p1"]').click();
    assert.equal(await page.locator('#postpone-deadline-form').isVisible(), true, 'tapping the deadline opens the dialog, not the project details');
    await page.click('[data-days="7"]');
    assert.equal(await page.inputValue('#postpone-date'), addDays(future, 7));
    assert.match(await page.locator('#postpone-preview').innerText(), /lùi 7 ngày/);
    const before = await page.evaluate(() => writes.length);
    await page.click('#postpone-deadline-form button[type="submit"]');
    assert.match(await toast(), /lý do/);
    assert.equal(await page.evaluate(() => writes.length), before, 'no write without a reason');
    console.log('PASS +7 days counts from the current deadline and a reason is required');

    // 3. Server refuses: old deadline stays, dialog stays open.
    await page.click('[data-reason="Chờ vật tư / phụ kiện"]');
    assert.equal(await page.inputValue('#postpone-reason'), 'Chờ vật tư / phụ kiện');
    await page.evaluate(() => { failWrites = true; });
    await page.click('#postpone-deadline-form button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#postpone-deadline-form button[type="submit"]').disabled);
    assert.match(await toast(), /Chưa lưu được hạn mới.*mất kết nối/);
    assert.equal((await project('p1')).deadline, future, 'failed save restores the old deadline');
    assert.equal((await project('p1')).history.length, 0);
    console.log('PASS a refused save keeps the old deadline and the dialog open');

    // 4. Save works: deadline, history with reason, "Đã dời 1 lần" badge.
    await page.evaluate(() => { failWrites = false; });
    await page.click('#postpone-deadline-form button[type="submit"]');
    await page.waitForFunction(id => DB.load().projects.find(p => p.id === id).history.length === 1, 'p1');
    const saved = await project('p1');
    assert.equal(saved.deadline, addDays(future, 7));
    assert.equal(saved.originalDeadline, future, 'original deadline is kept');
    assert.match(saved.history[0].action, /^Dời hạn công trình: .* → .*\. Lý do: Chờ vật tư/);
    const update = await page.evaluate(() => writes.filter(w => w.method === 'sbUpdateProject').pop().args);
    assert.deepEqual(update, ['p1', {deadline: addDays(future, 7)}], 'only the deadline column is written');
    await page.waitForFunction(() => document.querySelector('.progress-project-card[data-project="p1"] .deadline-moved-badge'));
    assert.match(await page.locator('.progress-project-card[data-project="p1"] .deadline-moved-badge').innerText(), /Đã dời 1 lần/);
    console.log('PASS saved deadline, reason in history, "Đã dời 1 lần" shown on the card');

    // 5. Overdue project: quick days count from today, never giving a past deadline.
    await page.locator('.btn-postpone-deadline[data-project="p2"]').click();
    await page.click('[data-days="3"]');
    assert.equal(await page.inputValue('#postpone-date'), vnDate(3));
    assert.match(await page.locator('#postpone-deadline-form').innerText(), /tính từ hôm nay/i);
    console.log('PASS overdue project: +3 days counts from today');

    // 6. Project details: "Dời hạn" button opens the same dialog.
    await page.evaluate(() => { document.getElementById('app-modal')?.remove(); UI.openProjectDetailsDrawer('p1', users[0], () => {}); });
    await page.click('#drawer-btn-postpone-deadline');
    assert.equal(await page.locator('#postpone-deadline-form').isVisible(), true);
    console.log('PASS "Dời hạn" button in project details');

    assert.deepEqual(errors, []);
    console.log('PASS no browser exceptions');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => { console.error('FAIL', err); process.exit(1); });
