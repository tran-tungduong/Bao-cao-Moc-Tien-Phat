// New entry flows (js/workflow.js) on real-shaped data with every write mocked:
// new project with customer info, quick assign with due date, one daily report per day,
// the optional catch-up link for a missed day, the day plan and the "Hôm nay thợ làm gì?" card.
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
const strip = src => src.replace(/^import .*$/gm, '').replaceAll('export const ', 'const ').replace(/^export (async )?function /gm, '$1function ');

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
    await page.addScriptTag({content: "window.PushNotifications={emitEvent:async()=>true};"});
    await page.addScriptTag({content: '{' + strip(fs.readFileSync('js/dispatch.js', 'utf8')).replace(/^(async )?function /gm, '$1function ') + '\nwindow.DispatchStore=DispatchStore; window.DispatchView=DispatchView; window.scheduleTask=scheduleTask; window.findOpenTask=findOpenTask; window.TaskOps=TaskOps; window.autoFillDay=autoFillDay;}'});
    await page.addScriptTag({content: '{' + strip(fs.readFileSync('js/workflow.js', 'utf8')) + '\nwindow.Workflow=Workflow;}'});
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
    await page.click('[data-due="next"]');
    await page.click('[data-submit="more"]');
    await page.waitForFunction(() => document.querySelectorAll('.wf-added li').length === 1);
    const task = (await writesOf('sbInsertSubtask')).pop().args[0];
    assert.equal(task.title, '[Phòng thờ - Cả phòng]: Đóng tủ thờ');
    assert.equal(task.assignedTo, 'usr_ut');
    assert.equal(task.dueDate, vnDate(1), 'hạn: hôm sau'); assert.equal(task.startDate, vnDate(), 'bắt đầu: hôm nay');
    assert.equal(await page.inputValue('#wf-a-text'), '', 'ready for the next task');
    await closeModal();
    console.log('PASS quick assign requires a worker and stores the due date');

    // 2b. Task names: nonsense is refused, a bare công đoạn asks once, "Cả công trình" jobs are fine.
    const rules = await page.evaluate(() => ['.', '21', 'ab', 'cắt cnc', 'Lắp ráp hoàn thiện tại công trình', 'Tủ bếp dưới']
      .map(t => [t, (DB.checkTaskName(t, 'Bếp') || {}).level || 'ok', (DB.checkTaskName(t, DB.WHOLE_PROJECT_ROOM) || {}).level || 'ok']));
    assert.deepEqual(rules, [
      ['.', 'block', 'block'], ['21', 'block', 'block'], ['ab', 'block', 'block'],
      ['cắt cnc', 'warn', 'ok'], ['Lắp ráp hoàn thiện tại công trình', 'warn', 'ok'], ['Tủ bếp dưới', 'ok', 'ok']]);
    await page.evaluate(() => Workflow.openQuickAssign(users.usr_long, { projectId: 'p1' }, () => {}));
    await page.click('#wf-a-rooms [data-room="Bếp"]');
    await page.click('[data-worker="usr_ut"]');
    const tasksBefore = (await writesOf('sbInsertSubtask')).length;
    await page.fill('#wf-a-text', '21');
    await page.click('[data-submit="close"]');
    assert.match(await toast(), /chưa rõ nghĩa/);
    await page.fill('#wf-a-text', 'lắp ráp');
    await page.click('[data-submit="close"]');
    assert.equal(await page.locator('#wf-a-warn').isVisible(), true, 'a bare công đoạn shows a warning first');
    assert.equal((await writesOf('sbInsertSubtask')).length, tasksBefore, 'nothing saved yet');
    await page.click('#wf-a-warn [data-force]');
    await page.waitForFunction(n => writes.filter(w => w.method === 'sbInsertSubtask').length === n + 1, tasksBefore);
    await page.evaluate(() => Workflow.openQuickAssign(users.usr_long, { projectId: 'p1' }, () => {}));
    await page.click('#wf-a-rooms [data-room="Cả công trình"]');
    assert.equal(await page.locator('#wf-a-jobs').isVisible(), true, 'workshop job suggestions for the whole project');
    await page.click('#wf-a-jobs [data-job="Cắt CNC"]');
    await page.click('[data-worker="usr_cuong"]');
    await page.click('[data-submit="close"]');
    await page.waitForFunction(n => writes.filter(w => w.method === 'sbInsertSubtask').length === n + 2, tasksBefore);
    const wholeTask = (await writesOf('sbInsertSubtask')).pop().args[0];
    assert.equal(wholeTask.title, '[Cả công trình - Cả phòng]: Cắt CNC', 'no warning for a whole-project workshop job');
    assert.ok((await db()).projects.find(p => p.id === 'p1').scope.some(sc => sc.room === 'Cả công trình'), 'shown as its own group on the board');
    await page.evaluate(() => {
      // keep the next steps focused on the original three tasks
      const d = DB.load(); const p = d.projects.find(x => x.id === 'p1');
      p.subtasks = p.subtasks.filter(t => ['t1', 't2', 't3'].includes(t.id)); DB.save(d);
    });
    await closeModal();
    console.log('PASS task names: nonsense refused, bare công đoạn warned once, "Cả công trình" jobs accepted');

    // 2c. Continuing and duplicates: an open task is reused, never copied; it lands on today's plan.
    const day = () => page.evaluate(() => DispatchStore.load(DB.vnToday()));
    const countT1 = () => page.evaluate(() => DB.load().projects[0].subtasks.filter(t => /Lắp tủ bếp dưới/.test(t.title)).length);
    // (a) Út types the same name as Cường's open task -> asked; "Làm cùng hôm nay" adds no task.
    await page.evaluate(() => Workflow.openQuickAssign(users.usr_long, { projectId: 'p1' }, () => {}));
    await page.click('#wf-a-rooms [data-room="Bếp"]');
    assert.equal(await page.locator('#wf-a-open [data-open="t1"]').isVisible(), true, 'open tasks of the room are listed');
    await page.fill('#wf-a-text', 'lắp tủ bếp  dưới');
    await page.click('[data-worker="usr_ut"]');
    await page.click('[data-submit="close"]');
    assert.equal(await page.locator('#wf-a-exists').isVisible(), true, 'same name -> asks instead of copying');
    assert.match(await page.locator('#wf-a-exists').innerText(), /đang do Trần Nhật Cường phụ trách/);
    await page.click('#wf-a-exists [data-choice="joint"]');
    await page.waitForFunction(() => !document.getElementById('app-modal') || document.querySelector('#wf-a-added li'));
    assert.equal(await countT1(), 1, 'no duplicate task');
    let plan = await day();
    assert.deepEqual(plan.workers.usr_ut.rows.filter(r => r.taskId === 't1').map(r => [r.taskId, r.joint]), [['t1', true]], 'joint row on Út\'s plan for today');
    await closeModal();
    // (b) Tomorrow-style continue: tap the open task, same owner -> no new task, due date and plan updated.
    await page.waitForFunction(() => !document.getElementById('app-modal'));
    await page.evaluate(() => Workflow.openQuickAssign(users.usr_long, { projectId: 'p1' }, () => {}));
    await page.click('#wf-a-rooms [data-room="Bếp"]');
    await page.click('#wf-a-open [data-open="t1"]');
    assert.equal(await page.inputValue('#wf-a-text'), 'Lắp tủ bếp dưới');
    assert.equal(await page.locator('[data-worker="usr_cuong"].is-on').count(), 1, 'the owner is preselected');
    assert.equal(await page.locator('#wf-a-today').count(), 0, 'no "lịch hôm nay" checkbox: giving work always plans it');
    await page.click('[data-start="tomorrow"]');
    await page.click('[data-submit="more"]');
    await page.waitForFunction(() => document.querySelectorAll('.wf-added li').length === 1);
    assert.equal(await countT1(), 1, 'continuing never copies the task');
    assert.equal((await db()).projects[0].subtasks.find(t => t.id === 't1').dueDate, vnDate(1));
    const tomorrowPlan = () => page.evaluate(d => DispatchStore.load(d), vnDate(1));
    plan = await tomorrowPlan();
    assert.equal(plan.workers.usr_cuong.rows.filter(r => r.taskId === 't1').length, 1, '"Ngày mai" -> on Cường\'s plan for tomorrow');
    // giving the same task again for the same day does not add a second row
    await page.click('#wf-a-open [data-open="t1"]');
    await page.click('[data-start="tomorrow"]');
    await page.click('[data-submit="more"]');
    await page.waitForFunction(() => document.querySelectorAll('.wf-added li').length === 2);
    plan = await tomorrowPlan();
    assert.equal(plan.workers.usr_cuong.rows.filter(r => r.taskId === 't1').length, 1, 'still one row');
    await page.click('[data-start="today"]');
    // (c) "Chuyển hẳn" changes the owner, still no copy.
    await page.fill('#wf-a-text', 'Lắp kệ tivi');
    await page.click('#wf-a-rooms [data-room="Phòng khách"]');
    await page.fill('#wf-a-text', 'Lắp kệ tivi');
    await page.click('[data-worker="usr_ut"]');
    await page.click('[data-submit="more"]');
    await page.click('#wf-a-exists [data-choice="move"]');
    await page.waitForFunction(() => DB.load().projects[0].subtasks.find(t => t.id === 't2').assignedTo === 'usr_ut');
    assert.equal((await db()).projects[0].subtasks.filter(t => /Lắp kệ tivi/.test(t.title)).length, 1);
    await closeModal();
    await page.evaluate(() => {
      // back to the starting owners for the next steps
      const d = DB.load(); const t2 = d.projects[0].subtasks.find(t => t.id === 't2'); t2.assignedTo = 'usr_cuong'; t2.dueDate = undefined;
      d.projects[0].subtasks.find(t => t.id === 't1').dueDate = undefined; DB.save(d);
    });
    console.log('PASS open tasks are reused (giao tiếp / làm cùng / chuyển hẳn), never copied, and land once on today\'s plan');

    // 3. Daily report: one form for all tasks; "Vướng" needs a reason; photo required.
    await page.evaluate(() => { window.reported = 0; Workflow.openDailyReport(users.usr_cuong, {}, () => { window.reported++; }); });
    assert.equal(await page.locator('#wf-report > section .wf-task').count(), 2, 'lists every open task of the worker');
    assert.equal(await page.locator('.wf-others .wf-task[data-task="t3"]').count(), 1, "another worker's task is offered under \"Làm cùng\"");
    await page.click('.wf-task[data-task="t1"] [data-state="done"]');
    assert.equal(await page.locator('.wf-task[data-task="t1"] .wf-stages').isVisible(), false, 'no steps to pick for a finished task');
    await page.click('.wf-task[data-task="t2"] [data-state="blocked"]');
    assert.equal(await page.locator('.wf-task[data-task="t2"] .wf-stages').isVisible(), true, 'steps appear for a task still in progress');
    await page.click('.wf-task[data-task="t2"] [data-stage="Lắp công trình"]');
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
    assert.equal(after.subtasks.find(t => t.id === 't2').items[0].stage, 'Lắp công trình', 'the tapped công đoạn is kept on the task');
    assert.equal(await page.evaluate(() => Workflow.stageBadge(DB.load().projects[0].subtasks.find(t => t.id === 't2')).includes('Bước: Lắp công trình')), true);
    const todayLog = after.dailyLogs.find(l => l.date === vnDate() && l.reporterId === 'usr_cuong');
    assert.ok(todayLog, 'one report for today');
    assert.equal(todayLog.status, 'delayed', 'a blocked task marks the report as delayed');
    assert.deepEqual(todayLog.items.map(i => i.taskId), ['t1', 't2']);
    assert.equal(todayLog.items.find(i => i.taskId === 't2').stage, 'Lắp công trình');
    console.log('PASS daily report covers all tasks at once, needs a reason for "Vướng" and a photo');

    // 4. No blocking ask for a missed day: only a quiet, optional "Báo bổ sung" link.
    await page.waitForFunction(() => !document.getElementById('app-modal'));
    await page.evaluate(() => Workflow.decorateWorkerView(users.usr_ut, () => {}));
    assert.equal(await page.locator('#app-modal').count(), 0, 'nothing pops up for a missed day');
    assert.match(await page.locator('.wf-daily-cta').innerText(), /Báo cáo cuối ngày/, 'the card talks about today');
    assert.match(await page.locator('[data-catchup]').innerText(), /Quên báo cáo .*\? Báo bổ sung/);
    await page.click('[data-catchup]');
    assert.match(await page.locator('#modal-dialog-title').innerText(), /Báo cáo bù/, 'the link opens a catch-up report for that day');
    assert.equal(await page.locator('#modal-close-btn').count(), 1, 'and it can be closed');
    await closeModal();
    await page.evaluate(() => Workflow.decorateWorkerView(users.usr_cuong, () => {}));
    assert.equal(await page.locator('[data-catchup]').count(), 0, 'no catch-up link for a worker who reported');
    console.log('PASS a missed day only shows an optional "Báo bổ sung" link, never a blocking ask');

    // 5. Manager card: each worker's day from the plan — what, where, reported or not.
    await page.evaluate(() => { Workflow._watchDay = 0; Workflow.mountReportWatch(document.getElementById('manager-tab-content'), users.usr_luan, () => {}); });
    await page.waitForFunction(() => !/Đang tải lịch/.test(document.querySelector('.wf-watch [data-dispatch]').textContent));
    const card = await page.locator('.wf-watch').innerText();
    assert.match(card, /Hôm nay thợ làm gì\?/);
    assert.match(card, /1\/2 thợ đã gửi báo cáo hôm nay/);
    const rowOf = name => page.locator('.wf-day-row', { hasText: name }).innerText();
    assert.match(await rowOf('Út Út'), /NHÀ ANH MINH · Lắp tủ bếp dưới \(làm cùng\)[\s\S]*Chưa báo cáo|Chưa báo cáo[\s\S]*NHÀ ANH MINH · Lắp tủ bếp dưới \(làm cùng\)/i, "Út's planned job and missing report");
    assert.match(await rowOf('Trần Nhật Cường'), /Báo cáo \d{2}:\d{2}/, "Cường's report time");
    console.log('PASS "Hôm nay thợ làm gì?" shows each worker\'s planned jobs and report status');

    // 4b. A helper reports on someone else's task from "Làm cùng": shared report with the owner.
    await page.waitForFunction(() => !document.getElementById('app-modal'));
    await page.evaluate(() => { window.reported2 = 0; DB.setDispatchGrants(DB.vnToday(), {}); Workflow.openDailyReport(users.usr_ut, {}, () => { window.reported2++; }); });
    await page.click('.wf-others summary');
    await page.click('.wf-others .wf-task[data-task="t2"] [data-state="doing"]');
    await page.click('.wf-others .wf-task[data-task="t2"] [data-stage="Ráp xưởng"]');
    await addPhoto();
    await page.click('#wf-report .wf-submit');
    await page.waitForFunction(() => window.reported2 === 1);
    const shared = (await db()).projects[0].dailyLogs.find(l => l.reporterId === 'usr_ut' && l.items.some(i => i.taskId === 't2'));
    assert.equal(shared && shared.approverId, 'usr_cuong', 'recorded as working together with the owner');
    assert.equal((await db()).projects[0].subtasks.find(t => t.id === 't2').assignedTo, 'usr_cuong', 'owner unchanged');
    console.log('PASS "Làm cùng người khác" lets a helper report on another worker\'s task as a shared report');


    // 6. Điều phối creates a task in a new room: the room joins the project, the planned day is the deadline.
    const made = await page.evaluate(async () => {
      const t = await TaskOps.createTask('p1', 'Phòng thờ', 'Cả phòng', 'Tủ thờ', 'usr_cuong', users.usr_long, '2026-12-05');
      const p = DB.load().projects[0];
      return { rooms: p.scope.map(sc => sc.room), due: p.subtasks.find(x => x.id === t.id).dueDate };
    });
    assert.ok(made.rooms.includes('Phòng thờ'), 'new room added to the project');
    assert.equal(made.due, '2026-12-05');
    await page.evaluate(() => Workflow.openQuickAssign(users.usr_long, { projectId: 'p1' }, () => {}));
    assert.equal(await page.locator('#wf-a-rooms [data-room="Phòng thờ"]').count(), 1, 'quick assign sees rooms made in Điều phối');
    await closeModal();
    console.log('PASS Điều phối: new room joins the project, planned day becomes the task deadline');

    // 7. Today's plan fills itself: unfinished jobs carry over, jobs whose work day is today appear.
    const filled = await page.evaluate(async () => {
      const today = DB.vnToday();
      const d = DB.load(); const p = d.projects[0];
      p.subtasks.push({ id: 'tc', title: '[Bếp - Cả phòng]: Tủ kho', assignedTo: 'usr_ut', status: 'pending', type: 'normal', items: [] });
      p.subtasks.push({ id: 'td', title: '[Bếp - Cả phòng]: Tủ rượu', assignedTo: 'usr_minhnhat', status: 'pending', type: 'normal', items: [], dueDate: today });
      const tomorrowIso = (() => { const t = new Date(`${today}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); })();
      p.subtasks.push({ id: 'te', title: '[Bếp - Cả phòng]: Cắt CNC + dán cạnh 8 tấm', assignedTo: 'usr_minhnhat', status: 'pending', type: 'normal', items: [], startDate: today, dueDate: tomorrowIso });
      DB.save(d);
      // yesterday's plan had "Tủ kho" for Út, unfinished
      const back = new Date(`${today}T12:00:00Z`); back.setUTCDate(back.getUTCDate() - 1);
      const yesterday = back.toISOString().slice(0, 10);
      await DispatchStore.mutate(yesterday, day => { day.workers.usr_ut = { attendance: 'Có làm', rows: [{ projectId: 'p1', project: 'NHÀ ANH MINH', room: 'Bếp', kind: 'task', taskId: 'tc', task: 'Tủ kho', joint: false }] }; }, users.usr_long);
      const all = JSON.parse(localStorage.getItem('mtp_crew_dispatch_local_v1') || '{}');
      if (all[today]) { delete all[today].autoFilled; all[today].autoAdded = []; localStorage.setItem('mtp_crew_dispatch_local_v1', JSON.stringify(all)); }
      DispatchStore.cache.clear();
      await autoFillDay(today, users.usr_long);
      let plan = await DispatchStore.load(today);
      const carried = (plan.workers.usr_ut.rows || []).find(r => r.taskId === 'tc');
      const dueToday = (plan.workers.usr_minhnhat?.rows || []).find(r => r.taskId === 'td');
      const startsToday = (plan.workers.usr_minhnhat?.rows || []).some(r => r.taskId === 'te');
      // Long removes "Tủ rượu" from today's plan: a later auto-fill must not bring it back
      await DispatchStore.mutate(today, day => { day.workers.usr_minhnhat.rows = day.workers.usr_minhnhat.rows.filter(r => r.taskId !== 'td'); }, users.usr_long);
      await autoFillDay(today, users.usr_long);
      plan = await DispatchStore.load(today);
      const back2 = (plan.workers.usr_minhnhat?.rows || []).some(r => r.taskId === 'td');
      return { carried: !!carried && carried.carried === true, dueToday: !!dueToday, startsToday, back2 };
    });
    assert.deepEqual(filled, { carried: true, dueToday: true, startsToday: true, back2: false });
    console.log('PASS today\'s plan fills itself (carry-over + work day today); a removed row stays removed');

    assert.deepEqual(errors, []);
    console.log('PASS no browser exceptions');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => { console.error('FAIL', err); process.exit(1); });
