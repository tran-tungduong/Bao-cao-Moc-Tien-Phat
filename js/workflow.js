// Luồng nhập liệu mới:
//  1. Tạo công trình mới — thông tin khách hàng + chọn phòng mẫu, xong thì giao việc ngay.
//  2. Giao việc nhanh — một form duy nhất: công trình → phòng → việc → thợ → hạn.
//  3. Báo cáo cuối ngày của thợ — một lần cho mọi việc: Xong / Đang làm / Vướng, ảnh chung.
//  4. Nhắc nhẹ — ngày làm việc trước chưa báo cáo thì có dòng "Báo bổ sung" (không bắt buộc).
//  5. Thẻ "Nhập liệu hôm nay" cho Sếp/Long — ai đã/chưa báo cáo, Long đã điều phối chưa, việc quá hạn.
//
// project.info (khách hàng, SĐT, địa chỉ, phụ trách, ngày bắt đầu) is stored in projects.info,
// task.dueDate (hạn việc) in subtasks.due_date.
import { DB } from './db.js?v=20261204-dates1';
import { Toast, Modal } from './components.js?v=20260915-egress-phase2';
import { PushNotifications } from './notifications.js?v=20261204-dates1';
import { DispatchStore, scheduleTask, findOpenTask, autoFillDay } from './dispatch.js?v=20261204-dates1';

const ROOM_PRESETS = ['Phòng khách', 'Bếp', 'Phòng ăn', 'PN master', 'PN 1', 'PN 2', 'WC', 'Ban công', 'Cầu thang', 'Văn phòng'];
const WORKER_ROLES = ['lead_worker', 'assistant_worker'];
// Công đoạn of one món, tapped in the daily report (not separate tasks).
const STAGES = ['Cắt CNC', 'Dán cạnh', 'Ráp xưởng', 'Lắp công trình', 'Hoàn thiện'];
// Common workshop jobs for "Cả công trình".
const WHOLE_JOBS = ['Cắt CNC', 'Dán cạnh', 'Ráp xưởng', 'Đóng gói, chở hàng'];
const OFFICE_ROLES = ['manager', 'kts', 'sales'];
const STATES = {
  done: { label: 'Xong', icon: 'fa-check', progress: 100 },
  doing: { label: 'Đang làm', icon: 'fa-person-digging', progress: 50 },
  blocked: { label: 'Vướng', icon: 'fa-triangle-exclamation', progress: 50 }
};

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortName = name => String(name || '').replace(/\s*\([^)]*\)/g, '').trim() || 'Chưa rõ';
const vnDate = (offsetDays = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date(Date.now() + offsetDays * 86400000));
const dayDiff = (a, b) => Math.round((new Date(`${a}T12:00:00Z`) - new Date(`${b}T12:00:00Z`)) / 86400000);
const isSunday = iso => new Date(`${iso}T12:00:00Z`).getUTCDay() === 0;
const dayLabel = iso => {
  const today = vnDate();
  if (iso === today) return 'hôm nay';
  if (iso === vnDate(-1)) return 'hôm qua';
  if (iso === vnDate(1)) return 'ngày mai';
  const d = new Date(`${iso}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' }).format(d);
  return `${weekday} ${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const timeOf = iso => {
  try { return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }); } catch (_) { return ''; }
};
const vnDateOf = iso => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)); } catch (_) { return ''; }
};
const parseTitle = title => {
  const m = String(title || '').match(/^\s*\[([^\]]+)\]:\s*(.*)$/s);
  if (!m) return { room: '', name: String(title || '') };
  return { room: m[1].split(' - ')[0].trim(), name: m[2].trim() };
};
const newId = prefix => `${prefix}_${Math.random().toString(36).slice(2, 11)}`;

const taskStage = task => (task && task.status !== 'completed' && Array.isArray(task.items) && task.items[0] && task.items[0].stage) || '';

function dueBadge(dueDate, done = false) {
  if (!dueDate || done) return '';
  const diff = dayDiff(dueDate, vnDate());
  if (diff < 0) return `<span class="wf-due is-late">Trễ ${-diff} ngày</span>`;
  if (diff === 0) return '<span class="wf-due is-today">Hạn hôm nay</span>';
  if (diff === 1) return '<span class="wf-due">Hạn ngày mai</span>';
  return `<span class="wf-due">Hạn ${dayLabel(dueDate)}</span>`;
}

// Report days of a user: own reports plus shared reports where they worked together.
function reportsOn(db, userId, date) {
  const logs = [];
  (db.projects || []).forEach(p => (p.dailyLogs || []).forEach(l => {
    if (l.date === date && (l.reporterId === userId || l.approverId === userId)) logs.push({ log: l, project: p });
  }));
  return logs.sort((a, b) => String(a.log.createdAt).localeCompare(String(b.log.createdAt)));
}

function attendanceOn(db, userId, date) {
  return (db.attendance || []).find(a => a.userId === userId && a.date === date) || null;
}

// Open tasks a worker should report: their own, plus tasks dispatched to them today.
function workerTasks(db, user) {
  const dispatched = DB.getDispatchTaskIds(user.id);
  const rows = [];
  (db.projects || []).filter(p => !p.isCompleted).forEach(project => {
    (project.subtasks || []).forEach(task => {
      if (task.status === 'completed') return;
      if (task.assignedTo === user.id || dispatched.has(task.id)) rows.push({ project, task });
    });
  });
  return rows;
}

// Last working day (Mon–Sat) before today that the worker should have reported, or null.
function missedReportDay(db, user) {
  let d = -1;
  while (isSunday(vnDate(d))) d -= 1;
  const date = vnDate(d);
  if (reportsOn(db, user.id, date).length) return null;
  const att = attendanceOn(db, user.id, date);
  if (att && att.status === 'absent') return null;
  // Only ask when the worker actually had work then: an open task now, or one finished since.
  const hadWork = (db.projects || []).some(p => (p.subtasks || []).some(t =>
    t.assignedTo === user.id && (t.status !== 'completed' || String(t.completedAt || '').slice(0, 10) >= date)));
  return hadWork ? date : null;
}

async function compressImage(file, max = 1000, quality = 0.7) {
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Ảnh không hợp lệ.'));
    el.src = url;
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

export const Workflow = {
  // Small "Bước: …" badge for a task that is in progress at a known công đoạn.
  stageBadge(task) {
    const stage = taskStage(task);
    return stage ? ` <span class="wf-stage">Bước: ${esc(stage)}</span>` : '';
  },

  // ------------------------------------------------------------------ project info
  projectInfoHtml(project) {
    const info = project && project.info;
    if (!info) return '';
    const db = DB.load();
    const lead = info.leadId ? db.users.find(u => u.id === info.leadId) : null;
    const tel = String(info.phone || '').replace(/[^\d+]/g, '');
    const parts = [
      info.customer ? `<span><i class="fas fa-user"></i> ${esc(info.customer)}</span>` : '',
      info.phone ? `<a href="tel:${esc(tel)}" onclick="event.stopPropagation()"><i class="fas fa-phone"></i> ${esc(info.phone)}</a>` : '',
      info.address ? `<span><i class="fas fa-location-dot"></i> ${esc(info.address)}</span>` : '',
      lead ? `<span><i class="fas fa-user-tie"></i> Phụ trách: ${esc(shortName(lead.name))}</span>` : '',
      info.startDate ? `<span><i class="fas fa-play"></i> Bắt đầu ${esc(dayLabel(info.startDate))}</span>` : ''
    ].filter(Boolean);
    return parts.length ? `<div class="wf-project-info">${parts.join('')}</div>` : '';
  },

  // ------------------------------------------------------------------ 1. create project
  openCreateProject(user, onDone) {
    const db = DB.load();
    const leads = db.users.filter(u => ['kts', 'manager'].includes(u.role));
    const defaultLead = ['kts', 'manager'].includes(user.role) ? user.id : (leads.find(u => u.role === 'kts') || leads[0] || {}).id;
    const rooms = [];
    const modal = Modal.create('Công trình mới', `
      <form id="wf-create" class="wf-form" autocomplete="off">
        <label class="wf-label" for="wf-c-name">Tên công trình <em>*</em></label>
        <input id="wf-c-name" class="form-input" placeholder="VD: Nhà anh Minh – Q7" required>
        <div class="wf-grid2">
          <div><label class="wf-label" for="wf-c-customer">Khách hàng</label><input id="wf-c-customer" class="form-input" placeholder="Anh/Chị…"></div>
          <div><label class="wf-label" for="wf-c-phone">Số điện thoại</label><input id="wf-c-phone" class="form-input" type="tel" inputmode="tel" placeholder="09…"></div>
        </div>
        <label class="wf-label" for="wf-c-address">Địa chỉ thi công</label>
        <input id="wf-c-address" class="form-input" placeholder="Số nhà, đường, quận">
        <div class="wf-grid2">
          <div><label class="wf-label" for="wf-c-lead">Người phụ trách</label>
            <select id="wf-c-lead" class="form-select">${leads.map(u => `<option value="${esc(u.id)}" ${u.id === defaultLead ? 'selected' : ''}>${esc(shortName(u.name))}</option>`).join('')}</select></div>
          <div><label class="wf-label" for="wf-c-start">Ngày bắt đầu</label><input id="wf-c-start" class="form-input" type="date" value="${vnDate()}"></div>
        </div>
        <label class="wf-label" for="wf-c-deadline">Hạn hoàn thành <em>*</em></label>
        <input id="wf-c-deadline" class="form-input" type="date" value="${vnDate(10)}" required>
        <label class="wf-label">Phòng / hạng mục <span class="wf-hint">chạm để chọn, có thể thêm sau</span></label>
        <div class="wf-chips" id="wf-c-presets">${ROOM_PRESETS.map(r => `<button type="button" class="wf-chip" data-room="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        <div class="wf-inline">
          <input id="wf-c-room" class="form-input" placeholder="Phòng khác… (Enter để thêm)">
          <button type="button" class="wf-btn" id="wf-c-room-add"><i class="fas fa-plus"></i></button>
        </div>
        <div class="wf-chips" id="wf-c-custom"></div>
        <button type="submit" class="btn-primary wf-submit">Tạo công trình</button>
      </form>`);
    const form = modal.element.querySelector('#wf-create');
    const presets = form.querySelector('#wf-c-presets');
    const custom = form.querySelector('#wf-c-custom');
    const roomInput = form.querySelector('#wf-c-room');
    const drawRooms = () => {
      presets.querySelectorAll('[data-room]').forEach(b => b.classList.toggle('is-on', rooms.includes(b.dataset.room)));
      const extra = rooms.filter(r => !ROOM_PRESETS.includes(r));
      custom.innerHTML = extra.map(r => `<button type="button" class="wf-chip is-on" data-remove="${esc(r)}">${esc(r)} <i class="fas fa-xmark"></i></button>`).join('');
      custom.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => { rooms.splice(rooms.indexOf(b.dataset.remove), 1); drawRooms(); }));
    };
    presets.addEventListener('click', e => {
      const b = e.target.closest('[data-room]');
      if (!b) return;
      const i = rooms.indexOf(b.dataset.room);
      if (i > -1) rooms.splice(i, 1); else rooms.push(b.dataset.room);
      drawRooms();
    });
    const addRoom = () => {
      const name = roomInput.value.trim();
      if (!name) return;
      if (!rooms.some(r => r.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) rooms.push(name);
      roomInput.value = '';
      roomInput.focus();
      drawRooms();
    };
    roomInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addRoom(); } });
    form.querySelector('#wf-c-room-add').addEventListener('click', addRoom);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submit = form.querySelector('.wf-submit');
      if (submit.disabled) return;
      const name = form.querySelector('#wf-c-name').value.trim();
      const deadline = form.querySelector('#wf-c-deadline').value;
      if (!name) { Toast.error('Vui lòng nhập tên công trình.'); return; }
      if (!deadline) { Toast.error('Vui lòng chọn hạn hoàn thành.'); return; }
      const project = {
        id: newId('prj'), name, step: 1, deadline, originalDeadline: deadline,
        isFrozen: false, freezeReason: null, freezeStartedAt: null, totalFreezeTime: 0,
        isRework: false, isSmallScope: false, subtasks: [], dailyLogs: [], assignees: [],
        scope: rooms.map(room => ({ room, item: 'Cả phòng' })),
        info: {
          customer: form.querySelector('#wf-c-customer').value.trim(),
          phone: form.querySelector('#wf-c-phone').value.trim(),
          address: form.querySelector('#wf-c-address').value.trim(),
          leadId: form.querySelector('#wf-c-lead').value,
          startDate: form.querySelector('#wf-c-start').value
        },
        history: [{ timestamp: new Date().toISOString(), action: `Khởi tạo công trình (${rooms.length} phòng/hạng mục).`, user: user.name }]
      };
      const local = DB.load();
      local.projects.push(project);
      DB.save(local);
      submit.disabled = true;
      submit.textContent = 'Đang lưu...';
      try {
        await DB.sbInsertProject(project);
      } catch (err) {
        const rollback = DB.load();
        rollback.projects = rollback.projects.filter(p => p.id !== project.id);
        DB.save(rollback);
        Toast.error(esc(DB.saveError(err, 'Chưa lưu được công trình lên máy chủ').message));
        submit.disabled = false;
        submit.textContent = 'Tạo công trình';
        return;
      }
      DB.logHistory(project.history[0], project.id);
      PushNotifications.emitEvent('project_created', { project_id: project.id, actor_id: user.id });
      if (onDone) onDone();
      const next = Modal.create('Đã tạo công trình', `
        <div class="wf-next">
          <i class="fas fa-circle-check"></i>
          <p><b>${esc(name)}</b> đã được tạo${rooms.length ? ` với ${rooms.length} phòng` : ''}.</p>
          <button type="button" class="btn-primary" data-next="assign"><i class="fas fa-user-plus"></i> Giao việc cho thợ ngay</button>
          <button type="button" class="wf-btn wf-btn-ghost" data-next="later">Để sau</button>
        </div>`);
      next.element.querySelector('[data-next="later"]').addEventListener('click', () => next.close());
      next.element.querySelector('[data-next="assign"]').addEventListener('click', () => this.openQuickAssign(user, { projectId: project.id }, onDone));
    });
    setTimeout(() => form.querySelector('#wf-c-name').focus(), 100);
  },

  // ------------------------------------------------------------------ 2. quick assign
  openQuickAssign(user, opts = {}, onDone) {
    const db = DB.load();
    const projects = (db.projects || []).filter(p => !p.isCompleted)
      .sort((a, b) => (DB.isWorkshopProject(a) - DB.isWorkshopProject(b)) || a.name.localeCompare(b.name, 'vi'));
    if (!projects.length) { Toast.error('Chưa có công trình nào đang thi công.'); return; }
    const workers = db.users.filter(u => WORKER_ROLES.includes(u.role));
    const nameOf = id => shortName((DB.load().users.find(u => u.id === id) || {}).name);
    const state = {
      projectId: projects.some(p => p.id === opts.projectId) ? opts.projectId : '',
      room: opts.room || '', workerId: '', startMode: 'today', dueMode: 'same', added: [], pickedTaskId: ''
    };
    const openCount = id => (DB.load().projects || []).filter(p => !p.isCompleted)
      .reduce((n, p) => n + (p.subtasks || []).filter(t => t.assignedTo === id && t.status !== 'completed').length, 0);

    const modal = Modal.create('Giao việc nhanh', `
      <form id="wf-assign" class="wf-form" autocomplete="off">
        <label class="wf-label" for="wf-a-project">1. Công trình</label>
        <select id="wf-a-project" class="form-select">
          <option value="">-- Chọn công trình --</option>
          ${projects.map(p => `<option value="${esc(p.id)}" ${p.id === state.projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
        <label class="wf-label">2. Phòng / hạng mục <span class="wf-hint">việc ở xưởng làm cho cả công trình → chọn "Cả công trình"</span></label>
        <div class="wf-chips" id="wf-a-rooms"></div>
        <div class="wf-inline" id="wf-a-newroom" hidden>
          <input id="wf-a-room-input" class="form-input" placeholder="Tên phòng mới (Enter để chọn)">
          <button type="button" class="wf-btn" id="wf-a-room-ok"><i class="fas fa-check"></i></button>
        </div>
        <label class="wf-label" for="wf-a-text">3. Việc cần làm <span class="wf-hint">ghi tên món, công đoạn thợ sẽ chạm khi báo cáo</span></label>
        <div class="wf-open" id="wf-a-open" hidden></div>
        <input id="wf-a-text" class="form-input" placeholder="VD: Tủ bếp dưới, Tủ áo PN1, Kệ tivi">
        <div class="wf-chips" id="wf-a-jobs" hidden>${WHOLE_JOBS.map(j => `<button type="button" class="wf-chip wf-chip-sm" data-job="${esc(j)}">${esc(j)}</button>`).join('')}</div>
        <div class="wf-warn" id="wf-a-warn" hidden><p></p><button type="button" class="wf-btn" data-force>Vẫn giao việc này</button></div>
        <label class="wf-label">4. Giao cho</label>
        <div class="wf-chips wf-people" id="wf-a-workers">
          ${workers.map(w => `<button type="button" class="wf-chip" data-worker="${esc(w.id)}">${esc(shortName(w.name))}<small data-count="${esc(w.id)}"></small></button>`).join('')}
        </div>
        <div class="wf-warn wf-exists" id="wf-a-exists" hidden>
          <p></p>
          <div class="wf-exists-actions">
            <button type="button" class="wf-btn" data-choice="joint"><i class="fas fa-user-group"></i> Làm cùng</button>
            <button type="button" class="wf-btn" data-choice="move"><i class="fas fa-right-left"></i> <span>Chuyển hẳn</span></button>
            <button type="button" class="wf-btn wf-btn-ghost" data-choice="new">Vẫn tạo việc mới</button>
          </div>
        </div>
        <label class="wf-label">5. Ngày bắt đầu <span class="wf-hint">việc vào lịch của thợ từ ngày này (tab Điều phối thợ)</span></label>
        <div class="wf-chips" id="wf-a-start">
          <button type="button" class="wf-chip is-on" data-start="today">Hôm nay</button>
          <button type="button" class="wf-chip" data-start="tomorrow">Ngày mai</button>
          <button type="button" class="wf-chip" data-start="pick">Chọn ngày</button>
          <input type="date" id="wf-a-start-date" class="form-input wf-date" value="${vnDate(1)}" hidden>
        </div>
        <label class="wf-label">6. Hạn xong <span class="wf-hint">chưa xong thì việc tự chuyển sang lịch hôm sau</span></label>
        <div class="wf-chips" id="wf-a-due">
          <button type="button" class="wf-chip is-on" data-due="same">Trong ngày</button>
          <button type="button" class="wf-chip" data-due="next">Hôm sau</button>
          <button type="button" class="wf-chip" data-due="pick">Chọn ngày</button>
          <input type="date" id="wf-a-due-date" class="form-input wf-date" value="${vnDate(2)}" hidden>
        </div>
        <p class="wf-hint wf-dates" id="wf-a-dates"></p>
        <div class="wf-actions-row">
          <button type="button" class="wf-btn wf-btn-ghost" data-submit="more"><i class="fas fa-plus"></i> Giao & thêm việc</button>
          <button type="submit" class="btn-primary wf-submit" data-submit="close">Giao việc</button>
        </div>
        <div id="wf-a-added"></div>
      </form>`);
    const form = modal.element.querySelector('#wf-assign');
    const roomsBox = form.querySelector('#wf-a-rooms');
    const newRoomBox = form.querySelector('#wf-a-newroom');
    const roomInput = form.querySelector('#wf-a-room-input');
    const textInput = form.querySelector('#wf-a-text');
    const openBox = form.querySelector('#wf-a-open');
    const warnBox = form.querySelector('#wf-a-warn');
    const existsBox = form.querySelector('#wf-a-exists');
    const hideWarn = () => { warnBox.hidden = true; state.warnedFor = ''; };
    const hideExists = () => { existsBox.hidden = true; };

    const currentProject = () => DB.load().projects.find(p => p.id === state.projectId) || null;
    // Rooms: the project's own list plus rooms already used by its tasks (e.g. typed in Điều phối).
    const projectRooms = () => {
      const project = currentProject();
      if (!project) return [];
      const fromTasks = (project.subtasks || []).map(t => parseTitle(t.title).room).filter(Boolean);
      const list = [];
      [...(project.scope || []).map(s => String(s.room || '').trim()), ...fromTasks].forEach(r => {
        if (r && !list.some(x => x.toLocaleLowerCase('vi') === r.toLocaleLowerCase('vi'))) list.push(r);
      });
      return list;
    };
    const sameRoom = (a, b) => String(a || '').trim().toLocaleLowerCase('vi') === String(b || '').trim().toLocaleLowerCase('vi');
    const openInRoom = () => (currentProject()?.subtasks || []).filter(t => t.status !== 'completed' && sameRoom(parseTitle(t.title).room, state.room));

    const drawOpen = () => {
      const list = state.room ? openInRoom() : [];
      openBox.hidden = !list.length;
      openBox.innerHTML = list.length ? `<p class="wf-hint">Việc đang dở ở ${esc(state.room)} — chạm để giao tiếp, không tạo việc mới:</p>
        <div class="wf-chips">${list.map(t => {
          const pending = t.items && t.items[0] && t.items[0].pendingNotes;
          return `<button type="button" class="wf-chip wf-chip-open ${t.id === state.pickedTaskId ? 'is-on' : ''}" data-open="${esc(t.id)}" title="${esc(pending ? `Còn: ${pending}` : '')}">${esc(parseTitle(t.title).name)} <small>· ${esc(nameOf(t.assignedTo))}${taskStage(t) ? ` · ${esc(taskStage(t))}` : ''}</small></button>`;
        }).join('')}</div>` : '';
    };
    const drawRooms = () => {
      if (!state.projectId) { roomsBox.innerHTML = '<span class="wf-hint">Chọn công trình trước</span>'; newRoomBox.hidden = true; drawOpen(); return; }
      const whole = DB.WHOLE_PROJECT_ROOM;
      const rooms = projectRooms().filter(r => r !== whole);
      if (state.room && state.room !== whole && !rooms.some(r => sameRoom(r, state.room))) rooms.push(state.room);
      roomsBox.innerHTML = `<button type="button" class="wf-chip wf-chip-whole ${state.room === whole ? 'is-on' : ''}" data-room="${esc(whole)}"><i class="fas fa-layer-group"></i> ${esc(whole)}</button>`
        + rooms.map(r => `<button type="button" class="wf-chip ${r === state.room ? 'is-on' : ''}" data-room="${esc(r)}">${esc(r)}</button>`).join('')
        + '<button type="button" class="wf-chip wf-chip-add" data-room-new><i class="fas fa-plus"></i> Phòng mới</button>';
      form.querySelector('#wf-a-jobs').hidden = state.room !== whole;
      hideWarn();
      hideExists();
      drawOpen();
    };
    const drawCounts = () => form.querySelectorAll('[data-count]').forEach(el => {
      const n = openCount(el.dataset.count);
      el.textContent = n ? ` · ${n} việc` : ' · rảnh';
    });
    const drawAdded = () => {
      const box = form.querySelector('#wf-a-added');
      box.innerHTML = state.added.length ? `<p class="wf-label">Đã giao trong lần này</p><ul class="wf-added">${state.added.map(a =>
        `<li><i class="fas fa-check"></i> <b>${esc(a.text)}</b> · ${esc(a.room)} → ${esc(a.worker)} <span class="wf-muted">(${esc(a.note)})</span></li>`).join('')}</ul>` : '';
    };

    form.querySelector('#wf-a-project').addEventListener('change', e => { state.projectId = e.target.value; state.room = ''; state.pickedTaskId = ''; drawRooms(); });
    roomsBox.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-room-new')) { newRoomBox.hidden = false; roomInput.focus(); return; }
      state.room = b.dataset.room;
      state.pickedTaskId = '';
      newRoomBox.hidden = true;
      drawRooms();
      textInput.focus();
    });
    const pickNewRoom = () => {
      const name = roomInput.value.trim();
      if (!name) return;
      state.room = projectRooms().find(r => sameRoom(r, name)) || name;
      state.pickedTaskId = '';
      roomInput.value = '';
      newRoomBox.hidden = true;
      drawRooms();
      textInput.focus();
    };
    roomInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pickNewRoom(); } });
    form.querySelector('#wf-a-room-ok').addEventListener('click', pickNewRoom);
    openBox.addEventListener('click', e => {
      const b = e.target.closest('[data-open]');
      if (!b) return;
      const task = openInRoom().find(t => t.id === b.dataset.open);
      if (!task) return;
      state.pickedTaskId = task.id;
      textInput.value = parseTitle(task.title).name;
      if (!state.workerId && task.assignedTo) {
        state.workerId = task.assignedTo;
        form.querySelectorAll('[data-worker]').forEach(x => x.classList.toggle('is-on', x.dataset.worker === state.workerId));
      }
      hideWarn();
      hideExists();
      drawOpen();
    });
    form.querySelector('#wf-a-jobs').addEventListener('click', e => {
      const b = e.target.closest('[data-job]');
      if (!b) return;
      textInput.value = b.dataset.job;
      state.pickedTaskId = '';
      hideWarn();
      hideExists();
      textInput.focus();
    });
    textInput.addEventListener('input', () => { hideWarn(); hideExists(); });
    warnBox.querySelector('[data-force]').addEventListener('click', () => submit(state.lastKeepOpen, { force: true }));
    existsBox.addEventListener('click', e => {
      const b = e.target.closest('[data-choice]');
      if (b) submit(state.lastKeepOpen, { choice: b.dataset.choice });
    });
    form.querySelector('#wf-a-workers').addEventListener('click', e => {
      const b = e.target.closest('[data-worker]');
      if (!b) return;
      state.workerId = state.workerId === b.dataset.worker ? '' : b.dataset.worker;
      form.querySelectorAll('[data-worker]').forEach(x => x.classList.toggle('is-on', x.dataset.worker === state.workerId));
      hideExists();
    });
    const startDateInput = form.querySelector('#wf-a-start-date');
    const dueDateInput = form.querySelector('#wf-a-due-date');
    const datesLine = form.querySelector('#wf-a-dates');
    const plusDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const pickStart = () => state.startMode === 'today' ? vnDate() : state.startMode === 'tomorrow' ? vnDate(1) : startDateInput.value;
    // Deadline relative to the start day: same day, next day, or a chosen date.
    const pickDue = () => { const start = pickStart(); return !start ? '' : state.dueMode === 'same' ? start : state.dueMode === 'next' ? plusDays(start, 1) : dueDateInput.value; };
    const drawDates = () => {
      const start = pickStart(), due = pickDue();
      datesLine.textContent = start && due ? `Bắt đầu ${dayLabel(start)} · hạn xong ${dayLabel(due)}` : '';
    };
    form.querySelector('#wf-a-start').addEventListener('click', e => {
      const b = e.target.closest('[data-start]');
      if (!b) return;
      state.startMode = b.dataset.start;
      form.querySelectorAll('[data-start]').forEach(x => x.classList.toggle('is-on', x === b));
      startDateInput.hidden = state.startMode !== 'pick';
      if (state.startMode === 'pick') startDateInput.focus();
      drawDates();
    });
    form.querySelector('#wf-a-due').addEventListener('click', e => {
      const b = e.target.closest('[data-due]');
      if (!b) return;
      state.dueMode = b.dataset.due;
      form.querySelectorAll('[data-due]').forEach(x => x.classList.toggle('is-on', x === b));
      dueDateInput.hidden = state.dueMode !== 'pick';
      if (state.dueMode === 'pick') dueDateInput.focus();
      drawDates();
    });
    startDateInput.addEventListener('change', drawDates);
    dueDateInput.addEventListener('change', drawDates);
    textInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(true); } });

    const submit = async (keepOpen, opts2 = {}) => {
      const text = textInput.value.trim();
      state.lastKeepOpen = keepOpen;
      const start = pickStart();
      const due = pickDue();
      if (!state.projectId) { Toast.error('Chọn công trình.'); return; }
      if (!state.room) { Toast.error('Chọn phòng / hạng mục (hoặc thêm phòng mới).'); return; }
      if (!text) { Toast.error('Nhập việc cần làm.'); textInput.focus(); return; }
      const project = currentProject();
      if (!project) { Toast.error('Không tìm thấy công trình.'); return; }
      // An open task with this name in this room is reused, never copied.
      const picked = state.pickedTaskId ? (project.subtasks || []).find(t => t.id === state.pickedTaskId && t.status !== 'completed') : null;
      const existing = picked && sameRoom(parseTitle(picked.title).name, text) ? picked : findOpenTask(project, state.room, text);
      if (!existing) {
        const nameCheck = DB.checkTaskName(text, state.room);
        if (nameCheck && nameCheck.level === 'block') { Toast.error(esc(nameCheck.message)); textInput.focus(); return; }
        if (nameCheck && nameCheck.level === 'warn' && !(opts2.force && state.warnedFor === text)) {
          warnBox.querySelector('p').textContent = nameCheck.message;
          warnBox.hidden = false;
          state.warnedFor = text;
          textInput.focus();
          return;
        }
      }
      if (!state.workerId) { Toast.error('Chọn thợ nhận việc.'); return; }
      if (!start) { Toast.error('Chọn ngày bắt đầu.'); return; }
      if (start < vnDate()) { Toast.error('Ngày bắt đầu không thể là ngày đã qua.'); return; }
      if (!due) { Toast.error('Chọn hạn xong.'); return; }
      if (due < start) { Toast.error('Hạn xong phải từ ngày bắt đầu trở đi.'); return; }

      let choice = opts2.choice || '';
      if (existing && choice !== 'new') {
        if (!existing.assignedTo || existing.assignedTo === state.workerId) choice = 'continue';
        else if (!choice) {
          const owner = nameOf(existing.assignedTo);
          const pending = existing.items && existing.items[0] && existing.items[0].pendingNotes;
          existsBox.querySelector('p').textContent = `"${parseTitle(existing.title).name}" đã có và đang do ${owner} phụ trách${pending ? ` (còn: ${pending})` : ''}. Giao cho ${nameOf(state.workerId)} thế nào?`;
          existsBox.querySelector('[data-choice="move"] span').textContent = `Chuyển hẳn cho ${nameOf(state.workerId)}`;
          existsBox.hidden = false;
          return;
        }
      }

      const buttons = form.querySelectorAll('[data-submit], [data-choice], [data-force]');
      buttons.forEach(b => { b.disabled = true; });
      const workerName = nameOf(state.workerId);
      const now = new Date().toISOString();
      let task = null, joint = false, note = '';
      try {
        if (existing && choice === 'continue') {
          task = existing;
          if (existing.dueDate !== due || existing.startDate !== start) {
            await DB.updateSubtask(state.projectId, existing.id, { startDate: start, dueDate: due }, { start_date: start, due_date: due },
              { timestamp: now, action: `Giao tiếp: "${existing.title}" cho ${workerName}, bắt đầu ${start}, hạn ${due}`, user: user.name });
          }
          note = 'giao tiếp';
        } else if (existing && choice === 'move') {
          await DB.updateSubtask(state.projectId, existing.id, { assignedTo: state.workerId, startDate: start, dueDate: due }, { assigned_to: state.workerId, start_date: start, due_date: due },
            { timestamp: now, action: `Chuyển nhiệm vụ "${existing.title}" từ ${nameOf(existing.assignedTo)} sang ${workerName}, bắt đầu ${start}, hạn ${due}`, user: user.name });
          PushNotifications.emitEvent('task_assigned', { task_id: existing.id, project_id: state.projectId, actor_id: user.id });
          task = existing;
          note = 'chuyển hẳn';
        } else if (existing && choice === 'joint') {
          task = existing;
          joint = true;
          note = `làm cùng ${nameOf(existing.assignedTo)}`;
        } else {
          if (!(project.scope || []).some(s => sameRoom(s.room, state.room))) {
            DB.addScopeItem(state.projectId, state.room, 'Cả phòng', user.id);
          }
          const title = `[${state.room} - Cả phòng]: ${text}`;
          task = { id: newId('sub'), title, assignedTo: state.workerId, status: 'pending', type: 'normal', items: [], startDate: start, dueDate: due };
          await DB.addSubtask(state.projectId, task, { timestamp: now, action: `Giao việc: "${title}" cho ${workerName}, bắt đầu ${start}, hạn ${due}`, user: user.name });
          PushNotifications.emitEvent('task_assigned', { task_id: task.id, project_id: state.projectId, actor_id: user.id });
          note = 'việc mới';
        }
      } catch (err) {
        Toast.error(esc(err.message));
        buttons.forEach(b => { b.disabled = false; });
        return;
      }

      // Giao việc = xếp lịch: the task always lands on the worker's plan for the chosen day.
      let scheduleNote = '';
      try {
        const added = await scheduleTask(start, state.workerId, state.projectId, task.id, joint, user);
        scheduleNote = `${added ? ` · đã vào lịch ${dayLabel(start)}` : ` · đã có trong lịch ${dayLabel(start)}`}, hạn ${dayLabel(due)}`;
      } catch (err) {
        Toast.error(esc(`Đã lưu việc nhưng chưa đưa được vào lịch ${dayLabel(start)}: ${err.message}`));
      }
      const taskName = parseTitle(task.title).name;
      Toast.success(esc(`${existing && choice !== 'new' ? 'Không tạo việc mới' : 'Đã giao'}: "${taskName}" → ${workerName} (${note})${scheduleNote}.`));
      state.added.push({ text: taskName, room: state.room, worker: workerName, note: note + scheduleNote });
      buttons.forEach(b => { b.disabled = false; });
      hideExists();
      if (onDone) onDone();
      if (!keepOpen) { modal.close(); return; }
      textInput.value = '';
      state.pickedTaskId = '';
      hideWarn();
      drawOpen();
      textInput.focus();
      drawCounts();
      drawAdded();
    };
    form.addEventListener('submit', e => { e.preventDefault(); submit(false); });
    form.querySelector('[data-submit="more"]').addEventListener('click', () => submit(true));

    drawRooms();
    drawCounts();
    drawDates();
    setTimeout(() => (state.projectId ? textInput : form.querySelector('#wf-a-project')).focus(), 100);
  },

  // ------------------------------------------------------------------ 3. worker daily report
  openDailyReport(user, opts = {}, onDone) {
    const date = opts.date || vnDate();
    const isLate = date !== vnDate();
    const db = DB.load();
    const rows = workerTasks(db, user);
    const already = reportsOn(db, user.id, date);
    const group = list => {
      const map = new Map();
      list.forEach(r => {
        if (!map.has(r.project.id)) map.set(r.project.id, { project: r.project, tasks: [] });
        map.get(r.project.id).tasks.push(r.task);
      });
      return map;
    };
    const byProject = group(rows);
    // Other workers' open tasks, for a day spent helping someone ("làm cùng") without a dispatch row.
    const ownIds = new Set(rows.map(r => r.task.id));
    const workerIds = new Set(db.users.filter(u => WORKER_ROLES.includes(u.role) && u.id !== user.id).map(u => u.id));
    const othersByProject = group((db.projects || []).filter(p => !p.isCompleted).flatMap(project => (project.subtasks || [])
      .filter(t => t.status !== 'completed' && !ownIds.has(t.id) && workerIds.has(t.assignedTo)).map(task => ({ project, task }))));
    const ownerOf = id => shortName((db.users.find(u => u.id === id) || {}).name);
    const jointIds = new Set([...othersByProject.values()].flatMap(g => g.tasks.map(t => t.id)));
    const taskCard = (project, task, joint) => {
      const t = parseTitle(task.title);
      const current = taskStage(task);
      const whole = t.room === DB.WHOLE_PROJECT_ROOM;
      return `<div class="wf-task ${joint ? 'is-joint' : ''}" data-task="${esc(task.id)}" data-project="${esc(project.id)}">
        <div class="wf-task-head"><b>${esc(t.name)}</b><span>${esc(t.room || 'Việc chung')}${joint ? ` · <span class="wf-owner">phụ trách: ${esc(ownerOf(task.assignedTo))}</span>` : ''} ${dueBadge(task.dueDate)}${current ? ` <span class="wf-stage">Đang ở: ${esc(current)}</span>` : ''}</span></div>
        <div class="wf-seg">${Object.entries(STATES).map(([k, s]) => `<button type="button" class="wf-seg-btn is-${k}" data-state="${k}"><i class="fas ${s.icon}"></i> ${s.label}</button>`).join('')}</div>
        ${whole ? '' : `<div class="wf-stages" hidden><span class="wf-hint">Đang ở bước:</span>${STAGES.map(st => `<button type="button" class="wf-chip wf-chip-sm ${st === current ? 'is-on' : ''}" data-stage="${esc(st)}">${esc(st)}</button>`).join('')}</div>`}
        <textarea class="form-textarea wf-note" rows="2" hidden></textarea>
      </div>`;
    };
    const choice = new Map(); // taskId -> 'done' | 'doing' | 'blocked'
    const stageOf = new Map(); // taskId -> công đoạn chạm hôm nay
    const photos = [];

    const modal = Modal.create(isLate ? `Báo cáo bù · ${esc(dayLabel(date))}` : 'Báo cáo cuối ngày', `
      <form id="wf-report" class="wf-form wf-report">
        ${already.length ? `<p class="wf-notice"><i class="fas fa-circle-info"></i> Bạn đã gửi ${already.length} báo cáo ${esc(dayLabel(date))}. Gửi thêm nếu còn việc chưa báo.</p>` : ''}
        ${rows.length ? `<p class="wf-hint">Chạm trạng thái cho việc bạn đã làm ${esc(dayLabel(date))}. Việc không chạm = không làm.</p>` : `<p class="wf-notice">Bạn không có việc riêng đang mở.${othersByProject.size ? ' Nếu hôm nay làm cùng người khác, chọn việc ở mục "Làm cùng" bên dưới.' : ''} Nếu hôm nay không làm, bấm "Tôi nghỉ".</p>`}
        ${[...byProject.values()].map(({ project, tasks }) => `
          <section class="wf-report-group">
            <h4>${esc(project.name)}</h4>
            ${tasks.map(task => taskCard(project, task, false)).join('')}
          </section>`).join('')}
        ${othersByProject.size ? `<details class="wf-others" ${rows.length ? '' : 'open'}>
          <summary><i class="fas fa-user-group"></i> Làm cùng người khác hôm nay? <span class="wf-hint">(${jointIds.size} việc của thợ khác)</span></summary>
          ${[...othersByProject.values()].map(({ project, tasks }) => `
            <section class="wf-report-group">
              <h4>${esc(project.name)}</h4>
              ${tasks.map(task => taskCard(project, task, true)).join('')}
            </section>`).join('')}
        </details>` : ''}
        <label class="wf-label">Ảnh thực tế <em>*</em> <span class="wf-hint">chụp chung cho cả ngày, ít nhất 1 ảnh</span></label>
        <label class="wf-photo-add" for="wf-r-photos"><i class="fas fa-camera"></i> Chụp / chọn ảnh</label>
        <input type="file" id="wf-r-photos" accept="image/*" multiple hidden>
        <div class="wf-photos" id="wf-r-preview"></div>
        <button type="submit" class="btn-primary wf-submit">Gửi báo cáo</button>
        <button type="button" class="wf-btn wf-btn-ghost wf-absent">${isLate ? 'Hôm đó tôi nghỉ' : 'Hôm nay tôi nghỉ'}</button>
      </form>`);
    const form = modal.element.querySelector('#wf-report');

    form.querySelectorAll('.wf-task').forEach(card => {
      const note = card.querySelector('.wf-note');
      const stagesBox = card.querySelector('.wf-stages');
      if (stagesBox) {
        const preset = stagesBox.querySelector('.is-on');
        if (preset) stageOf.set(card.dataset.task, preset.dataset.stage);
        stagesBox.addEventListener('click', e => {
          const b = e.target.closest('[data-stage]');
          if (!b) return;
          stageOf.set(card.dataset.task, b.dataset.stage);
          stagesBox.querySelectorAll('[data-stage]').forEach(x => x.classList.toggle('is-on', x === b));
        });
      }
      card.querySelector('.wf-seg').addEventListener('click', e => {
        const b = e.target.closest('[data-state]');
        if (!b) return;
        const id = card.dataset.task;
        const next = choice.get(id) === b.dataset.state ? '' : b.dataset.state;
        if (next) choice.set(id, next); else choice.delete(id);
        card.querySelectorAll('[data-state]').forEach(x => x.classList.toggle('is-on', x.dataset.state === next));
        card.classList.toggle('is-picked', !!next);
        note.hidden = !next;
        if (stagesBox) stagesBox.hidden = !(next === 'doing' || next === 'blocked');
        note.placeholder = next === 'blocked' ? 'Vướng gì? Cần ai hỗ trợ? (bắt buộc)' : next === 'doing' ? 'Đã làm được gì, còn lại gì? (không bắt buộc)' : 'Ghi chú (không bắt buộc)';
        if (next === 'blocked') note.focus();
      });
    });

    const preview = form.querySelector('#wf-r-preview');
    const drawPhotos = () => {
      preview.innerHTML = photos.map((src, i) => `<div class="wf-photo"><img src="${esc(src)}" alt="Ảnh ${i + 1}"><button type="button" data-remove="${i}" aria-label="Bỏ ảnh">&times;</button></div>`).join('');
      preview.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => { photos.splice(Number(b.dataset.remove), 1); drawPhotos(); }));
    };
    form.querySelector('#wf-r-photos').addEventListener('change', async e => {
      const files = [...e.target.files];
      e.target.value = '';
      for (const file of files) {
        try { photos.push(await compressImage(file)); } catch (err) { Toast.error(esc(err.message)); }
      }
      drawPhotos();
    });

    form.querySelector('.wf-absent').addEventListener('click', () => {
      if (!confirm(`Xác nhận ${isLate ? `ngày ${dayLabel(date)}` : 'hôm nay'} bạn nghỉ, không đi làm?`)) return;
      const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      DB.updateAttendance(user.id, date, 'absent', time, 'Thợ tự báo nghỉ');
      Toast.success('Đã ghi nhận nghỉ.');
      modal.close();
      if (onDone) onDone();
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = form.querySelector('.wf-submit');
      if (submitBtn.disabled) return;
      if (!choice.size) { Toast.error('Chạm trạng thái cho ít nhất 1 việc, hoặc bấm "Tôi nghỉ".'); return; }
      const notes = new Map();
      for (const [id] of choice) notes.set(id, form.querySelector(`.wf-task[data-task="${CSS.escape(id)}"] .wf-note`).value.trim());
      const missingBlock = [...choice].find(([id, s]) => s === 'blocked' && !notes.get(id));
      if (missingBlock) { Toast.error('Việc "Vướng" cần ghi rõ vướng gì.'); form.querySelector(`.wf-task[data-task="${CSS.escape(missingBlock[0])}"] .wf-note`).focus(); return; }
      if (!photos.length) { Toast.error('Vui lòng thêm ít nhất 1 ảnh thực tế.'); return; }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang gửi...';
      let uploaded;
      try {
        uploaded = await Promise.all(photos.map(p => DB.uploadPhotoToStorage(p)));
      } catch (err) {
        Toast.error(esc(err.message || 'Chưa tải được ảnh.'));
        submitBtn.disabled = false;
        submitBtn.textContent = 'Gửi báo cáo';
        return;
      }

      let sent = 0;
      try {
        const batches = [];
        [...byProject.values(), ...othersByProject.values()].forEach(({ project, tasks }) => {
          tasks.filter(t => choice.has(t.id)).forEach(task => {
            const companion = jointIds.has(task.id) ? task.assignedTo : '';
            let batch = batches.find(b => b.project.id === project.id && b.companion === companion);
            if (!batch) { batch = { project, companion, picked: [] }; batches.push(batch); }
            batch.picked.push(task);
          });
        });
        for (const { project, companion, picked } of batches) {
          const items = [];
          for (const task of picked) {
            const s = choice.get(task.id);
            const note = notes.get(task.id);
            const t = parseTitle(task.title);
            const done = s === 'done';
            const stage = done ? '' : (stageOf.get(task.id) || '');
            const pending = done ? '' : (s === 'blocked' ? `VƯỚNG: ${note}` : (note || (stage ? `Đang ở bước ${stage}` : 'Làm tiếp')));
            const taskItems = [{ progress: STATES[s].progress, pendingNotes: pending, expectedCompletionDate: '', ...(stage ? { stage } : {}) }];
            if (task.assignedTo === user.id || done) {
              await DB.updateSubtask(project.id, task.id,
                { status: done ? 'completed' : 'pending', completedAt: done ? new Date().toISOString() : null, items: taskItems },
                { status: done ? 'completed' : 'pending', completed_at: done ? new Date().toISOString() : null, items: taskItems });
            }
            items.push({ room: t.room || 'Việc chung', item: 'Cả phòng', todayWork: note || (stage ? `${t.name} – ${stage}` : `${t.name} – ${STATES[s].label}`), progress: STATES[s].progress,
              isCompleted: done, pendingNotes: pending, expectedCompletionDate: '', taskId: task.id, state: s, ...(stage ? { stage } : {}) });
          }
          const text = items.map(it => `${it.room}: ${it.todayWork}\n  + ${it.isCompleted ? 'Trạng thái: Đã hoàn thành xong ✅' : it.state === 'blocked' ? `⚠ ${it.pendingNotes}` : `Việc còn lại: ${it.pendingNotes}`}`).join('\n');
          const status = items.some(it => it.state === 'blocked') ? 'delayed' : 'on_track';
          const log = DB.submitDailyLog(project.id, status, text, uploaded.slice(), user.id, '', items, companion, user.id, date);
          if (log) PushNotifications.emitEvent('report_created', { log_id: log.id, project_id: project.id, actor_id: user.id });
          sent += 1;
        }
      } catch (err) {
        Toast.error(esc(err.message));
        submitBtn.disabled = false;
        submitBtn.textContent = 'Gửi báo cáo';
        if (!sent) return;
      }
      Toast.success(`Đã gửi báo cáo ${esc(dayLabel(date))} (${sent} phần).`);
      modal.close();
      if (onDone) onDone();
    });
  },

  // ------------------------------------------------------------------ worker screen additions
  // Call after the worker screen has rendered. Adds the daily-report card. A missed earlier
  // day is only offered as a quiet optional link — never a blocking ask.
  decorateWorkerView(user, rerender) {
    if (!WORKER_ROLES.includes(user.role)) return;
    const body = document.getElementById('app-body-content');
    if (!body) return;
    body.querySelector('.wf-daily-cta')?.remove();
    const db = DB.load();
    const today = vnDate();
    const todayLogs = reportsOn(db, user.id, today);
    const att = attendanceOn(db, user.id, today);
    const openTasks = workerTasks(db, user).length;
    const missed = missedReportDay(db, user);
    const card = document.createElement('div');
    let cls = 'is-todo', title = 'Báo cáo cuối ngày', sub = `${openTasks} việc đang mở · chưa báo cáo hôm nay`, btn = 'Báo cáo';
    if (att && att.status === 'absent') { cls = 'is-off'; title = 'Hôm nay bạn nghỉ'; sub = 'Đã ghi nhận nghỉ'; btn = 'Đổi'; }
    else if (todayLogs.length) { cls = 'is-done'; title = 'Đã báo cáo hôm nay'; sub = `Lúc ${timeOf(todayLogs[todayLogs.length - 1].log.createdAt)} · bấm để báo thêm`; btn = 'Báo thêm'; }
    card.className = `wf-daily-cta ${cls} fade-in`;
    card.innerHTML = `<div class="wf-daily-cta-main"><div class="wf-daily-cta-text"><b>${esc(title)}</b><span>${esc(sub)}</span></div><button type="button" class="wf-daily-cta-btn">${esc(btn)}</button></div>`
      + (missed ? `<button type="button" class="wf-daily-cta-extra" data-catchup>Quên báo cáo ${esc(dayLabel(missed))}? Báo bổ sung</button>` : '');
    const welcome = body.querySelector('.welcome-section');
    if (welcome) welcome.after(card); else body.prepend(card);
    card.querySelector('.wf-daily-cta-btn').addEventListener('click', () => this.openDailyReport(user, { date: today }, rerender));
    card.querySelector('[data-catchup]')?.addEventListener('click', () => this.openDailyReport(user, { date: missed }, rerender));
  },

  // ------------------------------------------------------------------ 5. manager watch card
  // "Hôm nay ai đã báo cáo?" — answers one question at a glance: who still owes a report.
  // Order: summary sentence → Long's dispatch → who has NOT reported → who has → days off.
  // The 12-day consistency list is folded away so it does not compete with today.
  mountReportWatch(container, user, rerender) {
    if (!container || !['manager', 'kts', 'sales'].includes(user.role)) return;
    container.querySelector('.wf-watch')?.remove();
    this._watchDay = this._watchDay || 0;
    const date = vnDate(this._watchDay);
    const isToday = this._watchDay === 0;
    const db = DB.load();
    const workers = db.users.filter(u => WORKER_ROLES.includes(u.role));
    const today = vnDate();
    const openOf = id => (db.projects || []).filter(p => !p.isCompleted)
      .reduce((n, p) => n + (p.subtasks || []).filter(t => t.assignedTo === id && t.status !== 'completed').length, 0);

    const missing = [], done = [], off = [];
    workers.forEach(w => {
      const logs = reportsOn(db, w.id, date);
      const att = attendanceOn(db, w.id, date);
      const open = openOf(w.id);
      const name = shortName(w.name);
      if (logs.length) {
        const first = logs[0].log;
        const sentOn = vnDateOf(first.createdAt);
        const late = !!sentOn && sentOn !== date;
        done.push({ name, note: late ? `gửi bù ${dayLabel(sentOn)}` : `lúc ${timeOf(first.createdAt)}`, late });
      } else if (att && att.status === 'absent') off.push(`${name} (nghỉ)`);
      else if (!open) off.push(`${name} (không có việc)`);
      else missing.push({ name, note: `đang có ${open} việc` });
    });
    const expected = missing.length + done.length;

    // Consistency over the last 12 working days (today excluded); days off are not counted.
    const pastDays = [];
    for (let d = -1; pastDays.length < 12 && d > -30; d -= 1) if (!isSunday(vnDate(d))) pastDays.push(vnDate(d));
    const consistency = workers.map(w => {
      const counted = pastDays.filter(day => (attendanceOn(db, w.id, day) || {}).status !== 'absent');
      const reported = counted.filter(day => reportsOn(db, w.id, day).length).length;
      const pct = counted.length ? Math.round((reported / counted.length) * 100) : 0;
      return { name: shortName(w.name), reported, total: counted.length, pct };
    }).sort((a, b) => a.pct - b.pct);

    const overdue = [];
    (db.projects || []).filter(p => !p.isCompleted).forEach(p => (p.subtasks || []).forEach(t => {
      if (t.status !== 'completed' && t.dueDate && t.dueDate < today) overdue.push({ p, t, late: dayDiff(today, t.dueDate) });
    }));
    overdue.sort((a, b) => b.late - a.late);

    const summary = !expected
      ? `Không ai cần báo cáo ${esc(dayLabel(date))}.`
      : missing.length
        ? `<b>${done.length}/${expected}</b> thợ đã gửi báo cáo ${esc(dayLabel(date))} · <span class="wf-red">còn thiếu ${missing.length}</span>`
        : `<b>Đủ ${expected}/${expected}</b> thợ đã gửi báo cáo ${esc(dayLabel(date))}`;

    const section = document.createElement('section');
    section.className = 'wf-watch fade-in';
    section.innerHTML = `
      <header class="wf-watch-head">
        <h3><i class="fas fa-people-arrows"></i> ${isToday ? 'Hôm nay' : 'Hôm qua'} thợ làm gì?</h3>
        <div class="wf-tabs"><button type="button" data-day="0" class="${isToday ? 'is-on' : ''}">Hôm nay</button><button type="button" data-day="-1" class="${!isToday ? 'is-on' : ''}">Hôm qua</button></div>
      </header>
      <p class="wf-watch-summary">${summary}</p>
      <ul class="wf-day-list" data-dispatch><li class="wf-hint">Đang tải lịch làm việc…</li></ul>
      <p class="wf-hint wf-day-foot">Lịch lấy từ tab Điều phối thợ · sửa lịch ở tab đó.</p>
      ${overdue.length ? `<div class="wf-overdue"><p><i class="fas fa-triangle-exclamation"></i> ${overdue.length} việc đã quá hạn</p><ul>${overdue.slice(0, 5).map(o => {
        const t = parseTitle(o.t.title);
        const w = db.users.find(u => u.id === o.t.assignedTo);
        return `<li><b>${esc(t.name)}</b> · ${esc(o.p.name)} · ${esc(shortName(w && w.name))} <span class="wf-due is-late">trễ ${o.late} ngày</span></li>`;
      }).join('')}</ul></div>` : ''}
      <details class="wf-consistency">
        <summary>Ai báo cáo đều? <span>(${pastDays.length} ngày làm việc gần nhất)</span></summary>
        <ul>${consistency.map(c => `<li><span class="wf-c-name">${esc(c.name)}</span><div class="wf-rate-bar"><i style="width:${c.pct}%" class="${c.pct < 50 ? 'is-low' : c.pct < 80 ? 'is-mid' : ''}"></i></div><span class="wf-c-num">${c.reported}/${c.total} ngày</span></li>`).join('')}</ul>
        <p class="wf-hint">Ngày nghỉ không bị tính là thiếu.</p>
      </details>
      ${OFFICE_ROLES.includes(user.role) ? `<div class="wf-watch-actions">
        <button type="button" class="wf-btn" data-act="assign"><i class="fas fa-user-plus"></i> Giao việc nhanh</button>
        <button type="button" class="wf-btn" data-act="project"><i class="fas fa-plus"></i> Công trình mới</button>
      </div>` : ''}`;
    container.prepend(section);

    section.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => {
      this._watchDay = Number(b.dataset.day);
      this.mountReportWatch(container, user, rerender);
    }));
    section.querySelector('[data-act="assign"]')?.addEventListener('click', () => this.openQuickAssign(user, {}, rerender));
    section.querySelector('[data-act="project"]')?.addEventListener('click', () => this.openCreateProject(user, rerender));

    // Each worker's day from the plan (tab Điều phối): đi làm hay nghỉ, ở công trình nào, làm gì, báo cáo chưa.
    const dayBox = section.querySelector('[data-dispatch]');
    const taskById = new Map();
    (db.projects || []).forEach(p => (p.subtasks || []).forEach(t => taskById.set(t.id, { task: t, project: p })));
    const statusFor = w => {
      const logs = reportsOn(db, w.id, date);
      if (!logs.length) return '';
      const first = logs[0].log;
      const sentOn = vnDateOf(first.createdAt);
      return sentOn && sentOn !== date ? `<span class="wf-pill is-late">Gửi bù ${esc(dayLabel(sentOn))}</span>` : `<span class="wf-pill is-ok"><i class="fas fa-check"></i> Báo cáo ${esc(timeOf(first.createdAt))}</span>`;
    };
    const fill = day => {
      dayBox.innerHTML = workers.map(w => {
        const plan = (day.workers || {})[w.id] || {};
        const rows = (plan.rows || []).filter(r => r && (r.taskId || r.task));
        const absent = plan.attendance === 'Nghỉ' || (!plan.attendance && (attendanceOn(db, w.id, date) || {}).status === 'absent');
        const away = plan.attendance === 'Tạm vắng';
        const reported = statusFor(w);
        const att = absent ? '<span class="wf-pill is-off"><i class="fas fa-bed"></i> Nghỉ</span>'
          : away ? '<span class="wf-pill is-late">Tạm vắng</span>' : '';
        const jobs = absent ? '' : rows.length ? `<ul class="wf-day-jobs">${rows.map(r => {
          const info = r.taskId ? taskById.get(r.taskId) : null;
          const name = info ? parseTitle(info.task.title).name : (r.task || 'Việc ghi tay');
          const where = info ? info.project.name : (r.project || 'Xưởng / việc chung');
          const done = info && info.task.status === 'completed';
          return `<li class="${done ? 'is-done' : ''}"><span class="wf-day-where">${esc(where)}</span> · <b>${esc(name)}</b>${r.joint ? ' <small class="wf-muted">(làm cùng)</small>' : ''}${info && !done ? this.stageBadge(info.task) : ''}${done ? ' <small class="wf-green">✓ xong</small>' : ''}</li>`;
        }).join('')}</ul>` : '<p class="wf-day-empty">Chưa có việc trong lịch</p>';
        const missing = !absent && rows.length && !reported ? `<span class="wf-pill is-miss">Chưa báo cáo</span>` : '';
        return `<li class="wf-day-row ${absent ? 'is-off' : ''}"><div class="wf-day-head"><b>${esc(shortName(w.name))}</b>${att}${reported || missing}</div>${jobs}</li>`;
      }).join('');
    };
    const loadDay = OFFICE_ROLES.includes(user.role) && isToday
      ? autoFillDay(date, user).catch(() => null).then(d => d || DispatchStore.load(date))
      : DispatchStore.load(date);
    loadDay.then(fill).catch(() => { dayBox.innerHTML = '<li class="wf-hint">Không tải được lịch làm việc.</li>'; });
  }
};
