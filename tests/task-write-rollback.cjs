// Task writes must wait for Supabase and undo the local change when the server refuses,
// so the screen never shows a task that was not saved (or hides one that still exists).
// Run: node tests/task-write-rollback.cjs  (Node built-ins only, all writes mocked)
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const source = fs.readFileSync('js/db.js', 'utf8').replace(/^import .*$/gm, '');

function harness() {
  const cache = new Map();
  const h = { fail: false, writes: [] };
  const result = () => Promise.resolve(h.fail ? { error: { message: 'mất kết nối' } } : { error: null });
  const query = (table, op, payload) => {
    h.writes.push({ table, op, payload });
    const chain = { eq: () => chain, neq: () => chain, then: (res, rej) => result().then(res, rej) };
    return chain;
  };
  const context = {
    console: { log() {}, warn() {}, error() {} }, AbortController, setTimeout, clearTimeout,
    URLSearchParams, window: { location: { search: '' }, history: { replaceState() {} } }, document: { title: '' },
    navigator: { onLine: true },
    localStorage: { getItem: k => cache.get(k) || null, setItem: (k, v) => cache.set(k, v), removeItem: k => cache.delete(k) },
    supabase: { createClient: () => ({ from: table => ({
      insert: p => query(table, 'insert', p), update: p => query(table, 'update', p), delete: () => query(table, 'delete')
    }) }) }
  };
  vm.createContext(context);
  vm.runInContext(source.replace('export const DB =', 'const DB =') + '\nglobalThis.db = DB;', context);
  cache.set('furni_report_db', JSON.stringify({
    users: [{ id: 'usr_luan', name: 'Sếp', role: 'manager' }, { id: 'w1', name: 'Thợ A', role: 'lead_worker' }],
    attendance: [], systemLogs: [],
    projects: [{ id: 'p1', name: 'CT', assignees: [], scope: [{ room: 'Bếp', item: 'Cả phòng' }], history: [],
      subtasks: [{ id: 's1', title: '[Bếp - Cả phòng]: Ráp tủ', assignedTo: 'w1', status: 'pending', type: 'normal' }], dailyLogs: [] }]
  }));
  h.db = context.db;
  h.project = () => h.db.load().projects[0];
  return h;
}

const hist = action => ({ timestamp: new Date().toISOString() + Math.random(), action, user: 'Sếp' });
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('add: success keeps task and writes subtask then history', async () => {
  const h = harness();
  await h.db.addSubtask('p1', { id: 's2', title: '[Bếp - Cả phòng]: Sơn', assignedTo: 'w1', status: 'pending', type: 'normal' }, hist('giao'));
  assert.ok(h.project().subtasks.some(t => t.id === 's2'));
  assert.deepEqual(h.writes.map(w => w.table), ['subtasks', 'project_history']);
});

test('add: server refusal removes task and history locally and throws a readable error', async () => {
  const h = harness(); h.fail = true;
  await assert.rejects(h.db.addSubtask('p1', { id: 's2', title: 'x', assignedTo: 'w1', status: 'pending', type: 'normal' }, hist('giao')),
    /Chưa lưu được nhiệm vụ.*mất kết nối/);
  assert.ok(!h.project().subtasks.some(t => t.id === 's2'));
  assert.equal(h.project().history.length, 0);
  assert.equal(h.writes.filter(w => w.table === 'project_history').length, 0, 'no history for a failed task');
});

test('update: server refusal restores previous title and worker', async () => {
  const h = harness(); h.fail = true;
  await assert.rejects(h.db.updateSubtask('p1', 's1', { title: 'mới', assignedTo: '' }, { title: 'mới', assigned_to: '' }, hist('sửa')));
  const t = h.project().subtasks.find(x => x.id === 's1');
  assert.equal(t.title, '[Bếp - Cả phòng]: Ráp tủ');
  assert.equal(t.assignedTo, 'w1');
  assert.equal(h.project().history.length, 0);
});

test('update: success applies fields', async () => {
  const h = harness();
  await h.db.updateSubtask('p1', 's1', { assignedTo: 'usr_luan' }, { assigned_to: 'usr_luan' }, hist('giao'));
  assert.equal(h.project().subtasks[0].assignedTo, 'usr_luan');
});

test('delete: server refusal puts the task back', async () => {
  const h = harness(); h.fail = true;
  await assert.rejects(h.db.deleteSubtask('p1', 's1', 'usr_luan'), /Chưa xoá được nhiệm vụ/);
  assert.ok(h.project().subtasks.some(t => t.id === 's1'));
  assert.equal(h.project().history.length, 0);
});

test('delete: success removes the task', async () => {
  const h = harness();
  await h.db.deleteSubtask('p1', 's1', 'usr_luan');
  assert.ok(!h.project().subtasks.some(t => t.id === 's1'));
});

(async () => {
  for (const [name, fn] of tests) { await fn(); console.log('PASS', name); }
  console.log(`${tests.length} task-write checks passed; all writes mocked.`);
})().catch(err => { console.error('FAIL', err); process.exit(1); });
