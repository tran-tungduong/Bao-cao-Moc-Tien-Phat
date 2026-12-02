// New entry flows (js/workflow.js) on real-shaped data with every write mocked:
// new project with customer info, quick assign with due date, one daily report per day,
// the soft gate for a missed day and the "Hôm nay ai đã báo cáo?" card.
// Run: node tests/workflow-flows.cjs  (Playwright + Edge, all data and network isolated)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const runtime = 'C:/Users/Duong/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || runtime + 'playwright');

const vnDate = (offset = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date(Date.now() + offset * 86400000));
let lastWorkday = -1;
while (new Date(`${vnDate(lastWorkday)}T12:00:00Z`).getUTCDay() === 0) lastWorkday -= 1;
const strip = src => src.replace(/^import .*$/gm, '').replaceAll('export const ', 'const ');

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="toast-container"></div><div id="app"><main id="app-body-content"><div class="welcome-section">Chào</div><div id="manager-tab-content"></div></main></div></body></html>');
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
    await page.addStyleTag({content: fs.readFileSync('css/style.css', 'utf8') + fs.readFileSync('css/workflow.css', 'utf8')});
    await page.addScriptTag({content: strip(fs.readFileSync('js/db.js', 'utf8')) + '\nwindow.DB=DB;'});
    await page.addScriptTag({content: strip(fs.readFileSync('js/components.js', 'utf8')) + '\nwindow.Toast=Toast; window.Modal=Modal;'});
    await page.addScriptTag({content: "window.PushNotifications={emitEvent:async()=>true}; window.DispatchStore={load:async d=>({date:d,workers:{},report:{rows:[]}})};"});
    await page.addScriptTag({content: strip(fs.readFileSync('js/workflow.js', 'utf8')) + '\nwindow.Workflow=Workflow;'});
    await page.evaluate(({yesterday}) => {
      const users = [
        {id:'usr_luan',role:'manager',name:'Tôn Thất Uyên Luận (Sếp)'},{id:'usr_long',role:'kts',name:'Trần Hữu Nhật Long (KTS)'},
        {id:'usr_cuong',role:'lead_worker',name:'Trần Nhật Cường (Thợ chính)'},{id:'usr_ut',role:'lead_worker',name:'Út Út (Thợ chính)'}];
      const log = (id, reporterId, date) => ({id, date, createdAt:`${date}T10:00:00.000Z`, reporterId, approved:true, items:[], photos:['x']});
      localStorage.setItem('furni_report_db', JSON.stringify({users, attendance:[], systemLogs:[], projects:[{
        id:'p1', name:'NHÀ ANH MINH', step:1, deadline:'2099-01-01', originalDeadline:'2099-01-01', assignees:[], isCompleted:false, history:[],
        scope:[{room:'Bếp',item:'Cả phòng'},{room:'Phòng khách',item:'Cả phòng'}],
        subtasks:[
          {id:'t1',title:'[Bếp - Cả phòng]: Lắp tủ bếp dưới',assignedTo:'usr_cuong',status:'pending',type:'normal',items:[]},
          {id:'t2',title:'[Phòng khách - Cả phòng]: Lắp kệ tivi',assignedTo:'usr_cuong',status:'pending',type:'normal',items:[]},
          {id:'t3',title:'[Bếp - Cả phòng]: Đi silicone',assignedTo:'usr_ut',status:'pending',type:'normal',items:[]}],
        dailyLogs:[log('l1','usr_cuong',yesterday)]}]}));
      window.users = Object.fromEntries(users.map(u => [u.id, u]));
      window.writes = [];
      window.failWrites = false;
      const fake = method => async (...args) => {
        writes.push({method, args: JSON.parse(JSON.stringify(args))});
        await new Promise(r => setTimeout(r, 15));
        if (failWrites) throw new Error('mất kết nối');
      };
      for (const m of ['sbInsertProject','sbInsertSubtask','sbUpdateSubtask','sbInsertHistory','sbUpdateProject','sbInsertDailyLog','sbUpsertAttendance']) DB[m] = fake(m);
      DB.uploadPhotoToStorage = async url => url;
    }, {yesterday: vnDate(lastWorkday)});
    const toast = () => page.locator('#toast-container').innerText();
    const db = () => page.evaluate(() => DB.load());
    const writesOf = m => page.evaluate(m => writes.filter(w => w.method === m), m);
    const closeModal = () => page.evaluate(() => document.getElementById('app-modal')?.remove());
    const addPhoto = () => page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 40; c.height = 30;
      c.getContext('2d').fillRect(0, 0, 40, 30);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const dt = new DataTransfer(); dt.items.add(new File([blob], 'a.png', {type: 'image/png'}));
      const input = document.getElementById('wf-r-photos'); input.files = dt.files; input.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 400));
    });

    // 1. New project: customer info goes to projects.info; a refused save leaves nothing behind.
    await page.evaluate(() => { window.created = 0; Workflow.openCreateProject(users.usr_long, () => { window.created++; }); });
    await page.fill('#wf-c-name', 'NHÀ CHỊ THẢO');
    await page.fill('#wf-c-customer', 'Chị Thảo');
    await page.fill('#wf-c-phone', '0901 000 111');
    await page.fill('#wf-c-address', '45 Trần Não');
    await page.click('#wf-c-presets [data-room="Bếp"]');
    await page.fill('#wf-c-room', 'Phòng thờ');
    await page.press('#wf-c-room', 'Enter');
    assert.equal(await writesOf('sbInsertProject').then(w => w.length), 0, 'Enter adds a room, never submits');
    await page.evaluate(() => { failWrites = true; });
    await page.click('#wf-create .wf-submit');
    await page.waitForFunction(() => !document.querySelector('#wf-create .wf-submit').disabled);
    assert.match(await toast(), /Chưa lưu được công trình/);
    assert.equal((await db()).projects.some(p => p.name === 'NHÀ CHỊ THẢO'), false);
    await page.evaluate(() => { failWrites = false; });
    await page.click('#wf-create .wf-submit');
    await page.waitForFunction(() => window.created === 1);
    const inserted = (await writesOf('sbInsertProject')).pop().args[0];
    assert.equal(inserted.info.customer, 'Chị Thảo');
    assert.equal(inserted.info.leadId, 'usr_long');
    assert.deepEqual(inserted.scope.map(s => s.room), ['Bếp', 'Phòng thờ']);
    assert.equal(await page.locator('[data-next="assign"]').isVisible(), true, 'offers to assign work right away');
    console.log('PASS new project saves customer info and rooms, rolls back on failure, then offers "Giao việc"');

    // 2. Quick assign: no worker preselected; due date saved; new room added to the project.
    await page.click('[data-next="assign"]');
    assert.equal(await page.inputValue('#wf-a-project'), inserted.id, 'opens on the new project');
    await page.click('#wf-a-rooms [data-room="Phòng thờ"]');
    await page.fill('#wf-a-text', 'Đóng tủ thờ');
    await page.click('[data-submit="close"]');
    assert.match(await toast(), /Chọn thợ/);
    await page.click('[data-worker="usr_ut"]');
    await page.click('[data-due="tomorrow"]');
    await page.click('[data-submit="more"]');
    await page.waitForFunction(() => document.querySelectorAll('.wf-added li').length === 1);
    const task = (await writesOf('sbInsertSubtask')).pop().args[0];
    assert.equal(task.title, '[Phòng thờ - Cả phòng]: Đóng tủ thờ');
    assert.equal(task.assignedTo, 'usr_ut');
    assert.equal(task.dueDate, vnDate(1));
    assert.equal(await page.inputValue('#wf-a-text'), '', 'ready for the next task');
    await closeModal();
    console.log('PASS quick assign requires a worker and stores the due date');

    // 3. Daily report: one form for all tasks; "Vướng" needs a reason; photo required.
    await page.evaluate(() => { window.reported = 0; Workflow.openDailyReport(users.usr_cuong, {}, () => { window.reported++; }); });
    assert.equal(await page.locator('.wf-task').count(), 2, 'lists every open task of the worker');
    await page.click('.wf-task[data-task="t1"] [data-state="done"]');
    await page.click('.wf-task[data-task="t2"] [data-state="blocked"]');
    await page.click('#wf-report .wf-submit');
    assert.match(await toast(), /Vướng/);
    await page.fill('.wf-task[data-task="t2"] .wf-note', 'Thiếu bản lề');
    await page.click('#wf-report .wf-submit');
    assert.match(await toast(), /ảnh/);
    await addPhoto();
    await page.click('#wf-report .wf-submit');
    await page.waitForFunction(() => window.reported === 1);
    const after = (await db()).projects.find(p => p.id === 'p1');
    assert.equal(after.subtasks.find(t => t.id === 't1').status, 'completed');
    assert.match(after.subtasks.find(t => t.id === 't2').items[0].pendingNotes, /VƯỚNG: Thiếu bản lề/);
    const todayLog = after.dailyLogs.find(l => l.date === vnDate() && l.reporterId === 'usr_cuong');
    assert.ok(todayLog, 'one report for today');
    assert.equal(todayLog.status, 'delayed', 'a blocked task marks the report as delayed');
    assert.deepEqual(todayLog.items.map(i => i.taskId), ['t1', 't2']);
    console.log('PASS daily report covers all tasks at once, needs a reason for "Vướng" and a photo');

    // 4. Soft gate: Út did not report the last working day and cannot dismiss the ask.
    await page.waitForFunction(() => !document.getElementById('app-modal'));
    await page.evaluate(() => Workflow.decorateWorkerView(users.usr_ut, () => {}));
    assert.equal(await page.locator('.wf-gate').isVisible(), true);
    assert.equal(await page.locator('#modal-close-btn').count(), 0, 'no × on the gate');
    await page.mouse.click(5, 5);
    assert.equal(await page.locator('.wf-gate').isVisible(), true, 'tapping outside does not close it');
    assert.match(await page.locator('.wf-daily-cta').innerText(), /Còn thiếu báo cáo/);
    await page.click('[data-gate="off"]');
    const att = (await db()).attendance.find(a => a.userId === 'usr_ut' && a.date === vnDate(lastWorkday));
    assert.equal(att && att.status, 'absent', '"Hôm đó tôi nghỉ" records the day off');
    await closeModal();
    await page.evaluate(() => { Workflow._gateShown = new Set(); Workflow.decorateWorkerView(users.usr_cuong, () => {}); });
    assert.equal(await page.locator('.wf-gate').count(), 0, 'no gate for a worker who reported');
    console.log('PASS soft gate for a missed working day; a day off or a report clears it');

    // 5. Manager card: who has reported, who has not.
    await page.evaluate(() => { Workflow._watchDay = 0; Workflow.mountReportWatch(document.getElementById('manager-tab-content'), users.usr_luan, () => {}); });
    const card = await page.locator('.wf-watch').innerText();
    assert.match(card, /Hôm nay ai đã báo cáo\?/);
    assert.match(card, /1\/2 thợ đã gửi báo cáo hôm nay/);
    assert.match(card, /CHƯA GỬI BÁO CÁO[\s\S]*Út Út/i);
    assert.match(card, /ĐÃ GỬI BÁO CÁO[\s\S]*Trần Nhật Cường/i);
    assert.match(card, /Bảng điều phối thợ của Long: chưa nhập/);
    console.log('PASS "Hôm nay ai đã báo cáo?" lists who still owes a report');

    assert.deepEqual(errors, []);
    console.log('PASS no browser exceptions');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => { console.error('FAIL', err); process.exit(1); });
