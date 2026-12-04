import { DB } from './db.js?v=20261204-tasks1';
import { Toast, Modal, MockImages } from './components.js?v=20260915-egress-phase2';
import { PushNotifications } from './notifications.js?v=20261204-tasks1';
import { DispatchView, DispatchStore, loadTodayDispatch } from './dispatch.js?v=20261204-tasks1';
import { Workflow } from './workflow.js?v=20261204-tasks1';

window.showPhotoLightbox = (url) => {
  const lightbox = document.createElement('div');
  lightbox.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.92); z-index:99999; display:flex; align-items:center; justify-content:center; cursor:zoom-out; opacity:0; transition:opacity 0.22s ease-in-out;';
  lightbox.innerHTML = `
    <div style="position:relative; max-width:92%; max-height:92%; display:flex; align-items:center; justify-content:center;">
      <img src="${url}" style="max-width:100%; max-height:100%; object-fit:contain; border-radius:12px; box-shadow:0 20px 50px rgba(0,0,0,0.85); border:1px solid rgba(255,255,255,0.1);">
      <button style="position:absolute; top:-40px; right:0; background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.3); color:#fff; border-radius:50%; width:32px; height:32px; font-size:1.2rem; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 10px rgba(0,0,0,0.3);">&times;</button>
    </div>
  `;
  document.body.appendChild(lightbox);
  setTimeout(() => { lightbox.style.opacity = '1'; }, 20);

  const close = () => {
    lightbox.style.opacity = '0';
    lightbox.addEventListener('transitionend', () => lightbox.remove());
  };
  lightbox.addEventListener('click', close);
};

export const DEFAULT_SCOPE_TEMPLATE = {
  'Phòng ngủ': ['Tủ áo', 'Bàn trang điểm', 'Giường', 'Tủ đầu giường', 'Vách trang trí', 'Khác...'],
  'Phòng khách': ['Tủ giày', 'Vách trang trí', 'Kệ TV', 'Sofa', 'Bàn trà', 'Khác...'],
  'Phòng bếp': ['Bếp trên', 'Bếp dưới', 'Tủ đồ khô', 'Quầy bar', 'Bàn ăn', 'Khác...'],
  'Phòng thờ': ['Bàn thờ', 'Vách CNC', 'Khác...'],
  'Phòng tắm': ['Lavabo', 'Tủ gương', 'Khác...']
};

// Accounts whose "Báo cáo" tab shows the whole crew's work (with a day picker).
const CREW_SUMMARY_USER_IDS = ['usr_minhnhat'];
// Crew members shown on that board, in this order.
const CREW_SUMMARY_MEMBER_IDS = ['usr_cuong', 'usr_ut', 'usr_minhnhat'];

export const UI = {
  // Main container
  getAppContainer() {
    return document.getElementById('app');
  },

  isWholeRoomItem(item) {
    return String(item || '').trim().toLocaleLowerCase('vi-VN') === 'cả phòng';
  },

  formatScopeTitle(room, item) {
    return this.isWholeRoomItem(item) ? `[${room}]` : `[${room} - ${item}]`;
  },

  formatReportNote(note) {
    return String(note || '')
      .replace(/\[([^\]\r\n]+?)\s*-\s*Cả\s+phòng\]/gi, '[$1]')
      .replace(/,\s*Dự kiến xong:\s*\S+/gi, '');
  },

  // 1. RENDER LOGIN SCREEN
  renderLogin(onLoginSuccess) {
    const container = this.getAppContainer();
    container.innerHTML = `
      <div class="login-container">
        <div class="login-bg" style="background: linear-gradient(180deg, rgba(15, 15, 17, 0.4) 0%, #0F0F11 100%), url('bg.jpg') center center / cover no-repeat, url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80') center center / cover no-repeat;"></div>
        <div class="login-card" style="position:relative;">
          <!-- Theme Toggler on Login -->
          <button class="header-btn" id="login-theme-toggle" style="position:absolute; top:16px; right:16px; z-index:10; border:1px solid var(--border-color);" title="Chuyển chế độ Sáng/Tối">
            <i class="fas fa-moon"></i>
          </button>
          
          <div class="login-header">
            <div class="login-logo" style="background: none; box-shadow: none; width: auto; height: 80px; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
              <img src="logo.jpg" onerror="this.onerror=null; this.src='logo.png'; this.onerror=() => { this.onerror=null; this.src='logo.jpeg'; this.onerror=() => { this.onerror=null; this.src='logo.svg'; this.onerror=() => { this.style.display='none'; this.nextElementSibling.style.display='flex'; } } }" style="height: 100%; max-width: 180px; object-fit: contain; border-radius: 14px;">
              <div class="fallback-logo" style="width: 64px; height: 64px; background: linear-gradient(135deg, var(--primary), #8E714B); border-radius: 18px; display: none; align-items: center; justify-content: center; color: var(--bg-primary); font-size: 1.75rem; box-shadow: var(--shadow-primary); margin: 0 auto;">
                <i class="fas fa-couch"></i>
              </div>
            </div>
            <h2 class="login-title">Mộc Tiên Phát</h2>
            <p class="login-subtitle">Hệ thống báo cáo thi công & quản lý nội thất</p>
          </div>
          
          <form id="login-form">
            <div class="form-group">
              <label class="form-label">Tên đăng nhập</label>
              <div class="input-wrapper">
                <input type="text" id="username" class="form-input" placeholder="Nhập tên đăng nhập..." required autocomplete="username">
                <i class="fas fa-user input-icon"></i>
              </div>
            </div>
            
            <div class="form-group">
              <label class="form-label">Mật khẩu</label>
              <div class="input-wrapper">
                <input type="password" id="password" class="form-input" placeholder="Nhập mật khẩu..." required autocomplete="current-password">
                <i class="fas fa-lock input-icon"></i>
              </div>
            </div>
            
            <div class="login-options">
              <label class="remember-me">
                <input type="checkbox" checked> Ghi nhớ đăng nhập
              </label>
            </div>
            
            <button type="submit" class="btn-primary" id="login-submit-btn">
              <span>Đăng Nhập</span>
              <i class="fas fa-arrow-right"></i>
            </button>
          </form>
          
        </div>
      </div>
    `;

    // Handle Form Submit
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const u = document.getElementById('username').value;
      const p = document.getElementById('password').value;

      const user = DB.login(u, p);
      if (user) {
        Toast.success(`Chào mừng ${user.name} quay trở lại!`);
        onLoginSuccess(user);
      } else {
        Toast.error('Sai tên đăng nhập hoặc mật khẩu!');
      }
    });

    // Handle Login Theme Switcher
    const loginThemeBtn = document.getElementById('login-theme-toggle');
    if (loginThemeBtn) {
      const currentTheme = localStorage.getItem('furni_theme') || 'dark';
      loginThemeBtn.innerHTML = currentTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
      loginThemeBtn.addEventListener('click', () => {
        const activeTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', activeTheme);
        localStorage.setItem('furni_theme', activeTheme);
        loginThemeBtn.innerHTML = activeTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
      });
    }
  },

  // 2. RENDER MAIN SHELL (App layout header & body)
  renderShell(user, onLogout, onTabSwitch) {
    const container = this.getAppContainer();
    container.innerHTML = `
      <div class="app-shell" id="app-shell-container">
        <header class="app-header">
          <div class="header-brand">
            <div class="header-logo" style="background: none; display: flex; align-items: center; justify-content: center; width: auto; height: 36px; padding: 0; box-shadow: none;">
              <img src="logo.jpg" onerror="this.onerror=null; this.src='logo.png'; this.onerror=() => { this.onerror=null; this.src='logo.jpeg'; this.onerror=() => { this.onerror=null; this.src='logo.svg'; this.onerror=() => { this.style.display='none'; this.nextElementSibling.style.display='flex'; } } }" style="height: 100%; max-width: 100px; object-fit: contain; border-radius: 6px;">
              <div class="fallback-header-logo" style="width: 32px; height: 32px; background: linear-gradient(135deg, var(--primary), #8E714B); border-radius: 8px; display: none; align-items: center; justify-content: center; color: var(--bg-primary); font-size: 0.9rem; box-shadow: var(--shadow-primary);">
                <i class="fas fa-couch"></i>
              </div>
            </div>
            <div class="header-title" style="margin-left: 8px;">Mộc Tiên Phát</div>
          </div>
          <div class="header-actions">
            <span class="user-role-tag" style="font-size: 0.8rem; font-weight:600; color:var(--primary); padding: 4px 8px; border-radius:8px; background-color:rgba(197,168,128,0.1)">
              ${user.role === 'manager' ? 'Sếp' : 'Nhân sự'}
            </span>
            <button class="header-btn" id="push-notification-btn" title="Bật thông báo trên điện thoại" aria-label="Thông báo">
              <i class="far fa-bell"></i>
            </button>
            <button class="header-btn" id="sync-data-btn" title="Đồng bộ dữ liệu" style="transition: transform 0.3s ease;">
              <i class="fas fa-sync-alt"></i>
            </button>
            <button class="header-btn" id="theme-toggle-btn" title="Chuyển chế độ Sáng/Tối">
              <i class="fas fa-moon"></i>
            </button>
            <button class="header-btn" id="logout-btn" title="Đăng xuất">
              <i class="fas fa-sign-out-alt"></i>
            </button>
          </div>
        </header>
        <main class="app-body" id="app-body-content">
          <!-- Dynanmic screen loaded here -->
        </main>
      </div>
    `;

    const pushBtn = document.getElementById('push-notification-btn');
    if (pushBtn) {
      const refreshPushButton = async () => {
        let enabled = false;
        try { enabled = await PushNotifications.isEnabled(); } catch (_) { /* unsupported */ }
        pushBtn.innerHTML = enabled
          ? '<i class="fas fa-bell" style="color:var(--status-approved)"></i>'
          : '<i class="far fa-bell"></i>';
        pushBtn.title = enabled ? 'Thông báo đang bật — nhấn để tắt' : 'Bật thông báo trên điện thoại';
      };

      pushBtn.addEventListener('click', async () => {
        pushBtn.disabled = true;
        try {
          const enabled = await PushNotifications.isEnabled();
          if (enabled) {
            if (confirm('Tắt thông báo trên thiết bị này?')) {
              await PushNotifications.unsubscribe(user);
              Toast.info('Đã tắt thông báo trên thiết bị này.');
            }
          } else {
            await PushNotifications.subscribe(user);
            Toast.success('Đã bật thông báo trên thiết bị này.');
          }
        } catch (error) {
          Toast.error(error.message);
        } finally {
          pushBtn.disabled = false;
          refreshPushButton();
        }
      });

      PushNotifications.syncExistingSubscription(user).catch(() => {}).finally(refreshPushButton);
    }

    // Bind Theme toggle click in shell
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      const currentTheme = localStorage.getItem('furni_theme') || 'dark';
      themeBtn.innerHTML = currentTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
      themeBtn.addEventListener('click', () => {
        const activeTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', activeTheme);
        localStorage.setItem('furni_theme', activeTheme);
        themeBtn.innerHTML = activeTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        Toast.success(`Đã chuyển sang chế độ ${activeTheme === 'dark' ? 'Tối' : 'Sáng'}`);
      });
    }

    // Bind Sync button click
    const syncBtn = document.getElementById('sync-data-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', async () => {
        const icon = syncBtn.querySelector('i');
        icon.classList.add('fa-spin');
        syncBtn.disabled = true;

        // Force full refresh by resetting indicators
        DB.lastWriteTime = 0;
        DB.activeWriteRequests = 0;

        const success = await DB.syncWithServer((syncedDb) => {
          this.refreshActiveView(user);
        });

        icon.classList.remove('fa-spin');
        syncBtn.disabled = false;

        if (success) {
          Toast.success('Đã đồng bộ dữ liệu mới nhất từ máy chủ!');
        } else {
          Toast.error('Đồng bộ thất bại, vui lòng kiểm tra kết nối mạng.');
        }
      });
    }

    document.getElementById('logout-btn').addEventListener('click', () => {
      DB.logout();
      Toast.info('Đã đăng xuất.');
      onLogout();
    });
  },

  // 2.1 HELPER FOR DYNAMIC 3-LEVEL CHECKLIST ROW
  addChecklistItemRow(container, initialData = null, project = null, currentUser = null, lockedTaskId = '') {
    const rowId = 'chk_' + Math.random().toString(36).substr(2, 9);
    const row = document.createElement('div');
    row.id = rowId;
    row.className = 'checklist-item-row';
    row.style.cssText = 'position: relative;';
    if (initialData && initialData.taskId) {
      row.setAttribute('data-task-id', initialData.taskId);
    }

    const db = DB.load();
    const hasScope = project && project.scope && project.scope.length > 0;
    const rooms = hasScope ? [...new Set(project.scope.map(s => s.room))] : ['Phòng ngủ 1', 'Phòng khách', 'Phòng bếp', 'Phòng thờ', 'Phòng tắm', 'Khác...'];
    if (lockedTaskId && initialData?.room && !rooms.includes(initialData.room)) rooms.unshift(initialData.room);

    const visibleTasksForRow = project && Array.isArray(project.subtasks)
      ? (currentUser && currentUser.role === 'assistant_worker'
        ? DB.getVisibleSubtasksForUser(project, currentUser)
        : project.subtasks)
      : [];
    const assignedTasksForRow = visibleTasksForRow.filter(st => {
      const matchesUser = !currentUser || currentUser.role === 'assistant_worker' || !st.assignedTo || st.assignedTo === currentUser.id;
      return matchesUser && st.status !== 'completed';
    });
    const defaultTask = initialData && initialData.taskId
      ? assignedTasksForRow.find(st => st.id === initialData.taskId)
      : assignedTasksForRow[0];
    const defaultTaskRoom = defaultTask
      ? rooms.find(room => (defaultTask.title || '').toLowerCase().includes(room.toLowerCase()))
      : '';

    const roomVal = initialData ? initialData.room : (defaultTaskRoom || rooms[0] || '');
    const todayWork = initialData ? (initialData.todayWork || '') : '';
    const isCompleted = initialData ? (initialData.isCompleted === true || initialData.isCompleted === 'true' || initialData.progress === 100) : false;
    const pendingNotes = initialData ? initialData.pendingNotes : '';
    const selectedTaskId = initialData ? (initialData.taskId || '') : (defaultTask ? defaultTask.id : '');

    row.innerHTML = `
      <button type="button" class="btn-remove-chk-item" style="position: absolute; top: 10px; right: 10px; background: none; border: none; color: var(--status-rejected); font-size: 1.1rem; cursor: pointer; padding: 4px;" title="Xóa phần báo cáo này">
        <i class="fas fa-times-circle"></i>
      </button>

      <!-- 1. Chọn Phòng / Hạng mục -->
      <div>
        <label class="form-label" style="font-size: 0.78rem; margin-bottom: 4px; color:var(--text-primary); font-weight:700;">CHỌN PHÒNG / HẠNG MỤC THI CÔNG</label>
        <select class="form-select select-chk-room" required style="padding: 6px 28px 6px 10px; height: 38px; font-size: 0.85rem; width:100%;">
          ${rooms.map(r => `<option value="${r}" ${roomVal === r ? 'selected' : ''}>${r}</option>`).join('')}
          <option value="Khác...">+ Nhập tên khác...</option>
        </select>
        <input type="text" class="form-input txt-chk-custom-room" placeholder="Nhập tên phòng/hạng mục..." style="margin-top: 6px; height: 36px; font-size: 0.8rem; display: none; padding-left: 10px;">
        <input type="hidden" class="select-chk-item" value="Cả phòng">
        <input type="hidden" class="txt-chk-custom-item" value="Cả phòng">
        <input type="hidden" class="select-chk-progress" value="${isCompleted ? '100' : '50'}">
      </div>

      <!-- 2. Chọn Nhiệm Vụ Được Giao -->
      <div style="border-top: 1px dashed var(--border-color); padding-top: 10px;">
        <label class="form-label" style="font-size: 0.75rem; margin-bottom: 4px; color: var(--primary); font-weight:700; display:flex; align-items:center; gap:6px;">
          <i class="fas fa-tasks"></i> CHỌN NHIỆM VỤ ĐƯỢC GIAO (Nếu có)
        </label>
        <select class="form-select select-chk-task" style="padding: 6px 28px 6px 10px; min-height: 38px; height: auto; font-size: 0.8rem; width:100%;">
          <option value="">-- Báo cáo việc tự phát sinh (Không chọn nhiệm vụ) --</option>
        </select>
      </div>

      <!-- 3. Chi tiết công việc đã làm -->
      <div style="border-top: 1px dashed var(--border-color); padding-top: 10px;">
        <label class="form-label" style="font-size: 0.75rem; margin-bottom: 4px; color: var(--status-approved); font-weight:700;">
          CHI TIẾT CÔNG VIỆC ĐÃ LÀM HÔM NAY
        </label>
        <textarea class="form-input txt-chk-today-work" placeholder="Nhập nội dung chi tiết công việc đã thi công..." required style="height: auto; min-height: 52px; font-size: 0.82rem; padding: 10px; resize: none; word-wrap: break-word; overflow-wrap: break-word; line-height: 1.4;" rows="2">${todayWork}</textarea>
      </div>

      <!-- 4. Trạng thái Hoàn thành & Việc còn thiếu -->
      <div style="display: flex; flex-direction: column; gap: 8px; border-top: 1px dashed var(--border-color); padding-top: 10px;">
        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 0.82rem; font-weight: 700; color:var(--text-primary);">
          <input type="checkbox" class="chk-item-completed" ${isCompleted ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--status-approved); flex-shrink:0;">
          <span>Đã hoàn thành xong hoàn toàn nhiệm vụ/phòng này ✅</span>
        </label>
        
        <div class="chk-pending-notes-wrapper" style="display: ${isCompleted ? 'none' : 'flex'}; flex-direction:column; gap:8px; margin-top: 4px;">
          <div>
            <label class="form-label" style="font-size: 0.72rem; margin-bottom: 4px; color: var(--status-pending); font-weight:700;">Nội dung còn thiếu / Cần làm tiếp</label>
            <textarea class="form-input txt-chk-pending-notes" placeholder="Nhập phần việc còn thiếu hoặc lý do chưa xong..." style="height: auto; min-height: 50px; font-size: 0.8rem; padding: 8px; resize: none; word-wrap: break-word; overflow-wrap: break-word; line-height: 1.4;" rows="2">${pendingNotes}</textarea>
          </div>
        </div>
      </div>
    `;

    container.appendChild(row);

    const selectRoom = row.querySelector('.select-chk-room');
    const customRoom = row.querySelector('.txt-chk-custom-room');
    const selectTask = row.querySelector('.select-chk-task');
    const txtTodayWork = row.querySelector('.txt-chk-today-work');
    const isCompletedCheckbox = row.querySelector('.chk-item-completed');
    const selectProgress = row.querySelector('.select-chk-progress');
    const pendingNotesWrapper = row.querySelector('.chk-pending-notes-wrapper');
    const pendingNotesInput = row.querySelector('.txt-chk-pending-notes');

    const updateTasksDropdown = () => {
      if (lockedTaskId) {
        const option = document.createElement('option');
        option.value = lockedTaskId;
        option.textContent = 'Nhiệm vụ đã chọn';
        selectTask.replaceChildren(option);
        selectTask.value = lockedTaskId;
        row.setAttribute('data-task-id', lockedTaskId);
        return;
      }
      if (!project || !project.subtasks) {
        selectTask.innerHTML = `<option value="">-- Báo cáo việc tự phát sinh (Không chọn nhiệm vụ) --</option>`;
        return;
      }

      const rVal = selectRoom.value === 'Khác...' ? customRoom.value.trim() : selectRoom.value;
      if (!rVal) {
        selectTask.innerHTML = `<option value="">-- Chọn phòng trước --</option>`;
        return;
      }

      const filteredTasks = visibleTasksForRow.filter(st => {
        const stTitle = (st.title || '').toLowerCase();
        const matchesRoom = stTitle.includes(rVal.toLowerCase());
        const matchesUser = !currentUser || currentUser.role === 'assistant_worker' || !st.assignedTo || st.assignedTo === currentUser.id;
        return matchesRoom && matchesUser && st.status !== 'completed';
      });

      if (filteredTasks.length === 0) {
        selectTask.innerHTML = `<option value="">-- Báo cáo việc tự phát sinh (Không chọn nhiệm vụ) --</option>`;
        row.removeAttribute('data-task-id');
      } else {
        const currentTaskId = selectTask.value || selectedTaskId;
        const activeTask = filteredTasks.find(st => st.id === currentTaskId) || filteredTasks[0];
        selectTask.innerHTML = `
          ${filteredTasks.map(st => {
          const taskDesc = st.title.replace(/^\s*\[.*?\]:\s*/, '').trim();
          const assignedWorker = db.users.find(u => u.id === st.assignedTo);
          const workerName = assignedWorker ? assignedWorker.name : 'Chưa giao';
          const shortWorker = workerName.replace(/\s*\([^)]*\)/g, '').split(' ').pop();

          let prevWorkText = '';
          if (project && project.dailyLogs) {
            const prevLog = project.dailyLogs.find(l =>
              l.approved !== false &&
              l.items && l.items.some(pIt => pIt.taskId === st.id)
            );
            if (prevLog) {
              const pIt = prevLog.items.find(pItem => pItem.taskId === st.id);
              if (pIt) {
                const txt = pIt.todayWork || pIt.pendingNotes || '';
                if (txt) prevWorkText = ` (Lần trước: ${txt})`;
              }
            }
          }

          return `<option value="${st.id}" ${activeTask.id === st.id ? 'selected' : ''}>${taskDesc} (${shortWorker})${prevWorkText}</option>`;
        }).join('')}
          <option value="">-- Báo cáo việc tự phát sinh (Không chọn nhiệm vụ) --</option>
        `;
        selectTask.value = activeTask.id;
        row.setAttribute('data-task-id', activeTask.id);

        if (!initialData || !todayWork.trim()) {
          txtTodayWork.value = activeTask.title.replace(/^\s*\[.*?\]:\s*/, '').trim();
        }
      }
    };

    selectRoom.addEventListener('change', () => {
      if (selectRoom.value === 'Khác...') {
        customRoom.style.display = 'block';
        customRoom.required = true;
      } else {
        customRoom.style.display = 'none';
        customRoom.required = false;
      }
      updateTasksDropdown();
    });

    selectTask.addEventListener('change', () => {
      const taskId = selectTask.value;
      if (taskId && project && project.subtasks) {
        const task = project.subtasks.find(st => st.id === taskId);
        if (task) {
          row.setAttribute('data-task-id', task.id);
          const taskDesc = task.title.replace(/^\s*\[.*?\]:\s*/, '').trim();
          txtTodayWork.value = taskDesc;
        }
      } else {
        row.removeAttribute('data-task-id');
      }
    });

    isCompletedCheckbox.addEventListener('change', () => {
      const isDone = isCompletedCheckbox.checked;
      selectProgress.value = isDone ? '100' : '50';
      pendingNotesWrapper.style.display = isDone ? 'none' : 'flex';
    });

    updateTasksDropdown();

    if (lockedTaskId) {
      selectTask.parentElement.hidden = true;
      selectRoom.disabled = true;
      row.querySelector('.btn-remove-chk-item').hidden = true;
    }

    row.querySelector('.btn-remove-chk-item').addEventListener('click', () => {
      row.remove();
    });
  },
  escapeWorkerText(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  getWorkerTasks(project, user) {
    const tasks = DB.getVisibleSubtasksForUser(project, user);
    const own = user.role === 'assistant_worker' ? tasks : tasks.filter(t => t.assignedTo === user.id);
    // Tasks the coordinator dispatched to this worker today (may be owned by someone else).
    const dispatched = DB.getDispatchTaskIds(user.id);
    if (!dispatched.size) return own;
    const extra = (project.subtasks || []).filter(t => dispatched.has(t.id) && !own.includes(t));
    return extra.length ? own.concat(extra) : own;
  },

  // Load today's dispatch for a worker: one tiny read, at most every 3 minutes
  // while the app is open (plans change rarely), and again when the worker comes
  // back to the app. Never while the app is in the background.
  ensureWorkerDispatch(user, force = false) {
    if (!['lead_worker', 'assistant_worker'].includes(user.role)) return;
    this.workerDispatchUser = user;
    if (!this.workerDispatchVisibility) {
      this.workerDispatchVisibility = () => {
        const u = this.workerDispatchUser;
        if (!document.hidden && u && DB.getCurrentUser()?.id === u.id && Date.now() - (this.workerDispatchAt || 0) > 60000) this.ensureWorkerDispatch(u, true);
      };
      document.addEventListener('visibilitychange', this.workerDispatchVisibility);
    }
    if (document.hidden) return;
    const now = Date.now();
    if (!force && this.workerDispatchAt && now - this.workerDispatchAt < 180000 && this.workerDispatchDate === DB.vnToday()) return;
    this.workerDispatchAt = now;
    this.workerDispatchDate = DB.vnToday();
    const before = JSON.stringify(DB.getDispatchFor(user.id));
    loadTodayDispatch(CREW_SUMMARY_USER_IDS.includes(user.id) ? null : user.id).then(() => {
      this.workerDispatchLoaded = true;
      const after = JSON.stringify(DB.getDispatchFor(user.id));
      if (before !== after || !document.querySelector('#worker-today-box[data-ready]')) {
        if (this.refreshWorkerToday) this.refreshWorkerToday();
        if (this.refreshWorkerTaskBoard) this.refreshWorkerTaskBoard();
      }
    }).catch(err => console.warn('Không tải được điều phối hôm nay:', err));
  },

  // "Hôm nay" box at the top of the worker screen: what the coordinator planned today.
  renderWorkerToday(user, onOpen) {
    const box = document.getElementById('worker-today-box');
    if (!box) return;
    const escape = value => this.escapeWorkerText(value);
    const plan = DB.getDispatchFor(user.id);
    box.dataset.ready = this.workerDispatchLoaded ? '1' : '';
    if (!plan) { box.hidden = true; return; }
    box.hidden = false;
    const today = DB.vnToday().split('-').slice(1).reverse().join('/');
    if (plan.attendance === 'Nghỉ') {
      box.innerHTML = `<header><h2>Hôm nay ${today}</h2></header><p class="worker-today-empty">Hôm nay bạn được ghi <b>Nghỉ</b>.</p>`;
      return;
    }
    if (!plan.rows.length) {
      box.innerHTML = `<header><h2>Hôm nay ${today}</h2></header><p class="worker-today-empty">Hôm nay chưa có điều phối. Bạn báo cáo theo nhiệm vụ của mình bên dưới.</p>`;
      return;
    }
    const db = DB.load();
    const items = plan.rows.map(r => {
      if (r.kind !== 'task' || !r.taskId) {
        return `<li class="worker-today-item is-free"><div><strong>${escape(r.task || 'Việc chung')}</strong><span>${escape(r.project || 'Xưởng / việc chung')}</span></div></li>`;
      }
      const project = db.projects.find(p => p.id === r.projectId);
      const task = project?.subtasks?.find(t => t.id === r.taskId);
      if (!project || !task) {
        return `<li class="worker-today-item is-free"><div><strong>${escape(r.task)}</strong><span>${escape(r.project)} · nhiệm vụ đã bị xoá</span></div></li>`;
      }
      const summary = this.getWorkerTaskSummary(project, task, user);
      const done = task.status === 'completed';
      const owner = r.joint ? db.users.find(u => u.id === task.assignedTo) : null;
      const state = done ? '<span class="worker-today-state is-done">✅ Đã xong</span>'
        : summary.reportedToday ? '<span class="worker-today-state is-part">🟡 Đã báo cáo hôm nay</span>'
        : '<span class="worker-today-state">⏳ Chưa báo cáo</span>';
      return `<li class="worker-today-item">
        <div><strong>${escape(summary.title)}</strong><span>${escape(project.name)} · ${escape(summary.room)}${owner ? ` · làm cùng ${escape(owner.name.replace(/\s*\([^)]*\)/g, '').trim())}` : ''}</span>${state}</div>
        ${done ? '' : `<button type="button" class="worker-today-report" data-project="${escape(project.id)}" data-task="${escape(task.id)}">Báo cáo</button>`}
      </li>`;
    }).join('');
    box.innerHTML = `<header><h2>Hôm nay ${today}</h2><span>Nhật Long điều phối</span></header><ul>${items}</ul>`;
    box.querySelectorAll('.worker-today-report').forEach(btn => btn.addEventListener('click', () => onOpen({ projectId: btn.dataset.project, taskId: btn.dataset.task })));
  },

  getWorkerTaskSummary(project, task, user) {
    const prefix = String(task.title || '').match(/^\s*\[([^\]]+)\]:\s*(.*)$/s);
    const scope = prefix ? prefix[1].split(' - ') : [];
    const room = scope[0] || '';
    const item = scope.slice(1).join(' - ') || 'Cả phòng';
    const logs = (project.dailyLogs || []).filter(l => l.items?.some(it => it.taskId === task.id))
      .slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) ||
        String(b.createdAt || b.timestamp || '').localeCompare(String(a.createdAt || a.timestamp || '')));
    const latest = logs.find(l => l.approved !== false);
    const previous = latest?.items.find(it => it.taskId === task.id);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    // The report's own day wins, so a catch-up report sent today for yesterday is not "today".
    const ownToday = logs.find(l => l.reporterId === user.id && (
      l.date ? l.date === today
      : l.createdAt || l.timestamp
        ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(l.createdAt || l.timestamp)) === today
        : l.date === today));
    return {
      title: prefix ? prefix[2] : task.title,
      room: previous?.room || room || project.scope?.[0]?.room || 'Công việc chung',
      item: previous?.item || item,
      latest,
      pendingNotes: task.status === 'completed' ? '' : (previous?.pendingNotes || task.items?.[0]?.pendingNotes || ''),
      reportedToday: !!ownToday,
      todayLabel: ownToday ? (ownToday.approved === false ? 'Đã báo cáo hôm nay · Chờ duyệt' : 'Đã báo cáo hôm nay') : 'Hôm nay chưa báo cáo'
    };
  },

  // "Báo cáo" tab for crew accounts (Minh Nhật): the crew's work for one day, own
  // jobs highlighted, each job with that day's report lines. Today = report from
  // here; earlier days = read-only review (replaces the old "Tổng hợp" tab).
  // Today: every open task of the crew (so old backlog can be reported too), with
  // the jobs Nhật Long dispatched today tagged "Hôm nay". Earlier days: the jobs
  // dispatched that day plus anything reported that day.
  renderCrewTodayBoard(user, board) {
    const escape = value => this.escapeWorkerText(value);
    const short = name => String(name || '').replace(/\s*\([^)]*\)/g, '').trim() || 'Chưa rõ';
    const today = this.getJournalDate();
    const date = this.crewBoardDate && this.crewBoardDate < today ? this.crewBoardDate : today;
    const isToday = date === today;
    const header = extra => `
      <div class="worker-task-heading crew-day-head"><h2>${isToday ? 'Việc hôm nay của cả nhóm' : `Công việc ngày ${escape(date.split('-').reverse().join('/'))}`}</h2>
        <div class="crew-day-date"><input type="date" class="form-input" id="crew-day-date" value="${escape(date)}" max="${escape(today)}" aria-label="Chọn ngày xem">
          <button type="button" id="crew-day-today" ${isToday ? 'disabled' : ''}>Hôm nay</button></div>
        ${extra || ''}</div>`;
    const bindHeader = () => {
      const input = board.querySelector('#crew-day-date');
      input?.addEventListener('change', () => { this.crewBoardDate = input.value && input.value < today ? input.value : null; this.renderCrewTodayBoard(user, board); });
      board.querySelector('#crew-day-today')?.addEventListener('click', () => { this.crewBoardDate = null; this.renderCrewTodayBoard(user, board); });
    };

    // Plan of the day: today from the live plan, earlier days loaded once (one small read).
    let planFor;
    if (isToday) planFor = id => DB.getDispatchFor(id);
    else {
      const cached = this.crewBoardPlan && this.crewBoardPlan.date === date ? this.crewBoardPlan : null;
      if (!cached) {
        board.innerHTML = header('<p class="crew-day-sub">Đang tải…</p>');
        bindHeader();
        const done = workers => { this.crewBoardPlan = { date, workers: workers || {} }; if (board.isConnected) this.renderCrewTodayBoard(user, board); };
        DispatchStore.load(date).then(d => done(d.workers)).catch(() => done({}));
        return;
      }
      planFor = id => cached.workers[id] || null;
    }

    const db = DB.load();
    const usersById = new Map(db.users.map(u => [u.id, u]));
    const members = CREW_SUMMARY_MEMBER_IDS.filter(id => usersById.has(id));
    const allProjects = db.projects || [];
    const taskInfo = new Map();
    allProjects.forEach(p => (p.subtasks || []).forEach(t => taskInfo.set(t.id, { project: p, task: t })));
    const dayOf = iso => iso && !Number.isNaN(Date.parse(iso)) ? this.getJournalDate(new Date(iso)) : '';
    const timeOf = log => { const s = log.createdAt || log.timestamp; return s ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format(new Date(s)) : ''; };
    const isDone = it => it && (it.isCompleted === true || it.isCompleted === 'true' || Number(it.progress) === 100);

    // That day's reports by the crew (incl. reports sent on their behalf).
    const dayLogs = allProjects.flatMap(p => (p.dailyLogs || []).filter(l => l.date === date && members.includes(l.reporterId)).map(log => ({ log, project: p })));

    const jobs = new Map();
    const free = [];
    const dispatched = new Set();
    const add = (taskId, memberId) => {
      const info = taskInfo.get(taskId);
      if (!info) return;
      if (!jobs.has(taskId)) jobs.set(taskId, { ...info, people: new Set() });
      jobs.get(taskId).people.add(memberId);
    };
    members.forEach(id => {
      const plan = planFor(id);
      if (plan && plan.attendance === 'Nghỉ') return;
      (plan?.rows || []).filter(r => r.taskId).forEach(r => { add(r.taskId, id); dispatched.add(r.taskId); });
      (plan?.rows || []).filter(r => !r.taskId && r.task).forEach(r => free.push({ who: id, text: r.task, project: r.project }));
    });
    // All open (or finished-today) tasks owned by the crew, in every running project.
    if (isToday) allProjects.filter(p => !p.isCompleted).forEach(p => (p.subtasks || []).forEach(t => {
      if (members.includes(t.assignedTo) && (t.status !== 'completed' || dayOf(t.completedAt) === date)) add(t.id, t.assignedTo);
    }));
    const otherLines = [];
    dayLogs.forEach(({ log, project }) => {
      const items = Array.isArray(log.items) && log.items.length ? log.items : [null];
      items.forEach(it => { if (it?.taskId && taskInfo.has(it.taskId)) add(it.taskId, log.reporterId); else otherLines.push({ log, project, it }); });
    });

    const lineHtml = (log, it, project) => {
      const who = short(log.reporterName || usersById.get(log.reporterId)?.name);
      const proxy = it?.submittedById && it.submittedById !== log.reporterId ? ` <span class="crew-day-tag">✍ ${escape(short(it.submittedByName || usersById.get(it.submittedById)?.name))} báo thay</span>` : '';
      const lead = log.approverId && log.approverId !== log.reporterId && log.approverId !== 'independent' ? usersById.get(log.approverId) : null;
      const withTag = lead ? ` <span class="crew-day-tag">🤝 làm cùng ${escape(short(lead.name))}</span>` : '';
      const text = it ? (it.todayWork || '') : this.formatReportNote(log.note);
      const state = it ? (isDone(it) ? ' <b class="crew-day-ok">✓ Xong</b>' : it.pendingNotes ? `<br><span class="crew-day-left">Còn: ${escape(it.pendingNotes)}</span>` : '') : '';
      const photos = (log.photos || []).length;
      return `<li><span class="crew-day-time">${escape(timeOf(log))}</span> <b>${escape(who)}</b>${proxy}${withTag}: ${escape(text || 'Chưa ghi nội dung')}${state}
        ${photos ? `<button type="button" class="crew-day-photo" data-log="${escape(log.id)}" data-project="${escape(project.id)}">📷 ${photos}</button>` : ''}</li>`;
    };

    const list = [...jobs.values()].map(j => ({ ...j, mine: j.people.has(user.id) || j.task.assignedTo === user.id, today: dispatched.has(j.task.id) }));
    const byProject = new Map();
    list.forEach(j => { if (!byProject.has(j.project.id)) byProject.set(j.project.id, { project: j.project, jobs: [] }); byProject.get(j.project.id).jobs.push(j); });
    const rank = g => (g.jobs.some(j => j.mine) ? 2 : 0) + (g.jobs.some(j => j.today) ? 1 : 0);
    const groups = [...byProject.values()].sort((a, b) => (rank(b) - rank(a)) || a.project.name.localeCompare(b.project.name, 'vi'));
    const mineCount = list.filter(j => j.mine).length;
    const todayCount = list.filter(j => j.today).length;
    const reporters = new Set(dayLogs.map(x => x.log.reporterId));
    const crewState = members.map(id => {
      const plan = planFor(id);
      const off = plan && plan.attendance === 'Nghỉ';
      return `<span class="crew-day-chip ${off ? 'is-off' : reporters.has(id) ? 'is-ok' : ''}">${off ? '😴' : reporters.has(id) ? '✅' : '⏳'} ${escape(short(usersById.get(id)?.name))}</span>`;
    }).join('');

    const card = j => {
      const t = j.task;
      const m = String(t.title || '').match(/^\s*\[([^\]]+)\]:\s*(.*)$/s);
      const name = m ? m[2] : t.title;
      const room = m ? m[1].split(' - ').filter(x => !this.isWholeRoomItem(x)).join(' · ') : '';
      const owner = usersById.get(t.assignedTo);
      const others = [...j.people].filter(id => id !== t.assignedTo).map(id => short(usersById.get(id)?.name));
      const lines = dayLogs.flatMap(({ log, project }) => (log.items || []).filter(it => it.taskId === t.id).map(it => ({ log, it, project })))
        .sort((a, b) => String(a.log.createdAt || '').localeCompare(String(b.log.createdAt || '')));
      const finished = lines.some(l => isDone(l.it)) || (t.status === 'completed' && dayOf(t.completedAt) === date);
      const state = finished ? '<span class="crew-day-state is-done">✅ Xong</span>'
        : lines.length ? '<span class="crew-day-state is-part">🟡 Đã báo cáo · còn việc</span>'
        : `<span class="crew-day-state">${isToday ? '⏳ Chưa báo cáo' : '— Không có báo cáo'}</span>`;
      const ownerIsMe = t.assignedTo === user.id;
      const firstPerson = t.assignedTo || [...j.people][0] || '';
      const buttons = !isToday || t.status === 'completed' ? '' : j.mine
        ? `<button type="button" class="crew-day-btn is-primary" data-act="self" data-project="${escape(j.project.id)}" data-task="${escape(t.id)}" data-with="${ownerIsMe ? '' : escape(t.assignedTo || '')}">Báo cáo</button>`
        : `<button type="button" class="crew-day-btn" data-act="with" data-project="${escape(j.project.id)}" data-task="${escape(t.id)}" data-with="${escape(firstPerson)}">Tôi làm cùng</button>
           <button type="button" class="crew-day-btn" data-act="for" data-project="${escape(j.project.id)}" data-task="${escape(t.id)}" data-for="${escape(firstPerson)}">Báo cáo thay ${escape(short(usersById.get(firstPerson)?.name))}</button>`;
      return `<article class="crew-day-card ${j.mine ? 'is-mine' : ''}">
        ${j.mine || j.today ? `<div class="crew-day-tags">${j.mine ? '<span class="crew-day-mine">📌 Việc của bạn</span>' : ''}${j.today ? '<span class="crew-day-today">📍 Hôm nay</span>' : ''}</div>` : ''}
        <h4>${escape(name)}</h4>
        <p class="crew-day-meta">${room ? `${escape(room)} · ` : ''}Phụ trách: <b>${escape(short(owner?.name))}</b>${others.length ? ` · Cùng làm: ${escape(others.join(', '))}` : ''}</p>
        ${state}
        ${lines.length ? `<ul class="crew-day-lines">${lines.map(l => lineHtml(l.log, l.it, l.project)).join('')}</ul>` : ''}
        ${buttons ? `<div class="crew-day-actions">${buttons}</div>` : ''}
      </article>`;
    };

    board.innerHTML = header(`<p class="crew-day-sub">${list.length} việc${todayCount ? ` · 📍 ${todayCount} điều phối hôm nay` : ''} · <span class="crew-day-legend">📌 ${mineCount} việc của bạn</span></p>
        <div class="crew-day-chips">${crewState}</div>`) + `
      <div class="worker-project-groups">
        ${groups.map(g => `<section class="worker-project-group"><header class="worker-project-heading"><span>Công trình</span><h3>${escape(g.project.name)}</h3></header>
          <div class="worker-task-cards">${g.jobs.sort((a, b) => (b.mine - a.mine) || (b.today - a.today)).map(card).join('')}</div></section>`).join('')
          || `<div class="worker-task-empty">${isToday ? 'Hôm nay chưa có việc nào được giao cho nhóm.' : 'Ngày này không có việc hay báo cáo nào.'}</div>`}
        ${free.length || otherLines.length ? `<section class="worker-project-group"><header class="worker-project-heading"><span>Việc chung</span><h3>Xưởng / việc khác</h3></header>
          <div class="worker-task-cards">
            ${free.map(f => `<article class="crew-day-card ${f.who === user.id ? 'is-mine' : ''}">${f.who === user.id ? '<span class="crew-day-mine">📌 Việc của bạn</span>' : ''}<h4>${escape(f.text)}</h4><p class="crew-day-meta">${escape(short(usersById.get(f.who)?.name))}</p></article>`).join('')}
            ${otherLines.length ? `<article class="crew-day-card"><h4>Báo cáo khác</h4><ul class="crew-day-lines">${otherLines.map(o => lineHtml(o.log, o.it, o.project)).join('')}</ul></article>` : ''}
          </div></section>` : ''}
      </div>`;
    bindHeader();

    const refresh = () => this.renderCrewTodayBoard(user, board);
    board.querySelectorAll('.crew-day-btn').forEach(btn => btn.addEventListener('click', () => {
      const { act, project, task } = btn.dataset;
      if (act === 'for') this.openCrewReportModal(user, project, task, btn.dataset.for, refresh);
      else this.openCrewReportModal(user, project, task, user.id, refresh, { withId: btn.dataset.with || '' });
    }));
    board.querySelectorAll('.crew-day-photo').forEach(btn => btn.addEventListener('click', () => {
      const project = DB.load().projects.find(p => p.id === btn.dataset.project);
      const log = project?.dailyLogs?.find(l => l.id === btn.dataset.log);
      if (log) this.openLogDetailModal(log, project);
    }));
  },

  renderWorkerTaskBoard(user, onOpen) {
    const board = document.getElementById('worker-task-board');
    if (!board) return;
    if (CREW_SUMMARY_USER_IDS.includes(user.id)) { this.renderCrewTodayBoard(user, board); return; }
    const escape = value => this.escapeWorkerText(value);
    let filter = board.dataset.filter || 'pending';
    const draw = () => {
      board.dataset.filter = filter;
      const todayIds = DB.getDispatchTaskIds(user.id);
      const groups = DB.getProjectsForUser(user).map(project => ({ project, tasks: this.getWorkerTasks(project, user) }));
      const pendingCount = groups.reduce((n, g) => n + g.tasks.filter(t => t.status !== 'completed').length, 0);
      const completedCount = groups.reduce((n, g) => n + g.tasks.filter(t => t.status === 'completed').length, 0);
      const shown = groups.map(g => ({ ...g, tasks: g.tasks.filter(t => (t.status === 'completed') === (filter === 'completed')) })).filter(g => g.tasks.length);
      board.innerHTML = `
        <div class="worker-task-heading">${filter === 'completed'
          ? `<h2>Nhiệm vụ đã xong</h2><p>${completedCount} nhiệm vụ đã xong · ${groups.filter(g => g.tasks.some(t => t.status === 'completed')).length} công trình</p>`
          : `<h2>Nhiệm vụ đang làm</h2><p>${pendingCount} nhiệm vụ đang làm · ${groups.filter(g => g.tasks.some(t => t.status !== 'completed')).length} công trình</p>`}</div>
        <div class="worker-task-filters" role="group" aria-label="Trạng thái nhiệm vụ">
          <button type="button" data-filter="pending" aria-pressed="${filter === 'pending'}">Đang làm (${pendingCount})</button>
          <button type="button" data-filter="completed" aria-pressed="${filter === 'completed'}">Đã xong (${completedCount})</button>
        </div>
        <div class="worker-project-groups">${shown.map(({ project, tasks }) => `
          <section class="worker-project-group"><header class="worker-project-heading"><span>Công trình</span><h3>${escape(project.name)}</h3></header><div class="worker-task-cards">
            ${tasks.map(task => {
              const summary = this.getWorkerTaskSummary(project, task, user);
              const done = task.status === 'completed';
              const isToday = todayIds.has(task.id);
              return `<article class="worker-task-card ${isToday ? 'is-today' : ''}">
                ${isToday ? `<span class="worker-task-today">📍 Hôm nay${task.assignedTo !== user.id ? ' · làm cùng' : ''}</span>` : ''}
                <div class="worker-task-title"><h4>${escape(summary.title || 'Nhiệm vụ')}</h4><span class="worker-task-status ${done ? 'is-done' : ''}">${done ? 'Đã xong' : task.type === 'rework' ? 'Cần sửa' : summary.latest || task.items?.length ? 'Chưa xong' : 'Chưa có báo cáo'}</span></div>
                <p class="worker-task-room">${escape(summary.room)}</p>
                ${summary.pendingNotes ? `<div class="worker-task-remaining"><strong>Công việc còn lại</strong><p>${escape(summary.pendingNotes)}</p></div>` : ''}
                ${done && !summary.reportedToday ? '' : `<p class="worker-task-report-state">${escape(summary.todayLabel)}</p>`}
                <button type="button" class="worker-task-report-btn" data-project="${escape(project.id)}" data-task="${escape(task.id)}">${done ? 'Xem báo cáo' : 'Báo cáo nhiệm vụ'}</button>
              </article>`;
            }).join('')}
          </div></section>`).join('') || `<div class="worker-task-empty">${user.role === 'assistant_worker' && !DB.getSelectedLeadWorkerForAssistant(user.id) ? 'Chọn thợ chính đồng hành hoặc làm độc lập để xem nhiệm vụ.' : filter === 'completed' ? 'Chưa có nhiệm vụ đã hoàn thành.' : 'Bạn chưa có nhiệm vụ đang làm.'}</div>`}</div>`;
      board.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => { filter = btn.dataset.filter; draw(); }));
      board.querySelectorAll('.worker-task-report-btn').forEach(btn => btn.addEventListener('click', () => {
        const project = DB.getProjectsForUser(user).find(p => p.id === btn.dataset.project);
        const task = project && this.getWorkerTasks(project, user).find(t => t.id === btn.dataset.task);
        if (!task) return;
        if (task.status === 'completed') {
          const latest = this.getWorkerTaskSummary(project, task, user).latest;
          if (latest) this.openLogDetailModal(latest, project);
          else Toast.info('Nhiệm vụ đã hoàn thành, chưa có báo cáo chi tiết.');
        } else onOpen({ projectId: project.id, taskId: task.id });
      }));
    };
    draw();
  },

  // 3. RENDER WORKER VIEWS (DAILY WORK LOGS & ASSIGNED PROJECTS)
  renderWorkerView(user, taskContext = null) {
    const body = document.getElementById('app-body-content');
    const projects = DB.getProjects();
    const db = DB.load();
    const leadWorkers = db.users.filter(u => u.role === 'lead_worker');

    // Filter first so every assistant-only UI block follows the selected work mode.
    const relevantProjects = DB.getProjectsForUser(user);
    const selectedAssistantMode = user.role === 'assistant_worker'
      ? DB.getSelectedLeadWorkerForAssistant(user.id)
      : '';
    const isTaskWorker = ['lead_worker', 'assistant_worker'].includes(user.role);
    body.classList.toggle('worker-view', isTaskWorker);
    const taskProject = taskContext && relevantProjects.find(p => p.id === taskContext.projectId);
    const selectedTask = taskProject && this.getWorkerTasks(taskProject, user).find(t => t.id === taskContext.taskId && t.status !== 'completed');
    if (taskContext && !selectedTask) taskContext = null;

    const todayRecord = DB.getUserAttendanceToday(user.id);
    let assignmentBannerHtml = '';
    const canShowTodayAssignment = user.role !== 'assistant_worker' || (
      selectedAssistantMode &&
      todayRecord &&
      relevantProjects.some(p => p.id === todayRecord.workingProjectId)
    );
    if (todayRecord && canShowTodayAssignment) {
      if (todayRecord.status === 'present') {
        assignmentBannerHtml = '';
      } else if (todayRecord.status === 'absent') {
        assignmentBannerHtml = `
          <div class="material-stats-card fade-in" style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.2); border-left: 5px solid var(--status-rejected); margin-bottom: 16px; padding: 14px 16px; border-radius: 16px;">
            <div style="font-size: 0.85rem; color: var(--text-secondary); display:flex; align-items:center; gap:8px;">
              <i class="fas fa-bed" style="color:var(--status-rejected);"></i>
              <span>Hôm nay bạn được duyệt nghỉ phép 😴 ${todayRecord.note ? `(Lý do: "${todayRecord.note}")` : ''}</span>
            </div>
          </div>
        `;
      }
    } else {
      assignmentBannerHtml = '';
    }

    body.innerHTML = `
      <div class="welcome-section fade-in">
        <div class="welcome-user">Chào ${this.escapeWorkerText(isTaskWorker ? user.name.replace(/\s*\([^)]*\)/g, '').trim() : user.name)}</div>
        <div class="welcome-date">${new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
      </div>

      ${user.role === 'assistant_worker' && !CREW_SUMMARY_USER_IDS.includes(user.id) ? `
        <div class="material-stats-card fade-in" style="margin-bottom: 16px; background-color: var(--bg-secondary); padding: 14px 16px; border-radius:16px; border:1px solid var(--border-color);">
          <label class="form-label" style="margin-bottom:8px; font-weight:600; display:flex; align-items:center; gap:6px;"><i class="fas fa-people-arrows" style="color:var(--primary);"></i> Hôm nay tôi làm việc:</label>
          <select id="worker-lead-selector" class="form-select">
            <option value="" ${!DB.getSelectedLeadWorkerForAssistant(user.id) ? 'selected' : ''}>-- Chọn thợ chính --</option>
            ${leadWorkers.map(w => `<option value="${w.id}" ${DB.getSelectedLeadWorkerForAssistant(user.id) === w.id ? 'selected' : ''}>Cùng ${w.name}</option>`).join('')}
            <option value="independent" ${DB.getSelectedLeadWorkerForAssistant(user.id) === 'independent' ? 'selected' : ''}>🔧 Làm độc lập (tự báo cáo)</option>
          </select>
        </div>
      ` : ''}

      ${assignmentBannerHtml}

      <div class="stats-grid fade-in" style="display:${isTaskWorker ? 'none' : 'grid'}; grid-template-columns: ${['kts', 'sales', 'marketing'].includes(user.role) ? '1fr 1fr 1fr' : '1fr 1fr'}; gap:12px;">
        <div class="stat-mini-card" id="stat-projects-btn" style="cursor:pointer; border-color:var(--primary); transition:all var(--transition-fast);">
          <span class="stat-mini-title" style="display:flex; justify-content:space-between; align-items:center;">
            <span>${user.role === 'assistant_worker' ? (selectedAssistantMode === 'independent' ? 'Công trình của tôi' : 'Công trình làm cùng') : 'Công trình phụ trách'}</span>
            <i class="fas fa-external-link-alt" style="font-size:0.7rem; color:var(--primary);"></i>
          </span>
          <span class="stat-mini-val">${relevantProjects.length}</span>
        </div>
        <div class="stat-mini-card" id="stat-pending-tasks-btn" style="cursor:pointer; border-color:var(--primary); transition:all var(--transition-fast);">
          <span class="stat-mini-title" style="display:flex; justify-content:space-between; align-items:center;">
            <span>Việc cần xử lý</span>
            <i class="fas fa-external-link-alt" style="font-size:0.7rem; color:var(--primary);"></i>
          </span>
          <span class="stat-mini-val">${relevantProjects.reduce((acc, p) => {
            const visibleTasks = user.role === 'assistant_worker' ? DB.getVisibleSubtasksForUser(p, user) : p.subtasks;
            return acc + visibleTasks.filter(st => st.status === 'pending' && (user.role === 'assistant_worker' || st.assignedTo === user.id)).length;
          }, 0)}</span>
        </div>
        ${['kts', 'sales', 'marketing'].includes(user.role) ? `
          <div class="stat-mini-card" id="stat-completed-projects-btn" style="cursor:pointer; border-color:var(--status-approved); transition:all var(--transition-fast);">
            <span class="stat-mini-title" style="display:flex; justify-content:space-between; align-items:center;">
              <span>Công trình đã xong</span>
              <i class="fas fa-external-link-alt" style="font-size:0.7rem; color:var(--status-approved);"></i>
            </span>
            <span class="stat-mini-val">${DB.getProjects().filter(p => p.isCompleted).length}</span>
          </div>
        ` : ''}
      </div>

      <!-- Pending reports section for lead worker -->
      ${user.role === 'lead_worker' ? `
        <div class="lead-approval-section fade-in" style="margin-top: 12px; display: none;" id="lead-approval-container">
          <div class="section-header" style="margin-bottom:12px;">
            <h3 class="section-title" style="color: var(--status-pending);"><i class="fas fa-tasks"></i> Báo cáo thợ phụ chờ duyệt</h3>
          </div>
          <div id="lead-approval-list" style="display:flex; flex-direction:column; gap:12px; margin-bottom: 24px;"></div>
        </div>
      ` : ''}

      <!-- Tabs for worker daily report / edit reports -->
      <div class="tabs-container fade-in" style="display:flex; border-bottom:2px solid var(--border-color); margin-top:20px; margin-bottom:16px;">
        <button class="tab-btn active" id="tab-create-report" style="flex:1; padding:12px; font-weight:700; font-size:0.88rem; background:none; border:none; color:var(--primary); border-bottom:2px solid var(--primary); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; outline:none;">
          ${isTaskWorker ? 'Nhiệm vụ của tôi' : '<i class="fas fa-edit"></i> Báo Cáo Cuối Ngày'}
        </button>
        <button class="tab-btn" id="tab-edit-reports" style="flex:1; padding:12px; font-weight:700; font-size:0.88rem; background:none; border:none; color:var(--text-muted); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; outline:none;">
          Lịch Sử & Sửa Báo Cáo
        </button>
      </div>

      ${isTaskWorker ? '<div id="worker-task-board"></div>' : ''}
      <!-- Tab Content: Create Report -->
      <div id="tab-content-create-report" class="fade-in">
        <div class="material-stats-card" style="margin-bottom: 28px; background-color: var(--bg-secondary); padding:16px; border-radius:16px; border:1px solid var(--border-color);">
          <form id="daily-log-form" style="display:flex; flex-direction:column; gap:16px;">
            <div>
              <label class="form-label" style="font-weight:700; color:var(--text-primary);">CHỌN CÔNG TRÌNH</label>
              <select id="log-project-id" class="form-select" required style="padding:8px 12px; height:42px; font-size:0.88rem; border-color:var(--primary);">
                ${relevantProjects.length > 1 ? '<option value="" disabled selected>-- Chọn công trình thi công --</option>' : ''}
                ${relevantProjects.map(p => `<option value="${p.id}" ${relevantProjects.length === 1 ? 'selected' : ''}>${p.name}</option>`).join('')}
                ${relevantProjects.length === 0 ? '<option value="" disabled selected>-- Chưa có công trình nào được giao --</option>' : ''}
              </select>
            </div>

            <!-- Empty state when worker has 0 projects -->
            ${relevantProjects.length === 0 ? `
              <div style="background:var(--bg-primary); border:1px dashed var(--primary); border-radius:14px; padding:24px 16px; text-align:center; margin-top:4px;">
                <i class="fas fa-hard-hat" style="font-size:2.2rem; color:var(--primary); margin-bottom:10px;"></i>
                <h4 style="font-weight:700; color:var(--text-primary); font-size:0.95rem;">Bạn hiện chưa có công trình nào được giao</h4>
                <p style="font-size:0.8rem; color:var(--text-muted); margin-top:6px; line-height:1.5;">Vui lòng liên hệ Quản lý / KTS hoặc Thợ chính để được gán nhân sự thi công!</p>
              </div>
            ` : ''}

            <!-- Report fields wrapper (Hidden by default until a project is selected) -->
            <div id="report-form-fields-wrapper" style="display:${relevantProjects.length === 1 ? 'flex' : 'none'}; flex-direction:column; gap:16px;">
              ${user.role === 'assistant_worker' ? `
                <div style="${DB.getSelectedLeadWorkerForAssistant(user.id) ? 'display:none;' : ''}">
                  <label class="form-label">Làm cùng thợ chính</label>
                  <select id="log-approver-id" class="form-select" ${DB.getSelectedLeadWorkerForAssistant(user.id) ? '' : 'required'}>
                    ${leadWorkers.map(w => `<option value="${w.id}" ${DB.getSelectedLeadWorkerForAssistant(user.id) === w.id ? 'selected' : ''}>${w.name}</option>`).join('')}
                    ${leadWorkers.length === 0 ? '<option value="" disabled>Không có thợ chính nào</option>' : ''}
                  </select>
                </div>
              ` : ''}



              ${['lead_worker', 'assistant_worker'].includes(user.role) ? `
                <!-- 2-level dynamic checklist for workers -->
                <div id="checklist-builder-container" style="display:flex; flex-direction:column; gap:12px;">
                  <label class="form-label" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0;">
                    <span>Hạng mục thi công chi tiết trong ngày</span>
                    <button type="button" id="btn-add-checklist-item" class="btn-primary" style="padding:6px 12px; font-size:0.75rem; border-radius:8px; height:auto; width:auto; display:flex; align-items:center; gap:4px;">
                      <i class="fas fa-plus"></i> Thêm hạng mục
                    </button>
                  </label>
                  <div id="checklist-items-list" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
              ` : `
                <div>
                  <label class="form-label">Chi tiết công việc / Ghi chú lý do nếu chậm</label>
                  <textarea id="log-note" class="form-textarea" placeholder="Nhập nội dung báo cáo..." required></textarea>
                </div>
              `}



              <div>
                <label class="form-label">Hình ảnh thực tế công việc (Bắt buộc tối thiểu 1 ảnh)</label>
                <div class="photo-uploader" id="log-photo-uploader">
                  <i class="fas fa-camera"></i>
                  <p style="font-size:0.85rem; margin-top:4px; font-weight:500;">Bấm chụp ảnh hoặc tải tệp lên</p>
                  <input type="file" id="log-photo-file-input" accept="image/*" multiple style="display:none;">
                </div>
                <div class="upload-preview-container" id="log-preview-container"></div>
              </div>

              <button type="submit" class="btn-primary" style="margin-top:8px;">
                <i class="fas fa-paper-plane"></i> Gửi Báo Cáo Cuối Ngày
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Tab Content: Edit/History Reports -->
      <div id="tab-content-edit-reports" class="fade-in" style="display:none;">
        <div id="worker-history-reports-list" style="display:flex; flex-direction:column; gap:14px; margin-bottom:28px;">
          <!-- Will be dynamically populated by renderWorkerHistoryReports -->
        </div>
      </div>
    `;

    body.scrollTop = 0;

    // Bind click on assigned projects card
    const btnAssignedProjects = document.getElementById('stat-projects-btn');
    if (btnAssignedProjects) {
      btnAssignedProjects.addEventListener('click', () => {
        this.openAssignedProjectsModal(user);
      });
    }

    // Bind lead selector for assistant workers
    const leadSelector = document.getElementById('worker-lead-selector');
    if (leadSelector) {
      leadSelector.addEventListener('change', (e) => {
        const val = e.target.value;
        DB.setSelectedLeadWorkerForAssistant(user.id, val);
        const selectedLead = leadWorkers.find(x => x.id === val);
        if (!val) {
          Toast.info('Đã bỏ lựa chọn người làm việc cùng.');
        } else if (val === 'independent') {
          Toast.success('Đã chuyển sang chế độ làm độc lập.');
        } else {
          const lwName = selectedLead ? selectedLead.name : 'Thợ chính';
          Toast.success('Đã kết nối với thợ chính: ' + lwName);
        }
        this.renderWorkerView(user);
      });
    }

    // Bind click on pending tasks statistics card
    const btnPendingTasks = document.getElementById('stat-pending-tasks-btn');
    if (btnPendingTasks) {
      btnPendingTasks.addEventListener('click', () => {
        this.openPendingTasksModal(user, () => {
          this.renderWorkerView(user);
        });
      });
    }

    // Bind click on completed projects statistics card
    const btnCompletedProjects = document.getElementById('stat-completed-projects-btn');
    if (btnCompletedProjects) {
      btnCompletedProjects.addEventListener('click', () => {
        this.openEmployeeCompletedProjectsModal(user);
      });
    }

    // Dynamic Photos selector
    const previewContainer = document.getElementById('log-preview-container');
    const uploader = document.getElementById('log-photo-uploader');
    const fileInput = document.getElementById('log-photo-file-input');
    let selectedPhotos = [];

    uploader.addEventListener('click', () => {
      fileInput.click();
    });

    this.bindPhotoUpload(fileInput, selectedPhotos, () => this.updatePhotoPreviews(selectedPhotos, previewContainer), 5);

    // Pre-populate expected completion date
    const expDateInput = document.getElementById('log-expected-completion');
    if (expDateInput) {
      const d = new Date();
      d.setDate(d.getDate() + 1); // Default is always +1 day (ngày mai) for all roles
      expDateInput.value = d.toISOString().split('T')[0];
    }

    // Seed one checklist item row by default if the user is a worker, filtered by the selected project scope
    const selectLogProject = document.getElementById('log-project-id');
    const checklistList = document.getElementById('checklist-items-list');
    const reportFieldsWrapper = document.getElementById('report-form-fields-wrapper');
    if (taskContext && selectedTask) selectLogProject.value = taskContext.projectId;

    const getSelectedProject = () => {
      if (!selectLogProject || !selectLogProject.value) return null;
      return DB.getProject(selectLogProject.value);
    };

    const updateReportFormVisibility = () => {
      const currentPrj = getSelectedProject();
      if (reportFieldsWrapper) {
        reportFieldsWrapper.style.display = currentPrj ? 'flex' : 'none';
      }
      if (checklistList) {
        checklistList.innerHTML = '';
        if (currentPrj) {
          const summary = selectedTask && taskContext ? this.getWorkerTaskSummary(currentPrj, selectedTask, user) : null;
          this.addChecklistItemRow(checklistList, summary ? {
            taskId: selectedTask.id, room: summary.room, item: summary.item,
            todayWork: '', pendingNotes: ''
          } : null, currentPrj, user, summary ? selectedTask.id : '');
        }
      }
    };

    // Initial check
    updateReportFormVisibility();

    const btnAddChecklistItem = document.getElementById('btn-add-checklist-item');
    if (taskContext && btnAddChecklistItem) btnAddChecklistItem.hidden = true;
    if (btnAddChecklistItem && checklistList) {
      btnAddChecklistItem.addEventListener('click', () => {
        const currentPrj = getSelectedProject();
        if (currentPrj) {
          this.addChecklistItemRow(checklistList, null, currentPrj, user);
        }
      });
    }

    // Reset checklist items & toggle fields wrapper if project selection changes
    if (selectLogProject) {
      selectLogProject.addEventListener('change', () => {
        updateReportFormVisibility();
      });
    }

    // Form Submit Daily Log
    document.getElementById('daily-log-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const prjId = document.getElementById('log-project-id').value;
      if (!selectedPhotos.length) {
        Toast.error('Yêu cầu bắt buộc đính kèm tối thiểu 1 ảnh thực tế.');
        return;
      }
      if (taskContext) {
        const accessible = DB.getProjectsForUser(user).find(p => p.id === prjId);
        if (!accessible || !this.getWorkerTasks(accessible, user).some(t => t.id === taskContext.taskId && t.status !== 'completed')) {
          Toast.error('Nhiệm vụ đã thay đổi. Vui lòng quay lại danh sách để kiểm tra.');
          return;
        }
      }
      const status = 'on_track';
      const expEl = document.getElementById('log-expected-completion');
      let expectedDate = expEl ? expEl.value : '';

      let note = '';
      let items = [];

      const isWorker = ['lead_worker', 'assistant_worker'].includes(user.role);
      if (isWorker) {
        const rows = document.querySelectorAll('.checklist-item-row');
        if (rows.length === 0) {
          Toast.error('Vui lòng thêm ít nhất 1 hạng mục báo cáo.');
          return;
        }

        const loadedDb = DB.load();
        const loadedProj = loadedDb.projects.find(p => p.id === prjId);
        if (!loadedProj) {
          Toast.error('Không tìm thấy thông tin công trình.');
          return;
        }

        let hasError = false;
        const taskWrites = [];
        rows.forEach(row => {
          const selectRoom = row.querySelector('.select-chk-room').value;
          const customRoom = row.querySelector('.txt-chk-custom-room').value;
          const room = selectRoom === 'Khác...' ? customRoom.trim() : selectRoom;

          const selectItem = row.querySelector('.select-chk-item').value;
          const customItem = row.querySelector('.txt-chk-custom-item').value;
          const item = taskContext && selectedTask
            ? this.getWorkerTaskSummary(loadedProj, selectedTask, user).item
            : selectItem === 'Khác...' ? customItem.trim() : selectItem;

          const todayWork = row.querySelector('.txt-chk-today-work').value.trim();
          const progress = parseInt(row.querySelector('.select-chk-progress').value) || 50;
          const isCompleted = progress === 100;
          const pendingNotes = isCompleted ? '' : row.querySelector('.txt-chk-pending-notes').value.trim();
          const expectedCompletionDate = '';

          const selectedTaskId = row.querySelector('.select-chk-task').value;

          if (!room || !item || !todayWork || (!isCompleted && !pendingNotes)) {
            hasError = true;
          }

          let finalTaskId = selectedTaskId;

          const isAssistant = user && user.role === 'assistant_worker';
          const selectedLeadId = DB.getSelectedLeadWorkerForAssistant ? DB.getSelectedLeadWorkerForAssistant(user.id) : '';
          const approverEl = document.getElementById('log-approver-id');
          const approverId = selectedLeadId || (approverEl ? approverEl.value : '');
          // Assistant reports no longer wait for lead approval; the chosen lead is only recorded as "làm cùng".
          const needsApproval = false;

          if (selectedTaskId) {
            // Update the task straight away from this report
            const existingTask = loadedProj.subtasks.find(st => st.id === selectedTaskId);
            if (existingTask && !needsApproval) {
              existingTask.status = isCompleted ? 'completed' : 'pending';
              existingTask.completedAt = isCompleted ? new Date().toISOString() : null;
              existingTask.items = [{
                progress: progress,
                pendingNotes: isCompleted ? '' : pendingNotes,
                expectedCompletionDate: isCompleted ? '' : expectedCompletionDate
              }];

              // Sync with Supabase
              taskWrites.push(() => DB.sbUpdateSubtask(selectedTaskId, {
                status: existingTask.status,
                completed_at: existingTask.completedAt,
                items: existingTask.items
              }));
            }
          } else {
            // Auto-create spontaneous task
            const subtaskId = 'sub_' + Math.random().toString(36).substr(2, 9);
            const newSt = {
              id: subtaskId,
              title: `[${room} - ${item}]: ${todayWork}`,
              assignedTo: user.id,
              status: isCompleted ? 'completed' : 'pending',
              completedAt: isCompleted ? new Date().toISOString() : null,
              type: 'small_scope',
              items: [{
                progress: progress,
                pendingNotes: isCompleted ? '' : pendingNotes,
                expectedCompletionDate: isCompleted ? '' : expectedCompletionDate
              }]
            };
            loadedProj.subtasks.push(newSt);
            finalTaskId = subtaskId;

            // Sync with Supabase
            taskWrites.push(() => DB.sbInsertSubtask(newSt, prjId));

            const hist = {
              timestamp: new Date().toISOString(),
              action: `Báo cáo tự phát sinh: "${newSt.title}" (Tiến độ: ${progress}%)`,
              user: user.name
            };
            loadedProj.history.push(hist);
            taskWrites.push(() => DB.sbInsertHistory(hist, prjId));
          }

          items.push({
            room,
            item,
            todayWork,
            progress,
            isCompleted,
            pendingNotes: isCompleted ? '' : pendingNotes,
            expectedCompletionDate: isCompleted ? '' : expectedCompletionDate,
            taskId: finalTaskId
          });
        });

        if (hasError) {
          Toast.error('Vui lòng nhập công việc đã làm và phần việc còn lại nếu chưa xong.');
          return;
        }

        if (!expectedDate && items && items.length > 0) {
          const validDates = items.map(it => it.expectedCompletionDate).filter(Boolean).sort();
          if (validDates.length > 0) expectedDate = validDates[validDates.length - 1];
        }

        // Save local DB
        DB.save(loadedDb);
        taskWrites.forEach(write => write().catch(error => console.error('Task report sync failed:', error)));

        // Generate text note summary for old compatibility
        note = items.map(it => {
          return `${this.formatScopeTitle(it.room, it.item)}: ${it.todayWork || 'Thi công'}\n` +
            (it.isCompleted ? '  + Trạng thái: Đã hoàn thành xong ✅' : `  + Việc còn lại: ${it.pendingNotes}`);
        }).join('\n\n');

      } else {
        note = document.getElementById('log-note').value;
      }
      try {
        if (!prjId) throw new Error('Vui lòng chọn công trình.');
        const approverEl = document.getElementById('log-approver-id');
        // If a lead was pre-selected (incl. 'independent'), use that; else use the approver form field
        const selectedLeadId = DB.getSelectedLeadWorkerForAssistant ? DB.getSelectedLeadWorkerForAssistant(user.id) : '';
        const approverId = selectedLeadId || (approverEl ? approverEl.value : '');
        const submittedLog = DB.submitDailyLog(prjId, status, note, selectedPhotos, user.id, expectedDate, items, approverId);
        if (submittedLog) {
          PushNotifications.emitEvent('report_created', {
            log_id: submittedLog.id,
            project_id: prjId,
            actor_id: user.id
          });
        }
        if (user.role === 'assistant_worker' && approverId && approverId !== 'independent') {
          const companion = DB.load().users.find(u => u.id === approverId);
          Toast.success(`Đã gửi báo cáo chung với ${companion ? companion.name.replace(/\s*\([^)]*\)/g, '').trim() : 'thợ chính'}.`);
        } else if (user.role === 'assistant_worker') {
          Toast.success('Đã gửi báo cáo (làm độc lập).');
        } else {
          Toast.success('Gửi báo cáo cuối ngày thành công!');
        }
        this.renderWorkerView(user); // refresh everything
      } catch (err) {
        Toast.error(err.message);
      }
    });

    // Helper function to render worker history reports
    const renderWorkerHistoryReports = () => {
      const historyListContainer = document.getElementById('worker-history-reports-list');
      if (!historyListContainer) return;

      const myLogs = [];
      const db = DB.load();
      db.projects.forEach(p => {
        if (p.dailyLogs) {
          p.dailyLogs.forEach(l => {
            if (l.reporterId === user.id) {
              myLogs.push({ project: p, log: l });
            }
          });
        }
      });

      myLogs.sort((a, b) => b.log.date.localeCompare(a.log.date));

      if (myLogs.length === 0) {
        historyListContainer.innerHTML = `
          <div style="text-align:center; padding: 32px; color:var(--text-muted); background-color:var(--bg-secondary); border-radius:20px; border:1px solid var(--border-color)">
            <i class="fas fa-history" style="font-size:2rem; margin-bottom:8px;"></i>
            <p style="font-size:0.85rem;">Bạn chưa gửi báo cáo nào.</p>
          </div>
        `;
        return;
      }

      historyListContainer.innerHTML = myLogs.map(item => {
        const p = item.project;
        const l = item.log;
        const isApproved = l.approved !== false;

        return `
          <div class="material-stats-card" style="border-left: 4px solid ${l.status === 'on_track' ? 'var(--status-approved)' : 'var(--status-rejected)'}; padding: 14px 16px; background-color:var(--bg-secondary); display:flex; flex-direction:column; gap:8px; border-radius:16px; border:1px solid var(--border-color);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <h5 style="font-weight: 700; font-size: 0.92rem; color: var(--text-primary); margin-bottom: 2px;">${p.name}</h5>
                <p style="font-size: 0.76rem; color: var(--text-secondary);">
                  Ngày báo cáo: <strong>${/^\d{4}-\d{2}-\d{2}$/.test(String(l.date)) ? String(l.date).split('-').reverse().join('/') : l.date}</strong> | Trạng thái: ${isApproved ? '<span style="color:var(--status-approved); white-space:nowrap;">Đã gửi ✅</span>' : '<span style="color:var(--status-pending); white-space:nowrap;">Chờ duyệt ⏳</span>'}
                </p>
              </div>

            </div>
            
            <div style="font-size: 0.8rem; color: var(--text-secondary); background: rgba(0,0,0,0.1); border: 1px solid var(--border-color); border-radius: 8px; padding: 8px 12px; white-space: pre-wrap; margin: 4px 0;">${this.formatReportNote(l.note)}</div>
            
            ${l.isEdited ? `
              <div style="font-size:0.72rem; color:var(--status-pending); font-style:italic; font-weight:600; display:flex; align-items:center; gap:4px; background:rgba(245,158,11,0.08); padding:4px 8px; border-radius:6px; border:1px solid rgba(245,158,11,0.2);">
                <i class="fas fa-edit" style="font-size:0.68rem;"></i> Đã chỉnh sửa ${l.editedAt ? `lúc ${new Date(l.editedAt).getHours().toString().padStart(2, '0')}:${new Date(l.editedAt).getMinutes().toString().padStart(2, '0')} - ${new Date(l.editedAt).getDate().toString().padStart(2, '0')}/${(new Date(l.editedAt).getMonth() + 1).toString().padStart(2, '0')}` : ''} ${l.editedBy ? `bởi ${l.editedBy}` : ''}
              </div>
            ` : ''}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 4px; flex-wrap:wrap; gap:8px;">
              <span style="font-size: 0.72rem; color: var(--text-muted);">
                <i class="fas fa-camera"></i> ${l.photos ? l.photos.length : 0} ảnh | <i class="fas fa-calendar-alt"></i> Dự kiến xong: ${l.expectedCompletionDate ? new Date(l.expectedCompletionDate).toLocaleDateString('vi-VN') : 'Chưa đặt'}
              </span>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-action btn-edit-my-log" data-projectid="${p.id}" data-logid="${l.id}" style="padding: 6px 12px; font-size: 0.75rem; background:linear-gradient(135deg, var(--primary), #9E815B); color:var(--bg-primary); border:none; border-radius: 8px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;">
                  <i class="fas fa-edit"></i> Sửa
                </button>
                ${['manager', 'kts', 'sales'].includes(user.role) ? `
                  <button type="button" class="btn-action btn-delete-my-log" data-projectid="${p.id}" data-logid="${l.id}" style="padding: 6px 12px; font-size: 0.75rem; background:linear-gradient(135deg, var(--status-rejected), #B91C1C); color:white; border:none; border-radius: 8px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;">
                    <i class="fas fa-trash-alt"></i> Xóa
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Bind events for Edit/Delete buttons
      historyListContainer.querySelectorAll('.btn-edit-my-log').forEach(btn => {
        btn.addEventListener('click', () => {
          const prjId = btn.getAttribute('data-projectid');
          const logId = btn.getAttribute('data-logid');
          const prj = DB.getProject(prjId);
          const logItem = prj ? prj.dailyLogs.find(x => x.id === logId) : null;
          if (prj && logItem) {
            this.openEditLogModal(prj, logItem, user, () => {
              renderWorkerHistoryReports();
            });
          }
        });
      });

      historyListContainer.querySelectorAll('.btn-delete-my-log').forEach(btn => {
        btn.addEventListener('click', () => {
          const prjId = btn.getAttribute('data-projectid');
          const logId = btn.getAttribute('data-logid');
          if (confirm('Bạn có chắc chắn muốn xóa báo cáo này?')) {
            const success = DB.deleteDailyLog(prjId, logId, user.id);
            if (success) {
              Toast.success('Đã xóa báo cáo.');
              renderWorkerHistoryReports();
            } else {
              Toast.error('Không thể xóa báo cáo.');
            }
          }
        });
      });
    };

    // Tab switching event binding
    const tabCreate = document.getElementById('tab-create-report');
    const tabEdit = document.getElementById('tab-edit-reports');
    const contentCreate = document.getElementById('tab-content-create-report');
    const contentEdit = document.getElementById('tab-content-edit-reports');

    if (tabCreate && tabEdit && contentCreate && contentEdit) {
      tabCreate.addEventListener('click', () => {
        tabCreate.classList.add('active');
        tabCreate.style.color = 'var(--primary)';
        tabCreate.style.borderBottom = '2px solid var(--primary)';

        tabEdit.classList.remove('active');
        tabEdit.style.color = 'var(--text-muted)';
        tabEdit.style.borderBottom = 'none';

        contentCreate.style.display = 'block';
        contentEdit.style.display = 'none';
      });

      tabEdit.addEventListener('click', () => {
        tabEdit.classList.add('active');
        tabEdit.style.color = 'var(--primary)';
        tabEdit.style.borderBottom = '2px solid var(--primary)';

        tabCreate.classList.remove('active');
        tabCreate.style.color = 'var(--text-muted)';
        tabCreate.style.borderBottom = 'none';

        contentCreate.style.display = 'none';
        contentEdit.style.display = 'block';

        renderWorkerHistoryReports();
      });
    }

    if (isTaskWorker) {
      const board = document.getElementById('worker-task-board');
      const navigation = tabCreate.parentElement;
      navigation.classList.add('worker-history-navigation');
      board.insertAdjacentElement('afterend', navigation);
      navigation.hidden = !!taskContext;
      tabCreate.hidden = true;
      tabCreate.textContent = '← Nhiệm vụ của tôi';
      tabEdit.innerHTML = '<i class="fas fa-history"></i> Lịch Sử & Sửa Báo Cáo';
      contentEdit.insertAdjacentHTML('afterbegin', '<div class="worker-task-heading"><h2>Lịch sử báo cáo</h2><p>Các báo cáo bạn đã gửi. Bấm Sửa để chỉnh lại.</p></div>');
      const openTask = context => this.renderWorkerView(user, context);
      board.insertAdjacentHTML('beforebegin', '<section id="worker-today-box" class="worker-today" hidden></section>');
      const todayBox = document.getElementById('worker-today-box');
      if (!CREW_SUMMARY_USER_IDS.includes(user.id)) this.renderWorkerToday(user, openTask);
      this.refreshWorkerToday = () => {
        if (CREW_SUMMARY_USER_IDS.includes(user.id)) return;
        if (document.getElementById('worker-today-box') === todayBox && !taskContext) this.renderWorkerToday(user, openTask);
      };
      todayBox.hidden = todayBox.hidden || !!taskContext;
      this.ensureWorkerDispatch(user);
      this.renderWorkerTaskBoard(user, openTask);
      this.refreshWorkerTaskBoard = () => {
        if (document.getElementById('worker-task-board') === board && !taskContext) this.renderWorkerTaskBoard(user, openTask);
      };
      board.hidden = !!taskContext;
      contentCreate.hidden = !taskContext;
      tabCreate.addEventListener('click', () => {
        board.hidden = !!taskContext;
        if (!taskContext) this.renderWorkerToday(user, openTask);
        tabCreate.hidden = true;
        tabEdit.hidden = false;
      });
      tabEdit.addEventListener('click', () => {
        board.hidden = true;
        todayBox.hidden = true;
        tabCreate.hidden = false;
        tabEdit.hidden = true;
      });
      const approvals = document.getElementById('lead-approval-container');
      if (approvals) {
        body.appendChild(approvals);
        approvals.hidden = !!taskContext;
      }
      if (taskContext && selectedTask) {
        const leadSelector = document.getElementById('worker-lead-selector');
        if (leadSelector) leadSelector.parentElement.hidden = true;
        const summary = this.getWorkerTaskSummary(taskProject, selectedTask, user);
        const escape = value => this.escapeWorkerText(value);
        selectLogProject.parentElement.hidden = true;
        selectLogProject.disabled = true;
        contentCreate.insertAdjacentHTML('afterbegin', `
          <div class="worker-report-context">
            <button type="button" id="worker-back-to-tasks" class="worker-back-btn">← Danh sách nhiệm vụ</button>
            <h2>${escape(summary.title)}</h2><p>${escape(taskProject.name)} · ${escape(summary.room)}</p>
            ${summary.pendingNotes ? `<div class="worker-task-remaining"><strong>Công việc còn lại từ lần trước</strong><p>${escape(summary.pendingNotes)}</p></div>` : ''}
          </div>`);
        document.getElementById('worker-back-to-tasks').addEventListener('click', () => {
          const hasDraft = selectedPhotos.length || checklistList.querySelector('.txt-chk-today-work')?.value.trim() ||
            checklistList.querySelector('.txt-chk-pending-notes')?.value.trim() || checklistList.querySelector('.chk-item-completed')?.checked ||
            previewContainer.parentElement.querySelector('.photo-upload-status:not([hidden])');
          if (hasDraft && !confirm('Báo cáo chưa gửi. Quay lại danh sách và bỏ nội dung đang nhập?')) return;
          this.renderWorkerView(user);
        });
      }
    }

    // Populate pending logs list for lead worker review
    if (user.role === 'lead_worker') {
      const approvalContainer = document.getElementById('lead-approval-container');
      const approvalList = document.getElementById('lead-approval-list');
      if (approvalContainer && approvalList) {
        const pendingItems = [];
        db.projects.filter(p => !p.isCompleted).forEach(p => {
          p.dailyLogs.forEach(l => {
            if (l.approved === false && (l.approverId === user.id || (relevantProjects.some(rp => rp.id === p.id) && !l.approverId))) {
              pendingItems.push({ project: p, log: l });
            }
          });
        });

        if (pendingItems.length > 0) {
          approvalContainer.style.display = 'block';
          approvalList.innerHTML = pendingItems.map(item => {
            const numPhotos = item.log.photos ? item.log.photos.length : 0;
            return `
              <div class="material-stats-card" style="border-left: 4px solid var(--status-pending); display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; background: rgba(255, 255, 255, 0.01);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                  <div>
                    <h5 style="font-weight: 700; font-size: 0.92rem; color: var(--text-primary); margin-bottom: 2px;">${item.project.name}</h5>
                    <p style="font-size: 0.76rem; color: var(--text-secondary);">
                      Người gửi: <strong>${item.log.reporterName}</strong> (Thợ phụ) | Ngày: ${item.log.date}
                    </p>
                  </div>
                  <span class="status-badge" style="font-size: 0.7rem; font-weight: 700; background: rgba(210, 144, 98, 0.12); color: var(--status-pending); padding: 3px 8px; border-radius: 6px;">
                    Chờ duyệt
                  </span>
                </div>
                <div style="font-size: 0.8rem; color: var(--text-secondary); background: rgba(0,0,0,0.1); border: 1px solid var(--border-color); border-radius: 8px; padding: 8px 12px; white-space: pre-wrap; margin: 4px 0;">${this.formatReportNote(item.log.note)}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 4px;">
                  <span style="font-size: 0.72rem; color: var(--text-muted);">
                    <i class="fas fa-camera"></i> ${numPhotos} ảnh | <i class="fas fa-calendar-alt"></i> Hạn: ${item.log.expectedCompletionDate ? new Date(item.log.expectedCompletionDate).toLocaleDateString('vi-VN') : 'Chưa đặt'}
                  </span>
                  <button type="button" class="btn-primary btn-lead-review" data-projectid="${item.project.id}" data-logid="${item.log.id}" style="padding: 6px 12px; font-size: 0.78rem; border-radius: 8px; height: auto; width: auto; display:flex; align-items:center; gap:4px;">
                    <i class="fas fa-edit"></i> Sửa & Duyệt
                  </button>
                </div>
              </div>
            `;
          }).join('');

          // Bind review click actions
          approvalList.querySelectorAll('.btn-lead-review').forEach(btn => {
            btn.addEventListener('click', () => {
              const pId = btn.getAttribute('data-projectid');
              const lId = btn.getAttribute('data-logid');
              this.openLeadReviewModal(pId, lId, user, () => {
                this.renderWorkerView(user);
              });
            });
          });
        } else {
          approvalContainer.style.display = 'none';
        }
      }
    }

    Workflow.decorateWorkerView(user, () => this.renderWorkerView(user));
  },

  openCrewReportModal(viewer, projectId, taskId, assigneeId, onDone, opts = {}) {
    const escape = value => this.escapeWorkerText(value);
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    const task = project?.subtasks?.find(t => t.id === taskId);
    const assignee = db.users.find(u => u.id === assigneeId);
    if (!project || !task || !assignee) { Toast.error('Không tìm thấy nhiệm vụ.'); return; }
    const onBehalf = assignee.id !== viewer.id;
    const withUser = !onBehalf && opts.withId ? db.users.find(u => u.id === opts.withId && u.id !== viewer.id) : null;
    const short = name => String(name || '').replace(/\s*\([^)]*\)/g, '').trim();
    const prefix = String(task.title || '').match(/^\s*\[([^\]]+)\]:\s*(.*)$/s);
    const [room = 'Công việc chung', ...rest] = prefix ? prefix[1].split(' - ') : [];
    const item = rest.join(' - ') || 'Cả phòng';
    const taskName = prefix ? prefix[2] : task.title;
    const photos = [];
    const modal = Modal.create(onBehalf ? `Báo cáo thay ${escape(short(assignee.name))}` : withUser ? `Báo cáo · làm cùng ${escape(short(withUser.name))}` : 'Báo cáo nhiệm vụ', `
      <form id="crew-report-form" class="crew-report-form">
        <div class="crew-report-form-task"><h4>${escape(taskName)}</h4><p>${escape(project.name)} · ${escape(this.isWholeRoomItem(item) ? room : `${room} · ${item}`)}</p></div>
        ${onBehalf ? `<p class="crew-proxy-note">✍ Báo cáo này được tính cho <b>${escape(short(assignee.name))}</b> và ghi rõ <b>${escape(short(viewer.name))} báo cáo thay</b>.</p>` : ''}
        ${withUser ? `<p class="crew-proxy-note">🤝 Báo cáo của bạn, ghi là <b>làm cùng ${escape(short(withUser.name))}</b>.</p>` : ''}
        <label class="form-label" for="crew-rf-work">Đã làm hôm nay</label>
        <textarea id="crew-rf-work" class="form-textarea" rows="3" placeholder="Nhập công việc đã làm..." required></textarea>
        <label class="crew-rf-done"><input type="checkbox" id="crew-rf-done"> Đã xong nhiệm vụ này</label>
        <div id="crew-rf-left-wrap"><label class="form-label" for="crew-rf-left">Còn lại / cần làm tiếp</label>
        <textarea id="crew-rf-left" class="form-textarea" rows="2" placeholder="Phần việc còn thiếu..."></textarea></div>
        <label class="form-label">Ảnh thực tế (tối thiểu 1 ảnh)</label>
        <label class="photo-uploader" for="crew-rf-photos"><i class="fas fa-camera"></i><p style="font-size:0.85rem; margin-top:4px; font-weight:500;">Bấm chụp ảnh hoặc tải tệp lên</p></label>
        <input type="file" id="crew-rf-photos" accept="image/*" multiple hidden>
        <div class="upload-preview-container" id="crew-rf-preview"></div>
        <button type="submit" class="btn-primary">Gửi báo cáo</button>
      </form>`);
    const form = modal.element.querySelector('#crew-report-form');
    const done = form.querySelector('#crew-rf-done');
    const leftWrap = form.querySelector('#crew-rf-left-wrap');
    done.addEventListener('change', () => { leftWrap.hidden = done.checked; });
    const preview = form.querySelector('#crew-rf-preview');
    const renderPhotos = () => {
      preview.innerHTML = photos.map((src, i) => `<div class="upload-preview-item"><img src="${escape(src)}" alt="Ảnh ${i + 1}"><button type="button" class="upload-preview-remove" data-remove="${i}" aria-label="Bỏ ảnh">&times;</button></div>`).join('');
      preview.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => { photos.splice(Number(b.dataset.remove), 1); renderPhotos(); }));
    };
    this.bindPhotoUpload(form.querySelector('#crew-rf-photos'), photos, renderPhotos);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const todayWork = form.querySelector('#crew-rf-work').value.trim();
      const isCompleted = done.checked;
      const pendingNotes = isCompleted ? '' : form.querySelector('#crew-rf-left').value.trim();
      if (!todayWork || (!isCompleted && !pendingNotes)) { Toast.error('Vui lòng nhập công việc đã làm và phần việc còn lại nếu chưa xong.'); return; }
      if (!photos.length) { Toast.error('Vui lòng đính kèm ít nhất 1 hình ảnh thực tế.'); return; }
      const progress = isCompleted ? 100 : 50;
      // Same task update the normal report form makes.
      const fresh = DB.load();
      const freshTask = fresh.projects.find(p => p.id === project.id)?.subtasks?.find(t => t.id === task.id);
      if (freshTask) {
        freshTask.status = isCompleted ? 'completed' : 'pending';
        freshTask.completedAt = isCompleted ? new Date().toISOString() : null;
        freshTask.items = [{ progress, pendingNotes, expectedCompletionDate: '' }];
        DB.save(fresh);
        DB.sbUpdateSubtask(task.id, { status: freshTask.status, completed_at: freshTask.completedAt, items: freshTask.items })
          .catch(error => console.error('Task report sync failed:', error));
      }
      const items = [{ room, item, todayWork, progress, isCompleted, pendingNotes, expectedCompletionDate: '', taskId: task.id }];
      const note = `${this.formatScopeTitle(room, item)}: ${todayWork}\n` + (isCompleted ? '  + Trạng thái: Đã hoàn thành xong ✅' : `  + Việc còn lại: ${pendingNotes}`);
      try {
        const log = DB.submitDailyLog(project.id, 'on_track', note, photos.slice(), assignee.id, '', items, withUser ? withUser.id : '', viewer.id);
        if (log) PushNotifications.emitEvent('report_created', { log_id: log.id, project_id: project.id, actor_id: viewer.id });
        Toast.success(onBehalf ? `Đã báo cáo thay ${short(assignee.name)}.` : 'Đã gửi báo cáo.');
        modal.close();
        onDone();
      } catch (err) {
        Toast.error(err.message);
      }
    });
  },

  // 3.1 OPEN LEAD WORKER REVIEW MODAL
  openLeadReviewModal(projectId, logId, leadUser, onComplete) {
    const project = DB.getProject(projectId);
    if (!project) return;
    const log = project.dailyLogs.find(l => l.id === logId);
    if (!log) return;

    const html = `
      <form id="lead-review-form" style="display:flex; flex-direction:column; gap:16px; max-height: 80vh; overflow-y: auto; padding: 4px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:8px;">
          <h4 style="font-family:var(--font-title); font-size:1rem; color:var(--text-primary);">${project.name}</h4>
          <p style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">
            Báo cáo gửi bởi: <strong>${log.reporterName}</strong> | Ngày: ${log.date}
          </p>
        </div>

        <!-- 3-level dynamic checklist -->
        <div id="review-checklist-container" style="display:flex; flex-direction:column; gap:12px;">
          <label class="form-label" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0;">
            <span>Chi tiết hạng mục lắp ráp</span>
            <button type="button" id="btn-review-add-item" class="btn-primary" style="padding:6px 12px; font-size:0.75rem; border-radius:8px; height:auto; width:auto; display:flex; align-items:center; gap:4px;">
              <i class="fas fa-plus"></i> Thêm hạng mục
            </button>
          </label>
          <div id="review-checklist-list" style="display:flex; flex-direction:column; gap:12px;"></div>
        </div>

        <div>
          <label class="form-label">Hình ảnh thực tế đính kèm (Bắt buộc tối thiểu 1 ảnh)</label>
          <div class="photo-uploader" id="review-photo-uploader">
            <i class="fas fa-camera"></i>
            <p style="font-size:0.85rem; margin-top:4px; font-weight:500;">Bấm để thêm ảnh mới</p>
            <input type="file" id="review-photo-file-input" accept="image/*" multiple style="display:none;">
          </div>
          <div class="upload-preview-container" id="review-preview-container"></div>
        </div>

        <div style="display:flex; gap:12px; margin-top:12px;">
          <button type="button" class="btn-secondary modal-close-btn" style="flex:1;">Hủy bỏ</button>
          <button type="submit" class="btn-primary" style="flex:2;">
            <i class="fas fa-check-circle"></i> Phê Duyệt & Gửi
          </button>
        </div>
      </form>
    `;

    const modal = Modal.create('Sửa & Duyệt Báo Cáo', html);

    // Seed checklist rows from log.items, passing project scope context
    const checklistList = document.getElementById('review-checklist-list');
    if (checklistList) {
      if (log.items && log.items.length > 0) {
        log.items.forEach(it => {
          this.addChecklistItemRow(checklistList, it, project, leadUser);
        });
      } else {
        this.addChecklistItemRow(checklistList, null, project, leadUser);
      }
    }

    const btnAddReviewItem = document.getElementById('btn-review-add-item');
    if (btnAddReviewItem && checklistList) {
      btnAddReviewItem.addEventListener('click', () => {
        this.addChecklistItemRow(checklistList, null, project, leadUser);
      });
    }

    // Photo preview bindings
    const previewContainer = document.getElementById('review-preview-container');
    const uploader = document.getElementById('review-photo-uploader');
    const fileInput = document.getElementById('review-photo-file-input');
    let selectedPhotos = [...(log.photos || [])];

    this.updatePhotoPreviews(selectedPhotos, previewContainer);

    uploader.addEventListener('click', () => {
      fileInput.click();
    });

    this.bindPhotoUpload(fileInput, selectedPhotos, () => this.updatePhotoPreviews(selectedPhotos, previewContainer), 5);

    // Handle photo removal in modal preview container
    previewContainer.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.upload-preview-remove');
      if (removeBtn) {
        const index = parseInt(removeBtn.getAttribute('data-index'));
        selectedPhotos.splice(index, 1);
        this.updatePhotoPreviews(selectedPhotos, previewContainer);
      }
    });

    // Form submit
    document.getElementById('lead-review-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const status = log.status || 'on_track';
      const expectedEl = document.getElementById('review-expected-completion');
      const expectedDate = expectedEl ? expectedEl.value : (log.expectedCompletionDate || '');

      const rows = document.querySelectorAll('#review-checklist-list .checklist-item-row');
      if (rows.length === 0) {
        Toast.error('Vui lòng thêm ít nhất 1 hạng mục báo cáo.');
        return;
      }

      let items = [];
      let hasError = false;
      rows.forEach((row, idx) => {
        const selectRoom = row.querySelector('.select-chk-room').value;
        const customRoom = row.querySelector('.txt-chk-custom-room').value;
        const room = selectRoom === 'Khác...' ? customRoom.trim() : selectRoom;

        const selectItem = row.querySelector('.select-chk-item').value;
        const customItem = row.querySelector('.txt-chk-custom-item').value;
        const item = selectItem === 'Khác...' ? customItem.trim() : selectItem;

        const selectTask = row.querySelector('.select-chk-task');
        const txtTodayWork = row.querySelector('.txt-chk-today-work');

        const origItem = (log.items && log.items[idx]) ? log.items[idx] : null;
        const taskId = (selectTask && selectTask.value) ? selectTask.value : (row.getAttribute('data-task-id') || (origItem ? origItem.taskId : ''));
        const todayWork = (txtTodayWork ? txtTodayWork.value.trim() : '') || (origItem ? origItem.todayWork : '');

        const isCompleted = row.querySelector('.chk-item-completed').checked;
        const pendingNotes = row.querySelector('.txt-chk-pending-notes').value.trim();

        if (!room || !item) {
          hasError = true;
        }

        items.push({
          room,
          item,
          todayWork,
          progress: isCompleted ? 100 : 50,
          isCompleted,
          pendingNotes: isCompleted ? '' : pendingNotes,
          taskId: taskId
        });
      });

      if (hasError) {
        Toast.error('Vui lòng điền đầy đủ thông tin phòng và nội thất.');
        return;
      }

      if (selectedPhotos.length === 0) {
        Toast.error('Vui lòng đính kèm ít nhất 1 hình ảnh thực tế.');
        return;
      }

      const note = items.map(it => {
        return `${this.formatScopeTitle(it.room, it.item)}: ${it.isCompleted ? 'Đã xong ✅' : `Chưa xong (Cần làm: ${it.pendingNotes}) ⚠️`}`;
      }).join('\n');

      try {
        DB.approveDailyLog(projectId, logId, status, note, expectedDate, items, selectedPhotos, leadUser.id);
        Toast.success('Phê duyệt báo cáo thành công!');
        modal.close();
        onComplete();
      } catch (err) {
        Toast.error(err.message);
      }
    });

    modal.element.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => modal.close());
    });
  },

  // Failed files stay in this form's queue, outside report data, until retry
  // or explicit cancellation. Submitting while uploads are pending is blocked.
  bindPhotoUpload(fileInput, photos, render, maxPhotos = Infinity) {
    const form = fileInput.closest('form');
    const queue = [];
    let busy = false;
    const status = document.createElement('div');
    status.className = 'photo-upload-status';
    status.style.cssText = 'font-size:0.8rem;margin:8px 0;';
    const message = document.createElement('span');
    const retry = document.createElement('button');
    retry.type = 'button'; retry.className = 'btn-secondary'; retry.textContent = 'Thử tải lại ảnh';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'btn-secondary'; cancel.textContent = 'Bỏ ảnh chưa tải';
    status.append(message, retry, cancel);
    fileInput.parentElement.insertAdjacentElement('afterend', status);
    const updateStatus = () => {
      status.hidden = !busy && !queue.length;
      message.textContent = busy ? 'Đang tải và kiểm tra ảnh… ' : `Còn ${queue.length} ảnh chưa tải. Ảnh đang được giữ trong form này. `;
      retry.hidden = cancel.hidden = busy || !queue.length;
      fileInput.disabled = busy;
    };
    const run = async () => {
      if (busy) return;
      busy = true; updateStatus();
      try {
        while (queue.length) {
          const encoded = await this.compressImage(queue[0]);
          const url = await DB.uploadPhotoToStorage(encoded);
          photos.push(url);
          queue.shift();
          render();
        }
      } catch (error) {
        console.warn('Photo upload pending:', error);
        Toast.error('Ảnh chưa tải thành công. Hãy thử lại trước khi gửi báo cáo.');
      } finally {
        busy = false; updateStatus();
      }
    };
    retry.addEventListener('click', () => run());
    cancel.addEventListener('click', () => { queue.length = 0; updateStatus(); });
    fileInput.addEventListener('change', () => {
      const files = Array.from(fileInput.files || []);
      if (photos.length + queue.length + files.length > maxPhotos) {
        Toast.info(`Tải lên tối đa ${maxPhotos} hình ảnh.`);
        fileInput.value = ''; return;
      }
      queue.push(...files);
      fileInput.value = '';
      run();
    });
    if (form) form.addEventListener('submit', event => {
      if (busy || queue.length) {
        event.preventDefault(); event.stopImmediatePropagation();
        Toast.info('Hãy tải lại hoặc bỏ ảnh chưa tải trước khi gửi.');
      }
    }, true);
    updateStatus();
  },

  // 3.3 COMPRESS AND CONVERT IMAGE FILE TO BASE64
  async compressImage(file, maxWidth = 800, maxHeight = 800, quality = 0.6) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = (err) => reject(err);
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = (err) => reject(err);
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  },

  updatePhotoPreviews(photos, container) {
    container.innerHTML = photos.map((url, index) => `
      <div class="upload-preview-item">
        <img src="${url}">
        <button type="button" class="upload-preview-remove" data-index="${index}">&times;</button>
      </div>
    `).join('');

    // Attach removes
    container.querySelectorAll('.upload-preview-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const index = parseInt(btn.getAttribute('data-index'));
        photos.splice(index, 1);
        this.updatePhotoPreviews(photos, container);
      });
    });
  },

  renderWorkerProjects(projects, user, listContainer = document.getElementById('modal-project-list-container'), onUpdate = null) {
    if (!listContainer) return;
    const isManagementRole = ['manager', 'kts', 'sales', 'marketing'].includes(user.role);

    if (projects.length === 0) {
      listContainer.innerHTML = `
        <div style="text-align:center; padding: 32px; color:var(--text-muted); background-color:var(--bg-secondary); border-radius:20px; border:1px solid var(--border-color)">
          <i class="fas fa-folder-open" style="font-size:2rem; margin-bottom:8px;"></i>
          <p>Hiện tại bạn không phụ trách công trình nào.</p>
        </div>
      `;
      return;
    }

    listContainer.innerHTML = projects.map(p => {
      const pendingSubtasks = p.subtasks.filter(st => st.status === 'pending');
      const mySubtasks = p.subtasks.filter(st => {
        const isAssignedToMe = st.assignedTo === user.id;
        const isUnassignedTask = (!st.assignedTo || st.assignedTo === '') && (st.type === 'rework' || st.type === 'small_scope');
        return isAssignedToMe || (['manager', 'kts', 'sales'].includes(user.role) && isUnassignedTask);
      });

      // Check deadline
      const isOverdue = new Date(p.deadline) < new Date() && !p.isCompleted;

      return `
        <div class="report-card" style="border-left: 1px solid var(--border-color);">
          <div class="report-card-header">
            <div>
              <div class="report-project">${p.name}</div>
              <div class="report-time">
                Hạn hoàn thành: <span style="font-weight:700; font-size:0.75rem; padding:2px 8px; border-radius:6px; background-color:${isOverdue ? 'rgba(201, 91, 91, 0.15)' : 'rgba(197, 168, 128, 0.12)'}; border:1px solid ${isOverdue ? 'rgba(201, 91, 91, 0.3)' : 'rgba(197, 168, 128, 0.3)'}; color:${isOverdue ? 'var(--status-rejected)' : 'var(--primary)'};">${p.deadline}${isOverdue ? ' [TRỄ]' : ''}</span>
                ${p.isSmallScope ? ' <span class="status-badge" style="background-color:rgba(210, 144, 98, 0.15); color:var(--status-pending); font-size:0.7rem; padding: 2px 6px;">[PHÁT SINH NHỎ]</span>' : ''}
              </div>
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${p.isRework ? '<span class="status-badge rejected" style="font-weight:700;"><i class="fas fa-exclamation-triangle"></i> [SỬA HÀNG LỖI]</span>' : ''}
          </div>

          <!-- Actions Board: Báo Hàng Lỗi & Phát Sinh Thêm -->
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-top:12px;">
            
            <!-- Rework -->
            <button class="btn-rework-modal btn-action" data-project="${p.id}" style="background:linear-gradient(135deg, #EF4444, #B91C1C); color:white; border:none; font-weight:700; grid-column: span ${isManagementRole ? 1 : 2}; padding:12px 10px; border-radius:10px; font-size:0.85rem; display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer;">
              <i class="fas fa-exclamation-triangle"></i> Báo Hàng Lỗi
            </button>

            <!-- Add Scope (Management Only) -->
            ${isManagementRole ? `
              <button class="btn-scope-modal btn-action" data-project="${p.id}" style="background:linear-gradient(135deg, #F59E0B, #D97706); color:white; border:none; font-weight:700; grid-column: span 1; padding:12px 10px; border-radius:10px; font-size:0.85rem; display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer;">
                <i class="fas fa-plus"></i> Phát Sinh Thêm
              </button>
            ` : ''}

            <!-- KTS/Sales Assign Task to Worker -->
            ${['manager', 'kts', 'sales'].includes(user.role) ? `
              <button class="btn-assign-subtask-modal btn-action" data-project="${p.id}" style="grid-column: span 2; background: linear-gradient(135deg, var(--primary), #9E815B); color: var(--bg-primary); border: none; font-weight: 700; padding:10px; border-radius:10px; box-shadow: var(--shadow-sm);">
                <i class="fas fa-tasks"></i> GIAO VIỆC CHO THỢ
              </button>
            ` : ''}

          </div>
        </div>
      `;
    }).join('');

    // Event Handlers for Worker Projects List
    listContainer.querySelectorAll('.btn-complete-subtask').forEach(btn => {
      btn.addEventListener('click', async () => {
        const prjId = btn.getAttribute('data-project');
        const stId = btn.getAttribute('data-task');
        btn.disabled = true;
        try {
          await DB.completeSubtask(prjId, stId, user.id);
        } catch (err) {
          Toast.error(DB.saveError(err, 'Chưa lưu được trạng thái hoàn thành').message);
          btn.disabled = false;
          return;
        }
        Toast.success('Đã đánh dấu hoàn thành nhiệm vụ!');
        if (onUpdate) onUpdate(); else this.renderWorkerView(user);
      });
    });

    listContainer.querySelectorAll('.btn-assign-existing-task').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        const stId = btn.getAttribute('data-task');
        this.openAssignExistingTaskModal(prjId, stId, () => {
          if (onUpdate) onUpdate(); else this.renderWorkerView(user);
        });
      });
    });

    listContainer.querySelectorAll('.btn-card-edit-subtask').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        const stId = btn.getAttribute('data-task');
        this.openEditSubtaskModal(prjId, stId, user, () => {
          if (onUpdate) onUpdate(); else this.renderWorkerView(user);
        });
      });
    });

    listContainer.querySelectorAll('.btn-card-delete-subtask').forEach(btn => {
      btn.addEventListener('click', async () => {
        const prjId = btn.getAttribute('data-project');
        const stId = btn.getAttribute('data-task');
        if (!confirm('Bạn có chắc chắn muốn xóa nhiệm vụ này?')) return;
        btn.disabled = true;
        try {
          await DB.deleteSubtask(prjId, stId, user.id);
        } catch (err) {
          Toast.error(err.message);
          btn.disabled = false;
          return;
        }
        Toast.success('Đã xóa nhiệm vụ.');
        if (onUpdate) onUpdate(); else this.renderWorkerView(user);
      });
    });

    listContainer.querySelectorAll('.btn-rework-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        this.openReworkModal(prjId, user, onUpdate);
      });
    });

    listContainer.querySelectorAll('.btn-scope-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        this.openScopeModal(prjId, user, onUpdate);
      });
    });

    listContainer.querySelectorAll('.btn-assign-subtask-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        Workflow.openQuickAssign(user, { projectId: prjId }, () => {
          if (onUpdate) onUpdate(); else this.renderWorkerView(user);
        });
      });
    });
  },

  // 3.1 OPEN PENDING SUBTASKS LIST MODAL FOR WORKER
  openPendingTasksModal(user, onComplete) {
    const projects = user.role === 'assistant_worker' ? DB.getProjectsForUser(user) : DB.getProjects();

    // Aggregate all pending subtasks assigned to this user OR unassigned for KTS/Sales
    let myPendingTasks = [];
    projects.forEach(p => {
      const visibleTasks = user.role === 'assistant_worker' ? DB.getVisibleSubtasksForUser(p, user) : p.subtasks;
      visibleTasks.forEach(st => {
        if (st.status === 'pending') {
          const isAssignedToMe = st.assignedTo === user.id;
          const isVisibleAssistantTask = user.role === 'assistant_worker';
          const isUnassignedTask = (!st.assignedTo || st.assignedTo === '') && (st.type === 'rework' || st.type === 'small_scope');
          if (isAssignedToMe || isVisibleAssistantTask || (['manager', 'kts', 'sales'].includes(user.role) && isUnassignedTask)) {
            myPendingTasks.push({
              ...st,
              projectId: p.id,
              projectName: p.name
            });
          }
        }
      });
    });

    const html = `
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:10px;">
          <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary);">${['manager', 'kts', 'sales'].includes(user.role) ? 'Nhiệm Vụ Phân Công & Xử Lý' : 'Việc Cần Xử Lý Của Bạn'}</h4>
          <p style="font-size:0.78rem; color:var(--text-secondary); margin-top:2px;">Tổng số việc chưa làm: <strong>${myPendingTasks.length} việc</strong></p>
        </div>

        <div style="display:flex; flex-direction:column; gap:12px; max-height:360px; overflow-y:auto; padding-right:4px;">
          ${myPendingTasks.map(st => {
      let badgeHtml = '';
      if (st.type === 'rework') {
        badgeHtml = `<span class="status-badge rejected" style="font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:4px; margin-right:4px;">[SỬA LỖI]</span>`;
      } else if (st.type === 'small_scope') {
        badgeHtml = `<span class="status-badge pending" style="background-color:rgba(210, 144, 98, 0.15); color:var(--status-pending); font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:4px; margin-right:4px;">[PHÁT SINH]</span>`;
      }

      return `
              <div style="background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:16px; padding:14px; display:flex; justify-content:space-between; align-items:center; gap:12px; box-shadow:var(--shadow-sm);">
                <div style="flex:1;">
                  <div style="font-size:0.88rem; font-weight:600; color:var(--text-primary); display:flex; align-items:center; flex-wrap:wrap; gap:4px; line-height:1.4;">
                    ${badgeHtml}
                    <span>${this.formatReportNote(st.title)}</span>
                  </div>
                  <div style="font-size:0.75rem; color:var(--primary); margin-top:6px; font-weight:600;">
                    <i class="fas fa-building" style="margin-right:2px;"></i> ${st.projectName}
                  </div>
                </div>
                ${!st.assignedTo
          ? `<button class="btn-modal-assign-task btn-action" data-project="${st.projectId}" data-task="${st.id}" style="background:linear-gradient(135deg, var(--primary), #9E815B); color:var(--bg-primary); padding:10px 14px; border-radius:10px; font-size:0.8rem; font-weight:700; height:auto; cursor:pointer;"><i class="fas fa-user-plus"></i> Giao việc</button>`
          : `<span style="color:var(--status-pending); font-size:0.75rem; font-weight:700; background:rgba(245,158,11,0.12); padding:6px 12px; border-radius:8px; border:1px solid rgba(245,158,11,0.3); white-space:nowrap;"><i class="fas fa-clock"></i> Đang làm</span>`
        }
              </div>
            `;
    }).join('')}
          ${myPendingTasks.length === 0 ? `
            <div style="text-align:center; padding:32px 16px; color:var(--text-muted);">
              <i class="fas fa-smile-beam" style="font-size:2rem; color:var(--status-approved); margin-bottom:8px;"></i>
              <p style="font-size:0.85rem;">Tuyệt vời! Bạn không còn việc nào cần xử lý.</p>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    const modal = Modal.create('Việc Cần Xử Lý', html);

    // Bind assign button clicks
    modal.element.querySelectorAll('.btn-modal-assign-task').forEach(btn => {
      btn.addEventListener('click', () => {
        const prjId = btn.getAttribute('data-project');
        const taskId = btn.getAttribute('data-task');
        modal.close();
        this.openAssignExistingTaskModal(prjId, taskId, onComplete);
      });
    });
  },

  // 3.2 OPEN ASSIGNED PROJECTS LIST MODAL FOR WORKER
  openAssignedProjectsModal(user) {
    const refreshModal = () => {
      let relevantProjects = DB.getProjectsForUser(user);

      const listContainer = document.getElementById('modal-project-list-container');
      if (listContainer) {
        this.renderWorkerProjects(relevantProjects, user, listContainer, () => {
          refreshModal(); // Callback to refresh modal on project update
          this.renderWorkerView(user); // Also refresh the underlying view to update stat counts!
        });
      }
    };

    let relevantProjects = DB.getProjectsForUser(user);

    const html = `
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:10px;">
          <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary);"><i class="fas fa-building" style="color:var(--primary);"></i> Công Trình Phụ Trách</h4>
          <p style="font-size:0.78rem; color:var(--text-secondary); margin-top:2px;">Tổng cộng: <strong>${relevantProjects.length} công trình đang chạy</strong></p>
        </div>

        <div class="report-list" id="modal-project-list-container" style="max-height:500px; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:16px;">
          <!-- Projects cards will be rendered dynamically -->
        </div>
      </div>
    `;

    const modal = Modal.create('Công Trình Phụ Trách', html);
    refreshModal();
  },

  // 3.2.1 OPEN COMPLETED PROJECTS LIST MODAL FOR KTS, SALES, MARKETING
  openEmployeeCompletedProjectsModal(user) {
    const completedProjects = DB.getProjects().filter(p => p.isCompleted);

    if (completedProjects.length === 0) {
      Modal.create('Công Trình Đã Hoàn Thành', `
        <div style="text-align:center; padding:32px 16px; color:var(--text-muted);">
          <i class="fas fa-archive" style="font-size:2rem; color:var(--primary); margin-bottom:8px;"></i>
          <p style="font-size:0.85rem;">Không có công trình nào đã hoàn thành.</p>
        </div>
      `);
      return;
    }

    const html = `
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:10px;">
          <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary);"><i class="fas fa-check-circle" style="color:var(--status-approved);"></i> Công Trình Đã Xong</h4>
          <p style="font-size:0.78rem; color:var(--text-secondary); margin-top:2px;">Tổng số: <strong>${completedProjects.length} công trình</strong></p>
        </div>

        <div class="report-list" style="max-height:500px; overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:16px;">
          ${completedProjects.map(p => `
            <div class="report-card employee-completed-card" data-id="${p.id}" style="cursor:pointer; background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:20px; padding:18px; display:flex; justify-content:space-between; align-items:center; gap:16px;">
              <div style="flex:1;">
                <h4 style="font-family:var(--font-title); font-size:1.05rem; font-weight:700; color:var(--text-primary);">${p.name}</h4>
                <p style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">Bàn giao: ${p.completedAt ? new Date(p.completedAt).toLocaleDateString('vi-VN') : ''}</p>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button class="btn-download-excel-emp" data-project="${p.id}" style="background-color:rgba(16, 185, 129, 0.12); border:1px solid rgba(16, 185, 129, 0.3); color:#10B981; padding:8px 12px; border-radius:8px; font-size:0.78rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;" title="Tải báo cáo Excel">
                  <i class="fas fa-file-excel"></i> Xuất Excel
                </button>
                <span class="status-badge approved" style="font-weight:700; background-color:rgba(78, 141, 124, 0.15); white-space:nowrap;">
                  <i class="fas fa-check-circle"></i> Đã Xong
                </span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const modal = Modal.create('Công Trình Đã Hoàn Thành', html);

    // Event handler for excel export
    modal.element.querySelectorAll('.btn-download-excel-emp').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prjId = btn.getAttribute('data-project');
        this.exportProjectToExcel(prjId);
      });
    });

    // Event handler for completed card click (to open read-only drawer)
    modal.element.querySelectorAll('.employee-completed-card').forEach(card => {
      card.addEventListener('click', () => {
        const prjId = card.getAttribute('data-id');
        this.openProjectDetailsDrawer(prjId, user, () => { });
      });
    });
  },

  // 5. OPEN REWORK MODAL DIALOG (BÁO LỖI SỬA HÀNG)
  openReworkModal(projectId, user, onUpdate = null) {
    const db = DB.load();
    const project = DB.getProject(projectId);
    const workshopWorkers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const isSupervisor = user.role === 'manager' || user.role === 'kts' || user.role === 'sales';
    const rooms = project && project.scope ? [...new Set(project.scope.map(s => s.room))] : [];
    let selectedPhotos = [];

    const html = `
      <form id="rework-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Chọn Phòng / Hạng mục bị lỗi</label>
          <select id="rework-room" class="form-select" required style="padding-left:14px;">
            <option value="">-- Chọn phòng bị lỗi --</option>
            ${rooms.map(r => `<option value="${r}">${r}</option>`).join('')}
            <option value="Chung / Toàn công trình">Chung / Toàn công trình</option>
          </select>
        </div>

        <div>
          <label class="form-label">Mô tả lỗi sản xuất / thi công</label>
          <textarea id="rework-desc" class="form-textarea" placeholder="Ví dụ: Cánh tủ bếp bị mẻ Acrylic, trượt ray ngăn kéo rít..." required style="padding-left:14px; min-height:80px;"></textarea>
        </div>

        <div>
          <label class="form-label">Hình ảnh thực tế vết lỗi (Tải tệp / Chụp ảnh)</label>
          <div class="photo-uploader" id="rework-photo-uploader" style="padding:14px; text-align:center; border:2px dashed var(--border-color); border-radius:10px; cursor:pointer; background:var(--bg-input);">
            <i class="fas fa-camera" style="font-size:1.4rem; color:var(--primary); margin-bottom:4px;"></i>
            <p style="font-size:0.8rem; color:var(--text-secondary); margin:0;">Bấm chụp ảnh hoặc chọn tệp vết lỗi</p>
            <input type="file" id="rework-photo-input" accept="image/*" multiple style="display:none;">
          </div>
          <div class="upload-preview-container" id="rework-preview-container" style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;"></div>
        </div>

        ${isSupervisor ? `
          <div>
            <label class="form-label">Chỉ định Thợ xử lý lỗi (Tùy chọn)</label>
            <select id="rework-assigned" class="form-select" style="padding-left:14px;">
              <option value="">-- Để Thợ chính / Xưởng tự phân công --</option>
              ${workshopWorkers.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}
            </select>
          </div>
        ` : ''}

        <button type="submit" class="btn-primary" style="margin-top:8px; background:linear-gradient(135deg, var(--status-rejected), #A54343);">
          <i class="fas fa-exclamation-triangle"></i> Gửi Yêu Cầu Sửa Hàng
        </button>
      </form>
    `;

    const modal = Modal.create('Báo Lỗi & Yêu Cầu Sửa Hàng', html);

    // Handle Photo Uploader
    const uploader = modal.element.querySelector('#rework-photo-uploader');
    const fileInput = modal.element.querySelector('#rework-photo-input');
    const previewContainer = modal.element.querySelector('#rework-preview-container');

    if (uploader && fileInput) {
      uploader.addEventListener('click', () => fileInput.click());

      fileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        files.forEach(file => {
          const reader = new FileReader();
          reader.onload = (event) => {
            const photoUrl = event.target.result;
            selectedPhotos.push(photoUrl);

            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'position:relative; width:64px; height:64px; border-radius:8px; overflow:hidden; border:1px solid var(--border-color);';
            wrapper.innerHTML = `
              <img src="${photoUrl}" style="width:100%; height:100%; object-fit:cover;">
              <button type="button" style="position:absolute; top:2px; right:2px; background:rgba(0,0,0,0.6); color:#fff; border:none; border-radius:50%; width:18px; height:18px; font-size:10px; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
            `;
            wrapper.querySelector('button').addEventListener('click', () => {
              selectedPhotos = selectedPhotos.filter(p => p !== photoUrl);
              wrapper.remove();
            });
            previewContainer.appendChild(wrapper);
          };
          reader.readAsDataURL(file);
        });
      });
    }

    document.getElementById('rework-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const roomVal = document.getElementById('rework-room').value;
      const desc = document.getElementById('rework-desc').value;
      const workerSelect = document.getElementById('rework-assigned');
      const workerId = workerSelect ? workerSelect.value : '';

      const finalTitle = `[${roomVal} - SỬA LỖI]: ${desc}`;

      const reworkTask = await DB.triggerRework(projectId, finalTitle, workerId, user.id);
      if (reworkTask && workerId) {
        PushNotifications.emitEvent('task_assigned', {
          task_id: reworkTask.id,
          project_id: projectId,
          actor_id: user.id
        });
      }
      Toast.success('Đã gửi yêu cầu sửa hàng thành công.');
      modal.close();
      if (onUpdate) onUpdate(); else this.renderWorkerView(user);
    });
  },
  // 6. OPEN SCOPE MODAL DIALOG (PHÁT SINH THÊM HẠNG MỤC)
  openScopeModal(projectId, user, onUpdate = null) {
    const project = DB.getProject(projectId);
    const db = DB.load();
    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const isSupervisor = user.role === 'manager' || user.role === 'kts' || user.role === 'sales';

    const html = `
      <div class="manager-tabs" style="margin-bottom:16px;">
        <button type="button" class="tab-btn active" id="btn-scope-small">Phát Sinh Nhỏ</button>
        <button type="button" class="tab-btn" id="btn-scope-large">Phát Sinh Lớn</button>
      </div>

      <!-- Small Scope Form -->
      <form id="scope-small-form" style="display:flex; flex-direction:column; gap:16px;">
        <p style="font-size:0.8rem; color:var(--text-secondary); line-height:1.4;">
          <strong>Phát sinh Hạng mục/Phòng mới:</strong> Tự động thêm hạng mục này thành 1 Phòng mới trong Công trình + Cộng gia hạn ngày hoàn thành.
        </p>

        <div>
          <label class="form-label">Tên hạng mục / phòng phát sinh mới</label>
          <input type="text" id="small-scope-title" class="form-input" placeholder="Ví dụ: Làm thêm tab đầu giường, kệ giày, tủ balcony..." required style="padding-left:14px;">
        </div>

        ${isSupervisor ? `
          <div>
            <label class="form-label">Gia hạn deadline công trình (ngày)</label>
            <select id="small-scope-days" class="form-select">
              <option value="0">+0 ngày (Không gia hạn)</option>
              <option value="1">+1 ngày</option>
              <option value="2" selected>+2 ngày</option>
              <option value="3">+3 ngày</option>
              <option value="5">+5 ngày</option>
            </select>
          </div>
        ` : ''}

        <button type="submit" class="btn-primary" style="margin-top:12px; background:linear-gradient(135deg, var(--status-pending), #B07C59);">
          Xác Nhận Thêm Hạng Mục Phát Sinh
        </button>
      </form>

      <!-- Large Scope Form (Hidden initially) -->
      <form id="scope-large-form" style="display:none; flex-direction:column; gap:16px;">
        <p style="font-size:0.8rem; color:var(--text-secondary); line-height:1.4;">
          <strong>Quy tắc Phát sinh Lớn:</strong> Tạo hẳn một thẻ công trình riêng biệt mang tên <code>[PHÁT SINH] - [Tên dự án] - [Hạng mục]</code>.
        </p>

        <div>
          <label class="form-label">Tên hạng mục phát sinh lớn</label>
          <input type="text" id="large-scope-title" class="form-input" placeholder="Ví dụ: Làm thêm nội thất phòng ngủ Master, phòng thờ..." style="padding-left:14px;">
        </div>

        ${isSupervisor ? `
          <div>
            <label class="form-label">Hạn hoàn thành mong muốn</label>
            <input type="date" id="large-scope-deadline" class="form-input" style="padding-left:14px;">
          </div>
        ` : ''}

        <button type="submit" class="btn-primary" style="margin-top:12px;">
          Tạo Thẻ Công Trình Phát Sinh Mới
        </button>
      </form>
    `;

    const modal = Modal.create('Xử Lý Phát Sinh Hạng Mục', html);

    // Toggle Forms
    const btnSmall = document.getElementById('btn-scope-small');
    const btnLarge = document.getElementById('btn-scope-large');
    const formSmall = document.getElementById('scope-small-form');
    const formLarge = document.getElementById('scope-large-form');

    btnSmall.addEventListener('click', () => {
      btnSmall.classList.add('active');
      btnLarge.classList.remove('active');
      formSmall.style.display = 'flex';
      formLarge.style.display = 'none';
    });

    btnLarge.addEventListener('click', () => {
      btnLarge.classList.add('active');
      btnSmall.classList.remove('active');
      formLarge.style.display = 'flex';
      formSmall.style.display = 'none';

      // Auto fill date format default
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 15); // +15 days
      document.getElementById('large-scope-deadline').value = defaultDate.toISOString().split('T')[0];
    });

    // Submit Small Form
    formSmall.addEventListener('submit', async (e) => {
      e.preventDefault();
      const desc = document.getElementById('small-scope-title').value;
      const daysSelect = document.getElementById('small-scope-days');
      const days = daysSelect ? daysSelect.value : '2';

      await DB.addSmallScope(projectId, desc, days, '', user.id);
      Toast.success(`Đã thêm hạng mục phát sinh "${desc}" vào công trình.`);
      modal.close();
      if (onUpdate) onUpdate(); else this.renderWorkerView(user);
    });

    // Submit Large Form
    formLarge.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('large-scope-title').value;
      const dlInput = document.getElementById('large-scope-deadline');
      let dl = dlInput ? dlInput.value : '';

      if (!dl) {
        const defaultDate = new Date();
        defaultDate.setDate(defaultDate.getDate() + 15);
        dl = defaultDate.toISOString().split('T')[0];
      }

      if (!title || !dl) {
        Toast.error('Vui lòng điền đầy đủ thông tin.');
        return;
      }

      DB.addLargeScope(project.name, title, dl, user.id);
      Toast.success('Đã khởi tạo thẻ công trình phát sinh lớn ở bước 1.');
      modal.close();
      if (onUpdate) onUpdate(); else this.renderWorkerView(user);
    });
  },

  // 7. RENDER MANAGER PORTAL
  renderManagerView(user) {
    const body = document.getElementById('app-body-content');
    body.classList.remove('worker-view');
    const roleTitle = user.role === 'manager' ? 'Sếp' : user.role === 'kts' ? 'KTS' : user.role === 'sales' ? 'Sale' : 'MKT';
    const roleIcon = user.role === 'manager' ? '💼' : user.role === 'kts' ? '📐' : user.role === 'sales' ? '🤝' : '📢';

    body.innerHTML = `
      <div class="welcome-section fade-in">
        <div class="welcome-user">Chào ${roleTitle} ${user.name} ${roleIcon}</div>
        <div class="welcome-date">Bảng giám sát tổng quan thời gian thực</div>
      </div>

      <!-- Manager Tab Buttons -->
      <div class="manager-tabs fade-in" style="overflow-x:auto; white-space:nowrap; gap:4px; padding:4px;">
        <button class="tab-btn active" id="tab-general-btn" style="flex:none; padding:8px 16px;"><i class="fas fa-chart-pie"></i> Quản Lý Chung</button>
        ${['kts', 'manager'].includes(user.role) ? `
          <button class="tab-btn" id="tab-dispatch-btn" style="flex:none; padding:8px 16px;"><i class="fas fa-people-arrows"></i> Điều Phối Thợ</button>
        ` : ''}
        <button class="tab-btn" id="tab-progress-btn" style="flex:none; padding:8px 16px;"><i class="fas fa-tasks"></i> Tiến Độ</button>
        ${user.role !== 'marketing' ? `
          <button class="tab-btn" id="tab-completed-btn" style="flex:none; padding:8px 16px;"><i class="fas fa-archive"></i> Đã Hoàn Thành</button>
        ` : ''}
        <button class="tab-btn" id="tab-logs-btn" style="flex:none; padding:8px 16px;"><i class="fas fa-history"></i> Nhật Ký</button>
      </div>

      <!-- Content sections -->
      <div id="manager-tab-content">
        <!-- Renders the active tab dynamically -->
      </div>
    `;

    // Clean up any existing manager FAB
    const oldFab = document.getElementById('manager-add-project-btn');
    if (oldFab) oldFab.remove();

    // Recreate the FAB directly under the app shell so it stays fixed on scroll
    const shell = document.getElementById('app-shell-container');
    // Sếp, Sale and Nhật Long (KTS) can add a new project.
    if (shell && ['manager', 'sales', 'kts'].includes(user.role)) {
      const fabBtn = document.createElement('button');
      fabBtn.className = 'fab';
      fabBtn.id = 'manager-add-project-btn';
      fabBtn.title = 'Thêm công trình mới';
      fabBtn.innerHTML = '<i class="fas fa-plus"></i>';
      shell.appendChild(fabBtn);

      fabBtn.addEventListener('click', () => {
        Workflow.openCreateProject(user, () => {
          if (btnGeneral && btnGeneral.classList.contains('active')) {
            loadGeneral();
          } else if (btnProgress && btnProgress.classList.contains('active')) {
            loadProgressBoard();
          } else if (btnCompleted && btnCompleted.classList.contains('active')) {
            loadCompleted();
          } else if (btnLogs && btnLogs.classList.contains('active')) {
            loadLogs();
          } else if (btnDispatch && btnDispatch.classList.contains('active')) {
            DispatchView.refresh();
          }
        });
      });
    }

    // Tab clicks
    const btnGeneral = document.getElementById('tab-general-btn');
    const btnProgress = document.getElementById('tab-progress-btn');
    const btnCompleted = document.getElementById('tab-completed-btn');
    const btnLogs = document.getElementById('tab-logs-btn');
    const btnAttendance = document.getElementById('tab-attendance-btn');
    const btnDashboard = document.getElementById('tab-dashboard-btn');
    const btnDispatch = document.getElementById('tab-dispatch-btn');

    const setActiveTab = (activeBtn) => {
      [btnGeneral, btnProgress, btnCompleted, btnLogs, btnAttendance, btnDashboard, btnDispatch].filter(Boolean).forEach(btn => {
        btn.classList.remove('active');
      });
      if (activeBtn) activeBtn.classList.add('active');
    };

    const loadGeneral = () => {
      setActiveTab(btnGeneral);
      this.renderGeneralManagement(user);
    };

    const loadProgressBoard = () => {
      setActiveTab(btnProgress);
      this.renderProgressBoard(user);
    };

    const loadCompleted = () => {
      setActiveTab(btnCompleted);
      this.renderManagerCompleted(user);
    };

    const loadLogs = () => {
      setActiveTab(btnLogs);
      this.renderManagerLogs(user);
    };

    const loadAttendance = () => {
      setActiveTab(btnAttendance);
      this.renderManagerAttendance(user);
    };

    const loadDashboard = () => {
      if (btnDashboard) {
        setActiveTab(btnDashboard);
        this.renderManagerDashboard();
      }
    };

    if (btnGeneral) btnGeneral.addEventListener('click', loadGeneral);
    if (btnProgress) btnProgress.addEventListener('click', loadProgressBoard);
    if (btnCompleted) btnCompleted.addEventListener('click', loadCompleted);
    if (btnLogs) btnLogs.addEventListener('click', loadLogs);
    if (btnAttendance) btnAttendance.addEventListener('click', loadAttendance);
    if (btnDashboard) btnDashboard.addEventListener('click', loadDashboard);
    if (btnDispatch) btnDispatch.addEventListener('click', () => {
      setActiveTab(btnDispatch);
      const container = document.getElementById('manager-tab-content');
      if (container) DispatchView.render(container, user);
    });

    // Initial load: General Management is the default view for all office roles.
    loadGeneral();
  },

  // GENERAL MANAGEMENT — live overview for ADMIN, KTS, SALE and MARKETING
  renderGeneralManagement(user) {
    const container = document.getElementById('manager-tab-content');
    if (!container || !['manager', 'kts', 'sales', 'marketing'].includes(user.role)) return;

    const db = DB.load();
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const projects = DB.getProjectsForUser(user).filter(p => !p.isCompleted && !DB.isWorkshopProject(p));
    const workers = db.users.filter(u => ['lead_worker', 'assistant_worker'].includes(u.role));
    const attendance = DB.getAttendance(today);
    const workPeriodValues = ['Cả ngày', 'Buổi sáng', 'Buổi chiều'];
    const canManageAttendance = user.role === 'manager' || user.role === 'kts' || user.id === 'usr_hai' || user.username === 'hai.ta';

    const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[char]);

    const shortName = (name) => {
      const clean = String(name || 'Chưa rõ').replace(/\s*\([^)]*\)/g, '').trim();
      const parts = clean.split(/\s+/).filter(Boolean);
      return parts.length > 1 ? parts.slice(-2).join(' ') : clean;
    };

    const taskTitle = (title) => String(title || 'Nhiệm vụ chưa đặt tên').replace(/^\s*\[.*?\]:\s*/, '').trim();

    const parseDate = (value) => {
      if (!value) return null;
      const date = new Date(value);
      return isNaN(date.getTime()) ? null : date;
    };

    const formatEventTime = (value) => {
      const date = parseDate(value);
      if (!date) return '--:--';
      const isToday = date.toISOString().split('T')[0] === today;
      const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      return isToday ? time : `${date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })} ${time}`;
    };

    const relativeTime = (value) => {
      const date = parseDate(value);
      if (!date) return 'Chưa có cập nhật';
      const minutes = Math.max(0, Math.floor((now - date) / 60000));
      if (minutes < 1) return 'Vừa xong';
      if (minutes < 60) return `${minutes} phút trước`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours} giờ trước`;
      return `${Math.floor(hours / 24)} ngày trước`;
    };

    const projectSummaries = projects.map(project => {
      const subtasks = project.subtasks || [];
      const pendingTasks = subtasks.filter(st => st.status !== 'completed');
      const deadline = project.deadline ? new Date(`${project.deadline}T23:59:59`) : null;
      const diffDays = deadline && !isNaN(deadline.getTime()) ? Math.ceil((deadline - now) / 86400000) : null;
      const hasRework = pendingTasks.some(st => st.type === 'rework') || project.isRework;

      let health = 'on_track';
      let healthLabel = 'Đúng tiến độ';
      let healthColor = 'var(--status-approved)';
      let healthBg = 'rgba(16,185,129,0.12)';
      let rank = 3;

      if (project.isFrozen) {
        health = 'frozen';
        healthLabel = 'Đang tạm dừng';
        healthColor = '#94A3B8';
        healthBg = 'rgba(148,163,184,0.12)';
        rank = 1;
      } else if ((diffDays !== null && diffDays < 0 && pendingTasks.length > 0) || hasRework) {
        health = 'danger';
        healthLabel = diffDays !== null && diffDays < 0 ? 'Đã quá hạn' : 'Có việc sửa lỗi';
        healthColor = 'var(--status-rejected)';
        healthBg = 'rgba(239,68,68,0.12)';
        rank = 0;
      } else if (diffDays !== null && diffDays <= 3 && pendingTasks.length > 0) {
        health = 'warning';
        healthLabel = 'Cần chú ý';
        healthColor = 'var(--status-pending)';
        healthBg = 'rgba(245,158,11,0.12)';
        rank = 2;
      }

      const assignedIds = [...new Set([
        ...(project.assignees || []),
        ...subtasks.map(st => st.assignedTo).filter(Boolean)
      ])];
      const assignedWorkers = assignedIds.map(id => db.users.find(u => u.id === id)).filter(Boolean);
      const timestamps = [
        ...(project.history || []).map(item => item.timestamp),
        ...(project.dailyLogs || []).map(log => log.createdAt || log.timestamp || log.date)
      ].map(parseDate).filter(Boolean).sort((a, b) => b - a);

      return {
        project,
        subtasks,
        pendingTasks,
        diffDays,
        health,
        healthLabel,
        healthColor,
        healthBg,
        rank,
        assignedWorkers,
        latestUpdate: timestamps[0] || null
      };
    }).sort((a, b) => a.rank - b.rank || (a.diffDays ?? 9999) - (b.diffDays ?? 9999));

    const workerStates = workers.map(worker => {
      const record = attendance.find(item => item.userId === worker.id && item.date === today);
      const attendanceProject = record && record.workingProjectId
        ? projects.find(p => p.id === record.workingProjectId)
        : null;
      let currentTask = attendanceProject
        ? (attendanceProject.subtasks || []).find(st => st.assignedTo === worker.id && st.status !== 'completed')
        : null;
      let taskProject = attendanceProject;

      if (!currentTask) {
        for (const project of projects) {
          const task = (project.subtasks || []).find(st => st.assignedTo === worker.id && st.status !== 'completed');
          if (task) {
            currentTask = task;
            taskProject = project;
            break;
          }
        }
      }

      let status = 'no_record';
      let label = 'Chưa chấm công';
      let color = '#94A3B8';
      let icon = 'fa-clock';
      if (record && record.status === 'absent') {
        status = 'absent';
        label = 'Nghỉ';
        color = 'var(--status-rejected)';
        icon = 'fa-bed';
      } else if (record && record.status === 'present' && worker.role === 'assistant_worker' && !currentTask && !record.dailyWorkload) {
        status = 'supporting';
        label = 'Theo thợ chính';
        color = 'var(--status-approved)';
        icon = 'fa-people-arrows';
      } else if (record && record.status === 'present' && (currentTask || record.dailyWorkload)) {
        status = 'working';
        label = 'Đang làm';
        color = 'var(--status-approved)';
        icon = 'fa-hammer';
      } else if (record && record.status === 'present') {
        status = 'idle';
        label = 'Chờ việc';
        color = 'var(--status-pending)';
        icon = 'fa-hourglass-half';
      }

      return { worker, record, currentTask, taskProject, status, label, color, icon };
    });

    const pendingTasksCount = projectSummaries.reduce((sum, item) => sum + item.pendingTasks.length, 0);
    const attentionCount = projectSummaries.filter(item => item.health !== 'on_track').length;
    const presentCount = workerStates.filter(item => item.record && item.record.status === 'present').length;
    const pendingApprovals = projects.reduce((sum, project) => sum + (project.dailyLogs || []).filter(log => log.approved === false).length, 0);

    const alerts = [];
    projectSummaries.forEach(item => {
      const p = item.project;
      if (item.health === 'danger') {
        alerts.push({
          projectId: p.id,
          color: 'var(--status-rejected)',
          icon: 'fa-exclamation-triangle',
          text: item.healthLabel === 'Đã quá hạn'
            ? `${p.name} đã quá hạn nhưng còn ${item.pendingTasks.length} nhiệm vụ chưa xong.`
            : `${p.name} đang có nhiệm vụ sửa lỗi cần xử lý.`
        });
      } else if (item.health === 'warning') {
        alerts.push({
          projectId: p.id,
          color: 'var(--status-pending)',
          icon: 'fa-hourglass-half',
          text: `${p.name} còn ${Math.max(0, item.diffDays)} ngày và ${item.pendingTasks.length} nhiệm vụ cần xử lý.`
        });
      } else if (item.health === 'frozen') {
        alerts.push({
          projectId: p.id,
          color: '#94A3B8',
          icon: 'fa-pause-circle',
          text: `${p.name} đang tạm dừng${p.freezeReason ? `: ${p.freezeReason}` : '.'}`
        });
      }

      const waitingLogs = (p.dailyLogs || []).filter(log => log.approved === false).length;
      if (waitingLogs) {
        alerts.push({
          projectId: p.id,
          color: 'var(--status-pending)',
          icon: 'fa-file-signature',
          text: `${p.name} có ${waitingLogs} báo cáo thợ phụ đang chờ duyệt.`
        });
      }

      const hasWorkerToday = workerStates.some(state => state.record && state.record.status === 'present' && state.record.workingProjectId === p.id);
      const hasTodayLog = (p.dailyLogs || []).some(log => log.date === today);
      if (hasWorkerToday && !hasTodayLog) {
        alerts.push({
          projectId: p.id,
          color: '#60A5FA',
          icon: 'fa-clipboard-list',
          text: `${p.name} có thợ đang làm nhưng chưa có báo cáo hôm nay.`
        });
      }
    });

    workerStates.filter(item => item.status === 'idle').forEach(item => {
      alerts.push({
        projectId: '',
        color: 'var(--status-pending)',
        icon: 'fa-user-clock',
        text: `${shortName(item.worker.name)} đã chấm công nhưng chưa có nhiệm vụ hôm nay.`
      });
    });

    const events = [];
    projects.forEach(project => {
      (project.history || []).forEach(history => {
        events.push({
          projectId: project.id,
          projectName: project.name,
          timestamp: history.timestamp,
          user: history.user || 'Hệ thống',
          action: history.action || 'Cập nhật công trình'
        });
      });
    });
    workerStates.forEach(item => {
      if (!item.record || item.record.status === 'no_record') return;
      const timeParts = String(item.record.time || '').match(/(\d{1,2}):(\d{2})/);
      const timestamp = timeParts
        ? `${today}T${timeParts[1].padStart(2, '0')}:${timeParts[2]}:00`
        : `${today}T00:00:00`;
      events.push({
        projectId: item.record.workingProjectId || '',
        projectName: item.record.workingProjectName || 'Chấm công',
        timestamp,
        user: item.worker.name,
        action: item.record.status === 'absent'
          ? `Nghỉ${item.record.note ? `: ${item.record.note}` : ''}`
          : `Chấm công — ${['Cả ngày', 'Buổi sáng', 'Buổi chiều'].includes(item.record.note) ? item.record.note : 'Cả ngày'}`
      });
    });
    events.sort((a, b) => (parseDate(b.timestamp)?.getTime() || 0) - (parseDate(a.timestamp)?.getTime() || 0));

    const eventIcon = (action) => {
      const text = String(action || '').toLowerCase();
      if (text.includes('hoàn thành')) return { icon: 'fa-check', color: 'var(--status-approved)' };
      if (text.includes('đóng băng') || text.includes('tạm dừng')) return { icon: 'fa-pause', color: '#94A3B8' };
      if (text.includes('báo lỗi') || text.includes('bị chậm') || text.includes('sửa hàng')) return { icon: 'fa-exclamation', color: 'var(--status-rejected)' };
      if (text.includes('báo cáo')) return { icon: 'fa-file-alt', color: '#60A5FA' };
      if (text.includes('giao') || text.includes('phân công')) return { icon: 'fa-user-check', color: 'var(--primary)' };
      if (text.includes('chấm công')) return { icon: 'fa-user-clock', color: 'var(--status-approved)' };
      return { icon: 'fa-history', color: 'var(--text-muted)' };
    };

    const projectCardsHtml = projectSummaries.map(item => {
      const p = item.project;
      const deadlineText = item.diffDays === null
        ? 'Chưa đặt deadline'
        : item.diffDays < 0
          ? `Quá hạn ${Math.abs(item.diffDays)} ngày`
          : item.diffDays === 0 ? 'Hết hạn hôm nay' : `Còn ${item.diffDays} ngày`;
      const priorityTask = item.pendingTasks[0] || null;
      const priorityWorker = priorityTask ? db.users.find(u => u.id === priorityTask.assignedTo) : null;
      const remainingTaskCount = Math.max(0, item.pendingTasks.length - 1);
      return `
        <article class="general-project-card" data-projectid="${p.id}" style="--project-health:${item.healthColor}; --project-health-bg:${item.healthBg};">
          <div class="general-project-card__header">
            <h4>${escapeHtml(p.name)}</h4>
            <span class="general-project-health">${escapeHtml(item.healthLabel)}</span>
          </div>
          <div class="general-project-card__meta">
            <span class="general-project-deadline"><i class="fas fa-clock"></i>${escapeHtml(deadlineText)}</span>
          </div>
          <div class="general-project-priority ${priorityTask ? '' : 'is-clear'}">
            <div class="general-project-priority__eyebrow">
              <i class="fas ${priorityTask ? 'fa-hammer' : 'fa-check-circle'}"></i>
              ${priorityTask ? 'Nhiệm vụ cần xử lý' : 'Không còn nhiệm vụ chưa hoàn thành'}
            </div>
            ${priorityTask ? `
              <div class="general-project-priority__title">${escapeHtml(taskTitle(priorityTask.title))}</div>
              <div class="general-project-priority__meta">
                <span><i class="fas fa-user"></i>${escapeHtml(priorityWorker ? shortName(priorityWorker.name) : 'Chưa giao người làm')}</span>
                ${remainingTaskCount ? `<span class="general-project-more">+${remainingTaskCount} nhiệm vụ khác</span>` : ''}
              </div>
            ` : ''}
          </div>
          <div class="general-project-card__footer">
            <span><i class="fas fa-sync-alt"></i> ${escapeHtml(relativeTime(item.latestUpdate))}</span>
            <span>Xem chi tiết <i class="fas fa-chevron-right"></i></span>
          </div>
        </article>`;
    }).join('');

    const workerCardsHtml = workerStates.map(item => {
      const managerActions = canManageAttendance ? `
        <div class="general-worker-actions">
          <select class="general-worker-status-select form-select" data-workerid="${item.worker.id}" data-current-status="${item.status === 'no_record' ? 'no_record' : item.record.status}" aria-label="Đổi trạng thái chấm công của ${escapeHtml(shortName(item.worker.name))}">
            <option value="no_record" ${item.status === 'no_record' ? 'selected' : ''}>Chưa chấm công</option>
            <option value="present" ${item.record?.status === 'present' ? 'selected' : ''}>Đi làm</option>
            <option value="absent" ${item.record?.status === 'absent' ? 'selected' : ''}>Vắng mặt</option>
          </select>
          <button type="button" class="general-worker-sheet-btn" data-workerid="${item.worker.id}" title="Xem bảng chấm công của ${escapeHtml(shortName(item.worker.name))}" aria-label="Xem bảng chấm công của ${escapeHtml(shortName(item.worker.name))}"><i class="fas fa-table"></i></button>
        </div>` : '';
      return `
        <div class="general-worker-card" style="--worker-status:${item.color};">
          <div class="general-worker-card__main">
            <div class="general-worker-card__header">
              <strong>${escapeHtml(shortName(item.worker.name))}</strong>
              <span><i class="fas ${item.icon}"></i> ${escapeHtml(item.label)}</span>
            </div>
            ${item.status === 'absent' ? `<div class="general-worker-card__absence">${escapeHtml(`Lý do: ${item.record.note && !workPeriodValues.includes(item.record.note) ? item.record.note : 'Chưa cập nhật'}`)}</div>` : ''}
            <div class="general-worker-card__meta">${item.record?.status === 'present' ? escapeHtml(workPeriodValues.includes(item.record.note) ? item.record.note : 'Cả ngày') : item.status === 'absent' ? 'Đã cập nhật nghỉ' : 'Chưa cập nhật hôm nay'}</div>
            ${managerActions}
          </div>
        </div>`;
    }).join('');

    const alertsHtml = alerts.slice(0, 4).map(alert => `
      <button type="button" class="general-alert-item" data-projectid="${alert.projectId}" style="--alert-color:${alert.color}; cursor:${alert.projectId ? 'pointer' : 'default'};">
        <i class="fas ${alert.icon}"></i>
        <span>${escapeHtml(alert.text)}</span>
      </button>`).join('');

    const visibleEventCount = 5;
    const eventsHtml = events.slice(0, 20).map((event, index) => {
      const visual = eventIcon(event.action);
      return `
        <div class="general-activity-item" data-projectid="${event.projectId}" data-extra="${index >= visibleEventCount ? 'true' : 'false'}" ${index >= visibleEventCount ? 'hidden' : ''}>
          <time>${escapeHtml(formatEventTime(event.timestamp))}</time>
          <span class="general-activity-icon" style="--activity-color:${visual.color};"><i class="fas ${visual.icon}"></i></span>
          <div class="general-activity-copy">
            <div><strong>${escapeHtml(shortName(event.user))}</strong> — ${escapeHtml(this.formatReportNote(event.action))}</div>
            <button type="button" class="general-activity-project" data-projectid="${event.projectId}" style="cursor:${event.projectId ? 'pointer' : 'default'};">${escapeHtml(event.projectName)}</button>
          </div>
        </div>`;
    }).join('');

    const statDetails = {
      projects: {
        title: 'Công trình đang chạy',
        empty: 'Không có công trình đang chạy.',
        rows: projectSummaries.map(item => ({
          projectId: item.project.id,
          icon: 'fa-building', color: item.healthColor,
          title: item.project.name,
          meta: item.healthLabel
        }))
      },
      attention: {
        title: 'Công trình cần chú ý',
        empty: 'Hiện không có công trình cần chú ý.',
        rows: projectSummaries.filter(item => item.health !== 'on_track').map(item => ({
          projectId: item.project.id,
          icon: item.health === 'frozen' ? 'fa-pause-circle' : 'fa-exclamation-triangle', color: item.healthColor,
          title: item.project.name,
          meta: `${item.healthLabel} • ${item.pendingTasks.length} nhiệm vụ chưa xong`
        }))
      },
      tasks: {
        title: 'Nhiệm vụ chưa hoàn thành',
        empty: 'Không có nhiệm vụ chưa hoàn thành.',
        rows: projectSummaries.flatMap(item => item.pendingTasks.map(task => {
          const worker = db.users.find(person => person.id === task.assignedTo);
          return {
            projectId: item.project.id,
            icon: 'fa-hammer', color: '#60A5FA',
            title: taskTitle(task.title),
            meta: `${item.project.name} • ${worker ? shortName(worker.name) : 'Chưa giao người làm'}`
          };
        }))
      },
      attendance: {
        title: 'Trạng thái nhân sự hôm nay',
        empty: 'Chưa có nhân sự thi công.',
        rows: workerStates.map(item => ({
          projectId: '',
          icon: item.icon, color: item.color,
          title: shortName(item.worker.name),
          meta: item.status === 'absent'
            ? `${item.label} • Lý do: ${item.record?.note && !workPeriodValues.includes(item.record.note) ? item.record.note : 'Chưa cập nhật lý do'}`
            : `${item.label}${item.record?.status === 'present' ? ` • ${workPeriodValues.includes(item.record.note) ? item.record.note : 'Cả ngày'}` : ''}`
        }))
      },
      approvals: {
        title: 'Báo cáo chờ duyệt',
        empty: 'Không có báo cáo đang chờ duyệt.',
        rows: projectSummaries.flatMap(item => (item.project.dailyLogs || [])
          .filter(log => log.approved === false)
          .map(log => ({
            projectId: item.project.id,
            icon: 'fa-file-signature', color: 'var(--status-pending)',
            title: `${log.reporterName || 'Thợ thi công'} — ${item.project.name}`,
            meta: `${log.date || 'Chưa rõ ngày'} • ${log.status === 'delayed' ? 'Bị chậm' : 'Đúng tiến độ'}${log.note ? ` • ${this.formatReportNote(log.note)}` : ''}`
          })))
      }
    };

    const openStatDetails = (key) => {
      if (key === 'attendance') {
        const attendanceModal = Modal.create('Nhân sự hôm nay', `
          <div class="general-stat-modal-summary general-stat-modal-summary--attendance">
            <div><strong>${presentCount}/${workers.length}</strong><span>Nhân sự đi làm hôm nay</span></div>
            <span class="general-stat-modal-updated"><i class="fas fa-clock"></i> Cập nhật ${now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div class="general-worker-list general-worker-list--modal">${workerCardsHtml || '<div class="general-worker-empty">Chưa có nhân sự thi công.</div>'}</div>
        `);
        attendanceModal.element.classList.add('general-stat-modal', 'general-stat-modal--attendance');
        bindWorkerControls(attendanceModal.element, attendanceModal);
        return;
      }
      const detail = statDetails[key];
      if (!detail) return;
      const rowsHtml = detail.rows.map(row => {
        const metaChips = String(row.meta || '').split(' • ').filter(Boolean).map(part =>
          `<span class="general-stat-detail-chip">${escapeHtml(part)}</span>`
        ).join('');
        const rowTag = row.projectId ? 'button' : 'div';
        return `
          <${rowTag}${row.projectId ? ' type="button"' : ''} class="general-stat-detail-row${row.projectId ? ' is-clickable' : ''}" data-projectid="${row.projectId || ''}" style="--detail-color:${row.color};">
            <span class="general-stat-detail-icon"><i class="fas ${row.icon}"></i></span>
            <span class="general-stat-detail-copy">
              <strong>${escapeHtml(this.formatReportNote(row.title))}</strong>
              <span class="general-stat-detail-chips">${metaChips}</span>
            </span>
            ${row.projectId ? '<i class="fas fa-chevron-right general-stat-detail-arrow"></i>' : ''}
          </${rowTag}>`;
      }).join('');
      const hasProjectLinks = detail.rows.some(row => Boolean(row.projectId));
      const modalDescriptions = {
        projects: 'Theo dõi tình trạng của từng công trình',
        attention: 'Các công trình cần ưu tiên xử lý trước',
        tasks: 'Danh sách nhiệm vụ chưa hoàn thành và người phụ trách',
        approvals: 'Các báo cáo đang chờ xác nhận'
      };
      const modal = Modal.create(detail.title, `
        ${detail.rows.length ? `
          <div class="general-stat-modal-summary">
            <div><strong>${detail.rows.length}</strong><span>${escapeHtml(modalDescriptions[key] || 'Nội dung chi tiết')}</span></div>
            ${hasProjectLinks ? '<span class="general-stat-modal-updated"><i class="fas fa-hand-pointer"></i> Chọn một nội dung để xem công trình</span>' : ''}
          </div>
        ` : ''}
        <div class="general-stat-detail-list general-stat-detail-list--${key}">
          ${rowsHtml || `<div class="general-stat-detail-empty"><i class="fas fa-check-circle"></i><strong>${escapeHtml(detail.empty)}</strong></div>`}
        </div>`);
      modal.element.classList.add('general-stat-modal', `general-stat-modal--${key}`);
      modal.element.querySelectorAll('.general-stat-detail-row[data-projectid]').forEach(row => {
        row.addEventListener('click', () => {
          const projectId = row.getAttribute('data-projectid');
          if (!projectId) return;
          modal.close();
          this.openProjectDetailsDrawer(projectId, user, () => this.renderGeneralManagement(user));
        });
      });
    };

    const openWorkerAttendanceSheet = (worker) => {
      const defaultMonth = today.slice(0, 7);
      const modal = Modal.create(`Bảng chấm công — ${shortName(worker.name)}`, `
        <div class="general-worker-sheet" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>
              <label class="form-label" style="font-size:.72rem; margin-bottom:5px;">Tháng chấm công</label>
              <input type="month" class="form-input general-worker-sheet-month" value="${defaultMonth}" style="height:38px; width:165px; padding:5px 10px; font-size:.78rem;">
            </div>
            <button type="button" class="general-worker-sheet-export" style="height:38px; padding:0 13px; border:1px solid rgba(16,185,129,.4); border-radius:9px; background:rgba(16,185,129,.12); color:var(--status-approved); font-size:.72rem; font-weight:800; cursor:pointer;"><i class="fas fa-file-excel"></i> Xuất CSV</button>
          </div>
          <div class="general-worker-sheet-content"></div>
        </div>`);
      const monthInput = modal.element.querySelector('.general-worker-sheet-month');
      const content = modal.element.querySelector('.general-worker-sheet-content');
      const exportButton = modal.element.querySelector('.general-worker-sheet-export');

      const getMonthRecords = () => {
        const selectedMonth = monthInput.value || defaultMonth;
        return (DB.load().attendance || [])
          .filter(record => record.userId === worker.id && String(record.date || '').startsWith(selectedMonth))
          .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      };
      const statusLabel = (status) => status === 'present' ? 'Đi làm' : status === 'absent' ? 'Vắng mặt' : 'Chưa chấm công';
      const renderWorkerSheet = () => {
        const records = getMonthRecords();
        const present = records.filter(record => record.status === 'present').length;
        const absent = records.filter(record => record.status === 'absent').length;
        content.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-bottom:11px;">
            <div style="padding:10px; border-radius:10px; background:var(--bg-primary); border:1px solid var(--border-color);"><span style="display:block; font-size:.65rem; color:var(--text-muted);">Có dữ liệu</span><strong style="font-size:1rem; color:var(--primary);">${records.length} ngày</strong></div>
            <div style="padding:10px; border-radius:10px; background:rgba(16,185,129,.08); border:1px solid rgba(16,185,129,.3);"><span style="display:block; font-size:.65rem; color:var(--text-muted);">Đi làm</span><strong style="font-size:1rem; color:var(--status-approved);">${present} ngày</strong></div>
            <div style="padding:10px; border-radius:10px; background:rgba(239,68,68,.08); border:1px solid rgba(239,68,68,.3);"><span style="display:block; font-size:.65rem; color:var(--text-muted);">Vắng</span><strong style="font-size:1rem; color:var(--status-rejected);">${absent} ngày</strong></div>
          </div>
          <div style="overflow-x:auto; border:1px solid var(--border-color); border-radius:12px; max-height:min(52vh,430px); overflow-y:auto;">
            <table style="width:100%; min-width:480px; border-collapse:collapse; font-size:.75rem;">
              <thead style="position:sticky; top:0; background:var(--bg-secondary); z-index:1;"><tr>
                <th style="padding:10px; text-align:left; border-bottom:1px solid var(--border-color);">Ngày</th>
                <th style="padding:10px; text-align:left; border-bottom:1px solid var(--border-color);">Trạng thái</th>
                <th style="padding:10px; text-align:left; border-bottom:1px solid var(--border-color);">Thời lượng / Lý do vắng</th>
              </tr></thead>
              <tbody>${records.map(record => `
                <tr>
                  <td style="padding:10px; border-bottom:1px solid var(--border-color); white-space:nowrap; font-weight:700;">${escapeHtml(new Date(`${record.date}T00:00:00`).toLocaleDateString('vi-VN'))}</td>
                  <td style="padding:10px; border-bottom:1px solid var(--border-color); color:${record.status === 'present' ? 'var(--status-approved)' : record.status === 'absent' ? 'var(--status-rejected)' : 'var(--text-muted)'}; font-weight:800; white-space:nowrap;">${escapeHtml(statusLabel(record.status))}</td>
                  <td style="padding:10px; border-bottom:1px solid var(--border-color); line-height:1.4; font-weight:600;">${escapeHtml(record.status === 'absent' ? (record.note && !workPeriodValues.includes(record.note) ? record.note : 'Chưa cập nhật lý do') : record.status === 'present' ? (workPeriodValues.includes(record.note) ? record.note : 'Cả ngày') : '—')}</td>
                </tr>`).join('') || '<tr><td colspan="3" style="padding:28px; text-align:center; color:var(--text-muted);">Tháng này chưa có dữ liệu chấm công.</td></tr>'}</tbody>
            </table>
          </div>`;
      };

      monthInput.addEventListener('change', renderWorkerSheet);
      exportButton.addEventListener('click', () => {
        const records = getMonthRecords();
        if (!records.length) {
          Toast.error('Tháng này chưa có dữ liệu để xuất.');
          return;
        }
        const csvCell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
        const rows = [
          ['Ngày', 'Trạng thái', 'Thời lượng / Lý do vắng'],
          ...records.map(record => [
            record.date,
            statusLabel(record.status),
            record.status === 'absent'
              ? (record.note && !workPeriodValues.includes(record.note) ? record.note : 'Chưa cập nhật lý do')
              : record.status === 'present'
                ? (workPeriodValues.includes(record.note) ? record.note : 'Cả ngày')
                : ''
          ])
        ];
        const blob = new Blob([`\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeName = shortName(worker.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
        link.href = url;
        link.download = `bang-cham-cong-${safeName}-${monthInput.value || defaultMonth}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        Toast.success('Đã xuất bảng chấm công CSV.');
      });
      renderWorkerSheet();
    };

    const bindWorkerControls = (root, parentModal = null) => {
      root.querySelectorAll('.general-worker-status-select').forEach(select => {
        select.addEventListener('change', () => {
          const workerId = select.getAttribute('data-workerid');
          const nextStatus = select.value;
          const currentStatus = select.getAttribute('data-current-status') || 'no_record';
          const state = workerStates.find(item => item.worker.id === workerId);
          select.value = currentStatus;
          if (!state) return;
          if (parentModal) parentModal.close();
          this.openEditAttendanceModal({ ...state.record, status: nextStatus }, () => this.renderGeneralManagement(user));
        });
      });

      root.querySelectorAll('.general-worker-sheet-btn').forEach(button => {
        button.addEventListener('click', () => {
          const workerId = button.getAttribute('data-workerid');
          const worker = workers.find(item => item.id === workerId);
          if (worker) {
            if (parentModal) parentModal.close();
            openWorkerAttendanceSheet(worker);
          }
        });
      });
    };

    container.innerHTML = `
      <section class="fade-in general-management-view">
        <div class="general-management-header">
          <div>
            <h3><i class="fas fa-chart-pie"></i> Quản lý chung</h3>
            <p>Cập nhật lúc ${now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</p>
          </div>
          <div class="general-management-tools">
            <select id="general-project-filter" class="form-select">
              <option value="all">Tất cả công trình</option>
              ${projectSummaries.map(item => `<option value="${item.project.id}">${escapeHtml(item.project.name)}</option>`).join('')}
            </select>
            <button type="button" id="general-refresh-btn" class="btn-primary" title="Làm mới dữ liệu" aria-label="Làm mới dữ liệu"><i class="fas fa-sync-alt"></i></button>
          </div>
        </div>

        <div class="general-stats-grid">
          ${[
            { key: 'projects', label: 'Công trình đang chạy', value: projects.length, icon: 'fa-building', color: 'var(--primary)' },
            { key: 'attention', label: 'Cần chú ý', value: attentionCount, icon: 'fa-exclamation-triangle', color: attentionCount ? 'var(--status-rejected)' : 'var(--status-approved)' },
            { key: 'tasks', label: 'Task chưa xong', value: pendingTasksCount, icon: 'fa-tasks', color: '#60A5FA' },
            { key: 'approvals', label: 'Báo cáo chờ duyệt', value: pendingApprovals, icon: 'fa-file-signature', color: pendingApprovals ? 'var(--status-pending)' : 'var(--text-muted)' }
          ].map(stat => `
            <button type="button" class="general-stat-card" data-stat="${stat.key}" aria-label="Xem chi tiết ${stat.label}" style="--stat-color:${stat.color};">
              <div><span>${stat.label}</span><i class="fas ${stat.icon}"></i></div>
              <strong>${stat.value}</strong>
            </button>`).join('')}
        </div>

        <div class="general-attention-panel ${alerts.length ? '' : 'is-clear'}">
          <div class="general-section-heading">
            <div>
              <span class="general-section-heading__icon"><i class="fas ${alerts.length ? 'fa-bell' : 'fa-check'}"></i></span>
              <div><h4>${alerts.length ? 'Cần xử lý trước' : 'Không có cảnh báo'}</h4><p>${alerts.length ? `${alerts.length} nội dung cần theo dõi` : 'Mọi công trình đang ổn định'}</p></div>
            </div>
            ${alerts.length > 4 ? `<span class="general-attention-more">+${alerts.length - 4} mục khác</span>` : ''}
          </div>
          <div id="general-alert-list" class="general-alert-list">${alertsHtml || '<div class="general-alert-empty"><i class="fas fa-check-circle"></i> Hiện không có nội dung cần xử lý.</div>'}</div>
        </div>

        <div class="general-overview-grid">
          <div class="general-projects-column">
            <div class="general-section-title">
              <h4><i class="fas fa-building"></i> Tình trạng công trình</h4>
              <span>Ưu tiên rủi ro trước</span>
            </div>
            <div id="general-project-list" class="general-project-list">
              ${projectCardsHtml || '<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:28px; border:1px dashed var(--border-color); border-radius:14px;">Không có công trình đang chạy.</div>'}
            </div>
          </div>
        </div>

        <div class="general-activity-panel">
          <div class="general-section-title">
            <h4><i class="fas fa-stream"></i> Hoạt động mới nhất</h4>
            <span>5 cập nhật gần nhất</span>
          </div>
          <div id="general-activity-list">${eventsHtml || '<div class="general-activity-empty">Chưa có hoạt động nào.</div>'}</div>
          ${events.length > visibleEventCount ? `<button type="button" id="general-activity-toggle" class="general-activity-toggle" data-expanded="false"><span>Xem thêm ${Math.min(events.length, 20) - visibleEventCount} hoạt động</span><i class="fas fa-chevron-down"></i></button>` : ''}
        </div>
      </section>`;

    container.querySelectorAll('.general-project-card').forEach(card => {
      card.addEventListener('click', () => {
        const projectId = card.getAttribute('data-projectid');
        if (projectId) this.openProjectDetailsDrawer(projectId, user, () => this.renderGeneralManagement(user));
      });
    });

    container.querySelectorAll('.general-stat-card').forEach(card => {
      card.addEventListener('click', () => openStatDetails(card.getAttribute('data-stat')));
    });

    container.querySelectorAll('.general-alert-item, .general-activity-project').forEach(item => {
      item.addEventListener('click', (event) => {
        event.stopPropagation();
        const projectId = item.getAttribute('data-projectid');
        if (projectId) this.openProjectDetailsDrawer(projectId, user, () => this.renderGeneralManagement(user));
      });
    });

    let activityExpanded = false;
    const filter = document.getElementById('general-project-filter');
    const activityToggle = document.getElementById('general-activity-toggle');
    const applyGeneralVisibility = () => {
      const selected = filter ? filter.value : 'all';
      container.querySelectorAll('.general-project-card, .general-alert-item').forEach(item => {
        const projectId = item.getAttribute('data-projectid') || '';
        item.style.display = selected === 'all' || projectId === selected ? '' : 'none';
      });
      const matchingActivityItems = Array.from(container.querySelectorAll('.general-activity-item')).filter(item => {
        const projectId = item.getAttribute('data-projectid') || '';
        return selected === 'all' || projectId === selected;
      });
      container.querySelectorAll('.general-activity-item').forEach(item => {
        const matchingIndex = matchingActivityItems.indexOf(item);
        item.hidden = matchingIndex < 0 || (!activityExpanded && matchingIndex >= visibleEventCount);
      });
      if (activityToggle) {
        const extraCount = Math.max(0, matchingActivityItems.length - visibleEventCount);
        activityToggle.hidden = extraCount === 0;
        activityToggle.querySelector('span').textContent = activityExpanded
          ? 'Thu gọn hoạt động'
          : `Xem thêm ${extraCount} hoạt động`;
      }
    };

    if (activityToggle) {
      activityToggle.addEventListener('click', () => {
        activityExpanded = !activityExpanded;
        activityToggle.setAttribute('data-expanded', String(activityExpanded));
        activityToggle.querySelector('span').textContent = activityExpanded
          ? 'Thu gọn hoạt động'
          : `Xem thêm ${Math.min(events.length, 20) - visibleEventCount} hoạt động`;
        activityToggle.querySelector('i').className = `fas fa-chevron-${activityExpanded ? 'up' : 'down'}`;
        applyGeneralVisibility();
      });
    }

    if (filter) {
      filter.addEventListener('change', applyGeneralVisibility);
    }

    applyGeneralVisibility();

    const refreshButton = document.getElementById('general-refresh-btn');
    if (refreshButton) {
      refreshButton.addEventListener('click', async () => {
        const icon = refreshButton.querySelector('i');
        icon.classList.add('fa-spin');
        refreshButton.disabled = true;
        const success = await DB.syncWithServer(() => {});
        icon.classList.remove('fa-spin');
        refreshButton.disabled = false;
        if (success) {
          this.renderGeneralManagement(user);
          Toast.success('Đã cập nhật trang Quản lý chung.');
        } else {
          Toast.error('Không thể cập nhật dữ liệu mới nhất.');
        }
      });
    }

    Workflow.mountReportWatch(container, user, () => this.renderGeneralManagement(user));
  },

  // SIMPLE PROGRESS BOARD VIEW (ADMIN & Marketing — no tabs)
  _renderProgressBoardView(user) {
    const body = document.getElementById('app-body-content');
    const roleIcon = user.role === 'manager' ? '💼' : '📢';
    body.innerHTML = `
      <div class="welcome-section fade-in">
        <div class="welcome-user">Chào ${user.name} ${roleIcon}</div>
        <div class="welcome-date">${new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
      </div>
      <div id="manager-tab-content"></div>
    `;
    const oldFab = document.getElementById('manager-add-project-btn');
    if (oldFab) oldFab.remove();
    this.renderProgressBoard(user);
  },

  // PROGRESS BOARD — shared across all management roles

  // Helper to compute live countdown timer badge
  getCountdownBadge(deadlineStr, isCompleted = false) {
    if (isCompleted) {
      return `<span style="font-size:0.68rem; font-weight:700; color:var(--status-approved); background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.25); padding:2px 8px; border-radius:6px; display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-check-circle"></i> Đã hoàn thành</span>`;
    }
    if (!deadlineStr) return '';

    const now = new Date();
    const target = new Date(deadlineStr.includes('T') ? deadlineStr : deadlineStr + 'T23:59:59');
    const diffMs = target - now;

    if (diffMs <= 0) {
      const overdueHoursTotal = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60));
      const overdueDays = Math.floor(overdueHoursTotal / 24);
      const overdueHours = overdueHoursTotal % 24;
      const text = overdueDays > 0 ? `${overdueDays} ngày ${overdueHours}h` : `${overdueHours} giờ`;
      return `<span style="font-size:0.68rem; font-weight:800; color:#EF4444; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.3); padding:2px 8px; border-radius:6px; display:inline-flex; align-items:center; gap:4px; animation:pulse 2s infinite;"><i class="fas fa-exclamation-triangle"></i> Quá hạn ${text}</span>`;
    }

    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const text = days > 0 ? `${days} ngày ${hours}h` : `${hours} giờ`;

    let badgeColor = 'var(--status-approved)';
    let badgeBg = 'rgba(16,185,129,0.1)';
    let badgeBorder = 'rgba(16,185,129,0.25)';
    let icon = 'fa-clock';

    if (days <= 2) {
      badgeColor = '#EF4444';
      badgeBg = 'rgba(239,68,68,0.12)';
      badgeBorder = 'rgba(239,68,68,0.3)';
      icon = 'fa-bolt';
    } else if (days <= 5) {
      badgeColor = 'var(--status-pending)';
      badgeBg = 'rgba(217,119,6,0.12)';
      badgeBorder = 'rgba(217,119,6,0.3)';
      icon = 'fa-hourglass-half';
    }

    return `<span style="font-size:0.68rem; font-weight:700; color:${badgeColor}; background:${badgeBg}; border:1px solid ${badgeBorder}; padding:2px 8px; border-radius:6px; display:inline-flex; align-items:center; gap:4px;"><i class="fas ${icon}"></i> Còn ${text}</span>`;
  },

  formatExpectedDateTime(value) {
    if (!value) return '';
    const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
    if (isNaN(date.getTime())) return value;
    const formattedDate = date.toLocaleDateString('vi-VN');
    return value.includes('T')
      ? `${formattedDate} ${date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
      : formattedDate;
  },

  renderProgressBoard(user) {
    const container = document.getElementById('manager-tab-content');
    if (!container) return;

    const db = DB.load();
    const allProjects = DB.getProjectsForUser(user).filter(p => !DB.isWorkshopProject(p));
    const activeProjects = allProjects.filter(p => !p.isCompleted);
    const completedProjects = allProjects.filter(p => p.isCompleted);
    const workshopBox = this.buildWorkshopBox(db);

    const getShortName = (userId) => {
      const u = db.users.find(x => x.id === userId);
      if (!u) return 'Chưa giao';
      const clean = u.name.replace(/\s*\(.*?\)/g, '').trim();
      return clean.split(' ').pop() || 'Chưa rõ';
    };

    const buildProjectCard = (p) => {
      const isOverdue = new Date(p.deadline) < new Date();
      const scope = p.scope || [];
      const subtasks = p.subtasks || [];

      // Construct a scope list including ALL items across scope, subtasks, and dailyLogs for each room
      const scopeRooms = scope.map(s => s.room.trim());
      const subtaskRooms = subtasks.map(st => {
        const m = st.title ? st.title.match(/^\[([^\]\-]+)\s*-\s*([^\]]+)\]:/) : null;
        return m ? m[1].trim() : '';
      }).filter(Boolean);
      const dailyLogRooms = (p.dailyLogs || []).reduce((rooms, l) => rooms.concat((l.items || []).map(it => it.room ? it.room.trim() : '')), []).filter(Boolean);

      const uniqueRooms = [...new Set([...scopeRooms, ...subtaskRooms, ...dailyLogRooms])];
      const virtualScope = [];

      uniqueRooms.forEach(room => {
        // Check whole room subtasks
        const wholeRoomSubtasks = subtasks.filter(st => st.title && (st.title.startsWith(`[${room} - Cả phòng]:`) || st.title.startsWith(`[${room} - Cả Phòng]:`)));
        if (wholeRoomSubtasks.length > 0) {
          virtualScope.push({ room, item: 'Cả phòng' });
        }

        // Gather items from project.scope for this room
        const scopeItemsInRoom = scope.filter(s => s.room.trim() === room);
        scopeItemsInRoom.forEach(s => {
          let itemName = s.item.trim();
          if (itemName === 'Cả phòng') {
            if (wholeRoomSubtasks.length === 0) {
              itemName = room; // Use room name as item name so scope items without subtasks are fully visible outside!
            } else {
              return; // Already added as wholeRoomSubtasks
            }
          }
          if (!virtualScope.some(v => v.room === room && v.item === itemName)) {
            virtualScope.push({ room, item: itemName });
          }
        });

        // Also gather any specific items from subtasks for this room
        subtasks.forEach(st => {
          const m = st.title ? st.title.match(/^\[([^\]\-]+)\s*-\s*([^\]]+)\]:/) : null;
          if (m && m[1].trim() === room && m[2].trim() !== 'Cả phòng' && m[2].trim() !== 'Cả Phòng') {
            const itemTitle = m[2].trim();
            if (!virtualScope.some(v => v.room === room && v.item === itemTitle)) {
              virtualScope.push({ room, item: itemTitle });
            }
          }
        });

        // Also gather any specific items from dailyLogs for this room
        (p.dailyLogs || []).forEach(l => {
          (l.items || []).forEach(it => {
            if (it.room && it.room.trim() === room && it.item && it.item.trim() !== 'Cả phòng' && it.item.trim() !== 'Cả Phòng') {
              const itemTitle = it.item.trim();
              if (!virtualScope.some(v => v.room === room && v.item === itemTitle)) {
                virtualScope.push({ room, item: itemTitle });
              }
            }
          });
        });

        // Fallback: If room was in uniqueRooms but virtualScope has nothing for it yet, push the room item itself
        if (!virtualScope.some(v => v.room === room)) {
          virtualScope.push({ room, item: room });
        }
      });

      // Map each scope item to its status and its matched subtasks
      const scopeWithSubtasks = virtualScope.map(sc => {
        const matched = subtasks.filter(st => {
          if (!st.title) return false;
          const t = st.title.toLowerCase();
          const room = sc.room.toLowerCase();
          const item = sc.item.toLowerCase();
          if (t.startsWith(`[${room} - ${item}]:`)) return true;
          // Legacy titles without a "[room - item]:" prefix: fall back to item-name match
          if (!/^\[[^\]\-]+\s*-\s*[^\]]+\]:/.test(t)) return t.includes(item);
          return false;
        });
        let status = 'not_started'; // 'not_started' | 'in_progress' | 'done'
        if (matched.length > 0) {
          status = matched.every(st => st.status === 'completed') ? 'done' : 'in_progress';
        }
        return {
          ...sc,
          status,
          subtasks: matched
        };
      });

      const doneItems = scopeWithSubtasks.filter(i => i.status === 'done');
      const pct = scope.length ? Math.round(doneItems.length / scope.length * 100) : 0;

      // Extract active rework tasks to display prominently on the outer card
      const pendingReworks = subtasks.filter(st => st.type === 'rework' && st.status === 'pending');
      const reworkPanelHtml = pendingReworks.length > 0 ? `
        <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.25); border-left: 4px solid var(--status-rejected); border-radius: 12px; padding: 10px 14px; margin: 12px 16px 0 16px; display: flex; flex-direction: column; gap: 6px; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.05);">
          <div style="font-size: 0.76rem; font-weight: 800; color: var(--status-rejected); display: flex; align-items: center; gap: 6px; text-transform: uppercase; letter-spacing: 0.3px;">
            <i class="fas fa-exclamation-triangle"></i> Cảnh báo: Sửa hàng lỗi (${pendingReworks.length})
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${pendingReworks.map(st => {
        const assignedWorker = db.users.find(u => u.id === st.assignedTo);
        const workerName = assignedWorker ? assignedWorker.name : 'Chưa giao';
        const cleanWorker = workerName.replace(/\\s*\\(.*?\\)/g, '').trim().split(' ').pop();
        const taskDesc = st.title.replace(/^\\[[^\\]+\\]:/, '').trim();
        return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.78rem; background:rgba(0,0,0,0.18); border-radius:8px; padding:8px 10px; border:1px solid rgba(239,68,68,0.12);">
                  <div style="flex:1; min-width:0; color:var(--text-primary);">
                    <strong>${taskDesc}</strong>
                    <div style="font-size:0.65rem; color:var(--text-muted); margin-top:2px;">
                      Giao sửa: <strong style="color:var(--primary);">${cleanWorker}</strong>
                    </div>
                  </div>
                  ${(user.role === 'kts' || user.role === 'sales' || user.role === 'manager') ? `
                    <button class="btn-resolve-rework" data-project="${p.id}" data-task="${st.id}" style="background:var(--status-approved); border:none; color:var(--bg-primary); font-size:0.68rem; font-weight:700; padding:4px 8px; border-radius:6px; cursor:pointer; white-space:nowrap; display:flex; align-items:center; gap:3px;">
                      <i class="fas fa-check"></i> Xong
                    </button>
                  ` : ''}
                </div>
              `;
      }).join('')}
          </div>
        </div>
      ` : '';

      // Group all scope items by Room
      const roomsMap = {};
      scopeWithSubtasks.forEach(item => {
        if (!roomsMap[item.room]) roomsMap[item.room] = [];
        roomsMap[item.room].push(item);
      });

      // Build HTML for each room with Accordion (Collapsible)
      const roomsHtml = Object.entries(roomsMap).map(([roomName, items], roomIdx) => {
        const wholeRoomItem = items.find(item => item.item === 'Cả phòng');
        const regularItems = items.filter(item => item.item !== 'Cả phòng');

        const roomSubtasks = items.reduce((tasks, i) => tasks.concat(i.subtasks || []), []);
        const totalRoomSubtasks = roomSubtasks.length;
        const completedRoomSubtasks = roomSubtasks.filter(st => st.status === 'completed').length;
        const isRoomComplete = totalRoomSubtasks > 0 && completedRoomSubtasks === totalRoomSubtasks;

        let wholeRoomBannerHtml = '';
        if (wholeRoomItem && wholeRoomItem.subtasks && wholeRoomItem.subtasks.length > 0) {
          wholeRoomBannerHtml = `
            <div class="whole-room-banner" style="background:var(--bg-primary); border:1px solid var(--border-color); border-left:4px solid var(--primary); border-radius:10px; padding:10px 12px; margin-bottom:10px; display:flex; flex-direction:column; gap:6px;">
              <div style="font-size:0.72rem; font-weight:800; color:var(--primary); text-transform:uppercase; letter-spacing:0.5px; display:flex; align-items:center; gap:6px;">
                <i class="fas fa-tasks"></i> Công Việc Còn Lại (${wholeRoomItem.subtasks.length})
              </div>
              <div style="display:flex; flex-direction:column; gap:4px;">
                ${wholeRoomItem.subtasks.map(st => {
            const isStDone = st.status === 'completed';
            const stIcon = isStDone
              ? '<i class="fas fa-check-circle" style="color:var(--status-approved); font-size:0.8rem;"></i>'
              : '<i class="far fa-circle" style="color:var(--status-pending); font-size:0.8rem;"></i>';
            const assigneeName = getShortName(st.assignedTo);
            const taskDesc = st.title.replace(/^\[[^\\]+\]:/, '').trim();
            let wrTodayWork = '';
            let wrPendingNotes = '';
            let wrExpectedDate = '';
            let wrReporterName = '';
            let wrReportTime = '';
            let wrLogFound = false;

            // Prioritize the newest dailyLog (dailyLogs[0] is newest)
            if (p && p.dailyLogs && p.dailyLogs.length > 0) {
              for (let dlIdx = 0; dlIdx < p.dailyLogs.length; dlIdx++) {
                const dlog = p.dailyLogs[dlIdx];
                if (dlog.approved === false) continue;
                if (dlog.items && dlog.items.length > 0) {
                  const matchedItem = dlog.items.find(it => it.taskId === st.id);
                  if (matchedItem) {
                    wrTodayWork = matchedItem.todayWork || (matchedItem.progress === 100 || isStDone ? 'Đã hoàn thành' : '');
                    wrPendingNotes = matchedItem.pendingNotes || '';
                    wrExpectedDate = matchedItem.expectedCompletionDate || '';
                    wrReporterName = dlog.reporterName || matchedItem.reporterName || '';
                    wrReportTime = dlog.createdAt || dlog.timestamp || matchedItem.reportedAt || dlog.date || '';
                    wrLogFound = true;
                    break;
                  }
                }
              }
            }

            if (!wrLogFound && st.items && st.items[0]) {
              wrTodayWork = st.items[0].todayWork || (isStDone ? 'Đã hoàn thành' : '');
              wrPendingNotes = st.items[0].pendingNotes || '';
              wrExpectedDate = st.items[0].expectedCompletionDate || '';
              wrReporterName = st.items[0].reporterName || '';
              wrReportTime = st.items[0].reportedAt || st.items[0].timestamp || '';
            }

            let wrMetaTimeStr = '';
            if (wrReportTime) {
              const dt = new Date(wrReportTime);
              if (!isNaN(dt.getTime())) {
                const hh = dt.getHours().toString().padStart(2, '0');
                const mm = dt.getMinutes().toString().padStart(2, '0');
                const dd = dt.getDate().toString().padStart(2, '0');
                const mo = (dt.getMonth() + 1).toString().padStart(2, '0');
                if (wrReportTime.includes('T')) {
                  wrMetaTimeStr = `${hh}:${mm} - ${dd}/${mo}`;
                } else {
                  wrMetaTimeStr = `${dd}/${mo}`;
                }
              } else {
                wrMetaTimeStr = wrReportTime;
              }
            }
            const cleanWrReporter = wrReporterName ? wrReporterName.replace(/\s*\(.*?\)/g, '').trim().split(' ').pop() : assigneeName;

            const wrHasDetails = wrTodayWork || wrPendingNotes || wrExpectedDate;

            return `
                      <div class="whole-room-banner-item" style="display:flex; flex-direction:column; gap:4px; background:var(--bg-secondary); border:1px solid var(--border-color); padding:8px 10px; border-radius:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                          <div style="display:flex; align-items:center; gap:6px; flex:1; min-width:0;">
                            ${stIcon}
                            <span style="font-size:0.78rem; font-weight:700; color:var(--text-primary); text-decoration:${isStDone ? 'line-through' : 'none'};">${taskDesc}</span>${Workflow.stageBadge(st)}
                          </div>
                          <span style="font-size:0.7rem; color:var(--primary); font-weight:600; white-space:nowrap; flex-shrink:0;">👤 ${assigneeName}</span>
                        </div>
                        ${wrHasDetails ? `
                          <div style="font-size:0.72rem; margin-top:2px; padding:6px 8px; border-radius:6px; background:var(--bg-secondary); border:1px dashed var(--border-color); display:flex; flex-direction:column; gap:3px; line-height:1.35;">
                            ${wrTodayWork ? `
                              <div style="color:var(--status-approved); display:flex; align-items:flex-start; gap:4px;">
                                <i class="fas fa-check-circle" style="font-size:0.68rem; margin-top:3px; flex-shrink:0;"></i>
                                <span><strong>Đã làm:</strong> ${wrTodayWork}</span>
                              </div>
                            ` : ''}
                            ${!isStDone && wrPendingNotes ? `
                              <div style="color:var(--status-pending); display:flex; align-items:flex-start; gap:4px;">
                                <i class="fas fa-exclamation-triangle" style="font-size:0.68rem; margin-top:3px; flex-shrink:0;"></i>
                                <span><strong>Còn thiếu:</strong> ${wrPendingNotes}</span>
                              </div>
                            ` : ''}
                            ${!isStDone && wrExpectedDate ? `
                              <div style="color:var(--text-muted); font-size:0.68rem; display:flex; align-items:center; gap:4px; margin-top:1px;">
                                <i class="far fa-calendar-alt" style="font-size:0.65rem; flex-shrink:0;"></i>
                                <span>Dự kiến xong: <strong style="color:var(--primary);">${this.formatExpectedDateTime(wrExpectedDate)}</strong> ${this.getCountdownBadge(wrExpectedDate)}</span>
                              </div>
                            ` : ''}
                            ${(cleanWrReporter || wrMetaTimeStr) ? `
                              <div style="font-size:0.65rem; color:var(--text-muted); opacity:0.85; margin-top:2px; padding-top:3px; border-top:1px dashed var(--border-color); display:flex; align-items:center; gap:4px;">
                                <i class="far fa-user-circle" style="color:var(--primary); font-size:0.65rem; flex-shrink:0;"></i>
                                <span>Báo cáo gần nhất: <strong style="color:var(--text-primary); font-weight:700;">${cleanWrReporter}</strong>${wrMetaTimeStr ? ` lúc ${wrMetaTimeStr}` : ''}</span>
                              </div>
                            ` : ''}
                          </div>
                        ` : ''}
                      </div>
                    `;
          }).join('')}
              </div>
            </div>
          `;
        }

        const itemsHtml = regularItems.map(item => {
          let itemBadge = '';
          let borderStyle = 'border: 1px solid var(--border-color);';
          let bgStyle = 'background: rgba(255,255,255,0.015);';

          if (item.status === 'done') {
            itemBadge = `<span style="font-size:0.65rem; font-weight:700; color:var(--status-approved); background:rgba(78,141,124,0.1); border:1px solid rgba(78,141,124,0.2); padding:2px 6px; border-radius:4px;"><i class="fas fa-check"></i> Xong</span>`;
          } else if (item.status === 'in_progress') {
            itemBadge = `<span style="font-size:0.65rem; font-weight:700; color:var(--primary); background:rgba(197,168,128,0.1); border:1px solid rgba(197,168,128,0.2); padding:2px 6px; border-radius:4px;"><i class="fas fa-spinner fa-spin"></i> Đang làm</span>`;
            borderStyle = 'border: 1px solid rgba(245,158,11,0.15);';
            bgStyle = 'background: rgba(245,158,11,0.02);';
          } else {
            itemBadge = `<span style="font-size:0.65rem; font-weight:600; color:var(--text-muted); background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); padding:2px 6px; border-radius:4px;">Chưa có nhiệm vụ</span>`;
          }

          // Build subtask rows
          let subtasksHtml = '';
          if (item.subtasks.length === 0) {
            let unassignedLogHtml = '';
            if (p.dailyLogs && p.dailyLogs.length > 0) {
              for (let dlIdx = 0; dlIdx < p.dailyLogs.length; dlIdx++) {
                const dlog = p.dailyLogs[dlIdx];
                if (dlog.approved === false) continue;
                if (dlog.items && dlog.items.length > 0) {
                  const matchedItem = dlog.items.find(it => it.room === roomName && it.item === item.item);
                  if (matchedItem) {
                    const cleanRep = dlog.reporterName ? dlog.reporterName.replace(/\s*\(.*?\)/g, '').trim().split(' ').pop() : '';
                    let rTimeStr = '';
                    const rTime = dlog.createdAt || dlog.timestamp || matchedItem.reportedAt || dlog.date || '';
                    if (rTime) {
                      const dt = new Date(rTime);
                      if (!isNaN(dt.getTime())) {
                        const hh = dt.getHours().toString().padStart(2, '0');
                        const mm = dt.getMinutes().toString().padStart(2, '0');
                        const dd = dt.getDate().toString().padStart(2, '0');
                        const mo = (dt.getMonth() + 1).toString().padStart(2, '0');
                        rTimeStr = rTime.includes('T') ? `${hh}:${mm} - ${dd}/${mo}` : `${dd}/${mo}`;
                      }
                    }
                    unassignedLogHtml = `
                      <div style="font-size:0.73rem; margin-top:4px; padding:6px 10px; border-radius:8px; background:var(--bg-primary); border:1px dashed var(--border-color); display:flex; flex-direction:column; gap:4px; line-height:1.35;">
                        ${matchedItem.todayWork ? `<div style="color:var(--status-approved); display:flex; align-items:flex-start; gap:5px;"><i class="fas fa-check-circle" style="font-size:0.7rem; margin-top:3px; flex-shrink:0;"></i><span><strong>Đã làm:</strong> ${matchedItem.todayWork}</span></div>` : ''}
                        ${cleanRep || rTimeStr ? `<div style="font-size:0.66rem; color:var(--text-muted); opacity:0.85; margin-top:2px; padding-top:3px; border-top:1px dashed var(--border-color); display:flex; align-items:center; gap:4px;"><i class="far fa-user-circle" style="color:var(--primary); font-size:0.65rem; flex-shrink:0;"></i><span>Báo cáo gần nhất: <strong style="color:var(--text-primary); font-weight:700;">${cleanRep}</strong>${rTimeStr ? ` lúc ${rTimeStr}` : ''}</span></div>` : ''}
                      </div>
                    `;
                    break;
                  }
                }
              }
            }
            subtasksHtml = unassignedLogHtml || `
              <div style="font-size:0.72rem; color:var(--text-muted); padding-left:4px; margin-top:2px; display:flex; align-items:center; gap:4px;">
                <i class="far fa-circle" style="font-size:0.65rem;"></i> Chưa có nhiệm vụ
              </div>
            `;
          } else {
            subtasksHtml = item.subtasks.map(st => {
              const isStDone = st.status === 'completed';
              const stIcon = isStDone
                ? '<i class="fas fa-check-circle" style="color:var(--status-approved); font-size:0.75rem;"></i>'
                : '<i class="far fa-circle" style="color:var(--status-pending); font-size:0.75rem;"></i>';
              const assigneeName = getShortName(st.assignedTo);
              const textDecoration = isStDone ? 'line-through' : 'none';
              const textColor = isStDone ? 'var(--text-muted)' : 'var(--text-primary)';
              const taskDesc = st.title.replace(/^\[[^\\]+\]:/, '').trim();

              // Retrieve latest report details for this task from st.items or dailyLogs
              let todayWork = '';
              let pendingNotes = '';
              let expectedDate = '';
              let reporterName = '';
              let reportTime = '';
              let stLogFound = false;

              // Prioritize the newest dailyLog (dailyLogs[0] is newest)
              if (p && p.dailyLogs && p.dailyLogs.length > 0) {
                for (let dlIdx = 0; dlIdx < p.dailyLogs.length; dlIdx++) {
                  const dlog = p.dailyLogs[dlIdx];
                  if (dlog.approved === false) continue;
                  if (dlog.items && dlog.items.length > 0) {
                    const matchedItem = dlog.items.find(it => it.taskId === st.id);
                    if (matchedItem) {
                      todayWork = matchedItem.todayWork || (matchedItem.progress === 100 || isStDone ? 'Đã hoàn thành' : '');
                      pendingNotes = matchedItem.pendingNotes || '';
                      expectedDate = matchedItem.expectedCompletionDate || '';
                      reporterName = dlog.reporterName || matchedItem.reporterName || '';
                      reportTime = dlog.createdAt || dlog.timestamp || matchedItem.reportedAt || dlog.date || '';
                      stLogFound = true;
                      break;
                    }
                  }
                }
              }

              if (!stLogFound && st.items && st.items[0]) {
                todayWork = st.items[0].todayWork || (isStDone ? 'Đã hoàn thành' : '');
                pendingNotes = st.items[0].pendingNotes || '';
                expectedDate = st.items[0].expectedCompletionDate || '';
                reporterName = st.items[0].reporterName || '';
                reportTime = st.items[0].reportedAt || st.items[0].timestamp || '';
              }

              let metaTimeStr = '';
              if (reportTime) {
                const dt = new Date(reportTime);
                if (!isNaN(dt.getTime())) {
                  const hh = dt.getHours().toString().padStart(2, '0');
                  const mm = dt.getMinutes().toString().padStart(2, '0');
                  const dd = dt.getDate().toString().padStart(2, '0');
                  const mo = (dt.getMonth() + 1).toString().padStart(2, '0');
                  if (reportTime.includes('T')) {
                    metaTimeStr = `${hh}:${mm} - ${dd}/${mo}`;
                  } else {
                    metaTimeStr = `${dd}/${mo}`;
                  }
                } else {
                  metaTimeStr = reportTime;
                }
              }
              const cleanReporter = reporterName ? reporterName.replace(/\s*\(.*?\)/g, '').trim().split(' ').pop() : assigneeName;

              const hasReportDetails = todayWork || pendingNotes || expectedDate;
              const progressDetailsHtml = hasReportDetails ? `
                <div style="font-size:0.73rem; margin-top:4px; padding:6px 10px; border-radius:8px; background:var(--bg-primary); border:1px dashed var(--border-color); display:flex; flex-direction:column; gap:4px; line-height:1.35;">
                  ${todayWork ? `
                    <div style="color:var(--status-approved); display:flex; align-items:flex-start; gap:5px;">
                      <i class="fas fa-check-circle" style="font-size:0.7rem; margin-top:3px; flex-shrink:0;"></i>
                      <span><strong>Đã làm:</strong> ${todayWork}</span>
                    </div>
                  ` : ''}
                  ${!isStDone && pendingNotes ? `
                    <div style="color:var(--status-pending); display:flex; align-items:flex-start; gap:5px;">
                      <i class="fas fa-exclamation-triangle" style="font-size:0.7rem; margin-top:3px; flex-shrink:0;"></i>
                      <span><strong>Còn thiếu:</strong> ${pendingNotes}</span>
                    </div>
                  ` : ''}
                  ${!isStDone && expectedDate ? `
                    <div style="color:var(--text-muted); font-size:0.7rem; display:flex; align-items:center; gap:5px; margin-top:2px;">
                      <i class="far fa-calendar-alt" style="font-size:0.68rem; flex-shrink:0;"></i>
                      <span>Dự kiến xong: <strong style="color:var(--primary);">${this.formatExpectedDateTime(expectedDate)}</strong> ${this.getCountdownBadge(expectedDate)}</span>
                    </div>
                  ` : ''}
                  ${(cleanReporter || metaTimeStr) ? `
                    <div style="font-size:0.66rem; color:var(--text-muted); opacity:0.85; margin-top:2px; padding-top:3px; border-top:1px dashed var(--border-color); display:flex; align-items:center; gap:4px;">
                      <i class="far fa-user-circle" style="color:var(--primary); font-size:0.65rem; flex-shrink:0;"></i>
                      <span>Báo cáo gần nhất: <strong style="color:var(--text-primary); font-weight:700;">${cleanReporter}</strong>${metaTimeStr ? ` lúc ${metaTimeStr}` : ''}</span>
                    </div>
                  ` : ''}
                </div>
              ` : '';

              return `
                <div style="display:flex; flex-direction:column; gap:2px; padding:4px 6px; border-radius:6px; background:var(--bg-secondary); border:1px solid var(--border-color); margin-top:4px;">
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                    <div style="flex:1; min-width:0; display:flex; align-items:center; gap:6px;">
                      <span style="flex-shrink:0; display:inline-flex; align-items:center; justify-content:center;">${stIcon}</span>
                      <span style="font-size:0.75rem; color:${textColor}; text-decoration:${textDecoration}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        ${st.type === 'rework' ? '<span style="color:var(--status-rejected); font-weight:700; text-decoration:none;">[SỬA LỖI]</span> ' : ''}
                        ${st.type === 'small_scope' ? '<span style="color:var(--status-pending); font-weight:700; text-decoration:none;">[PHÁT SINH]</span> ' : ''}
                        ${taskDesc}
                      </span>${Workflow.stageBadge(st)}
                    </div>
                    <span style="font-size:0.66rem; color:${isStDone ? 'var(--text-muted)' : 'var(--primary)'}; font-weight:${isStDone ? 'normal' : '600'}; white-space:nowrap; flex-shrink:0;">
                      👤 ${assigneeName}
                    </span>
                  </div>
                  ${progressDetailsHtml}
                </div>
              `;
            }).join('');
          }

          if (item.status === 'done') {
            return `
              <div class="completed-item-group" style="${bgStyle} ${borderStyle} border-radius:10px; padding:8px 10px; display:flex; flex-direction:column; gap:4px;">
                <div class="btn-toggle-completed-details" style="display:flex; justify-content:space-between; align-items:center; cursor:pointer; user-select:none;">
                  <span style="font-size:0.78rem; font-weight:700; color:var(--text-secondary); display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-cube" style="font-size:0.7rem; color:var(--text-muted); opacity:0.6;"></i>
                    <span style="text-decoration:line-through; opacity:0.7;">${item.item}</span>
                    <i class="fas fa-chevron-down toggle-icon" style="font-size:0.65rem; color:var(--text-muted); transition:transform 0.2s;"></i>
                  </span>
                  ${itemBadge}
                </div>
                <div class="completed-item-subtasks" style="display:none; margin-top:4px; border-top:1px dashed rgba(255,255,255,0.03); padding-top:4px; flex-direction:column; gap:3px;">
                  ${subtasksHtml}
                </div>
              </div>
            `;
          }

          return `
            <div style="${bgStyle} ${borderStyle} border-radius:10px; padding:8px 10px; display:flex; flex-direction:column; gap:4px;">
              <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.03); padding-bottom:4px; margin-bottom:2px;">
                <span style="font-size:0.78rem; font-weight:700; color:var(--text-primary); display:flex; align-items:center; gap:6px;">
                  <i class="fas fa-cube" style="font-size:0.7rem; color:var(--text-muted);"></i> ${item.item}
                </span>
                ${itemBadge}
              </div>
              <div style="display:flex; flex-direction:column; gap:3px;">
                ${subtasksHtml}
              </div>
            </div>
          `;
        }).join('');

        const isDefaultExpanded = roomIdx === 0;

        return `
          <div class="progress-room-accordion" style="margin-bottom:10px; border:1px solid var(--border-color); border-radius:12px; overflow:hidden; background:rgba(0,0,0,0.12);">
            <!-- Accordion Header -->
            <div class="progress-room-header" style="padding:10px 14px; background:rgba(255,255,255,0.03); cursor:pointer; user-select:none; display:flex; justify-content:space-between; align-items:center; transition:background var(--transition-fast);">
              <div style="font-size:0.82rem; font-weight:700; color:var(--text-primary); display:flex; align-items:center; gap:8px;">
                <i class="fas fa-folder-open" style="color:var(--primary); font-size:0.85rem;"></i>
                <span>${roomName}</span>
                <span style="font-size:0.7rem; font-weight:normal; color:var(--text-muted); opacity:0.8;">(${regularItems.length > 0 ? regularItems.length : (wholeRoomItem && wholeRoomItem.subtasks ? wholeRoomItem.subtasks.length : 0)} hạng mục)</span>
              </div>
              <div style="display:flex; align-items:center; gap:10px;">
                ${totalRoomSubtasks > 0 ? `
                  <span style="font-size:0.7rem; font-weight:700; color:${isRoomComplete ? 'var(--status-approved)' : 'var(--primary)'}; background:${isRoomComplete ? 'rgba(78,141,124,0.12)' : 'rgba(197,168,128,0.12)'}; padding:2px 8px; border-radius:10px; border:1px solid ${isRoomComplete ? 'rgba(78,141,124,0.25)' : 'rgba(197,168,128,0.25)'};">
                    ${completedRoomSubtasks}/${totalRoomSubtasks} xong
                  </span>
                ` : ''}
                <i class="fas fa-chevron-down room-toggle-icon" style="font-size:0.7rem; color:var(--text-muted); transition:transform 0.25s; transform:${isDefaultExpanded ? 'rotate(180deg)' : 'rotate(0deg)'};"></i>
              </div>
            </div>

            <!-- Accordion Body -->
            <div class="progress-room-body" style="padding:12px; display:${isDefaultExpanded ? 'block' : 'none'}; border-top:1px solid rgba(255,255,255,0.04);">
              ${wholeRoomBannerHtml}
              ${regularItems.length > 0 ? `
                <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap:8px;">
                  ${itemsHtml}
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="fade-in progress-project-card" data-project="${p.id}" style="background:var(--bg-secondary); border:1px solid ${isOverdue ? 'rgba(201,91,91,0.35)' : 'var(--border-color)'}; border-radius:16px; overflow:hidden; box-shadow:var(--shadow-sm); cursor:pointer; transition:transform var(--transition-fast), box-shadow var(--transition-fast);">

          <!-- Header -->
          <div style="padding:13px 16px; background:rgba(255,255,255,0.02); border-bottom:1px solid var(--border-color);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div style="flex:1; min-width:0;">
                <div style="font-family:var(--font-title); font-size:0.95rem; font-weight:700; color:var(--text-primary); margin-bottom:3px; word-break:break-word; line-height:1.3;">${p.name}</div>
                <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-top:3px; font-size:0.72rem; color:var(--text-secondary);">
                  ${this.canPostponeDeadline(user, p)
                    ? `<button type="button" class="btn-postpone-deadline deadline-chip" data-project="${p.id}" title="Bấm để dời hạn">Hạn bàn giao: <strong>${p.deadline}</strong> <i class="fas fa-pen"></i></button>`
                    : `<span>Hạn bàn giao: <strong>${p.deadline}</strong></span>`}
                  ${this.getCountdownBadge(p.deadline, p.isCompleted)}
                  ${this.deadlineChangesBadge(p)}
                  ${p.isRework ? '<span style="color:var(--status-rejected); font-weight:700;">[LỖI]</span>' : ''}
                  ${p.isSmallScope ? '<span style="color:var(--status-pending); font-weight:700;">[PHÁT SINH]</span>' : ''}
                </div>
                ${Workflow.projectInfoHtml(p)}
              </div>
              <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:0.7rem; color:var(--text-muted); margin-bottom:4px; text-align:right;">${doneItems.length}/${scope.length || '?'} xong</div>
                <div style="background:rgba(255,255,255,0.06); height:6px; border-radius:3px; width:72px; overflow:hidden;">
                  <div style="width:${pct}%; background:${pct === 100 ? 'var(--status-approved)' : 'var(--primary)'}; height:6px; border-radius:3px;"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Rework Panel -->
          ${reworkPanelHtml}

          <!-- Rooms and Items list with Subtasks nested -->
          <div style="padding:12px 16px;">
            ${roomsHtml || `<div style="text-align:center; padding:12px; font-size:0.75rem; color:var(--text-muted); font-style:italic;">Chưa thiết lập hạng mục nào.</div>`}
          </div>

          <!-- Actions footer -->
          ${['manager', 'kts', 'sales', 'marketing'].includes(user.role) ? `
            <div style="padding:8px 14px; border-top:1px solid rgba(255,255,255,0.04); display:flex; justify-content:flex-end; gap:6px; background:rgba(0,0,0,0.08);">

              ${(user.role === 'kts' || user.role === 'manager') ? `
                <button class="btn-board-assign-task" data-project="${p.id}" style="background:linear-gradient(135deg, var(--primary), #9E815B); color:var(--bg-primary); border:none; font-size:0.72rem; padding:5px 10px; border-radius:7px; cursor:pointer; font-weight:700; display:flex; align-items:center; gap:4px;">
                  <i class="fas fa-plus"></i> Giao việc
                </button>
              ` : ''}
              ${(user.role === 'sales' || user.role === 'manager') ? `
                <button class="btn-board-edit-project" data-project="${p.id}" style="background:rgba(255,255,255,0.05); border:1px solid var(--border-color); color:var(--primary); font-size:0.72rem; padding:5px 10px; border-radius:7px; cursor:pointer; display:flex; align-items:center; gap:4px;">
                  <i class="fas fa-edit"></i> Sửa
                </button>
                <button class="btn-board-delete-project" data-project="${p.id}" style="background:none; border:1px solid rgba(255,255,255,0.06); color:var(--status-rejected); font-size:0.72rem; padding:5px 10px; border-radius:7px; cursor:pointer;">
                  <i class="fas fa-trash-alt"></i>
                </button>
                <button class="btn-board-complete-project" data-project="${p.id}" style="background:linear-gradient(135deg, #10B981, #047857); color:white; border:none; font-size:0.72rem; padding:5px 10px; border-radius:7px; cursor:pointer; font-weight:700; display:flex; align-items:center; gap:4px;">
                  <i class="fas fa-archive"></i> Lưu trữ
                </button>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    };

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:14px; padding-bottom:80px;">
        ${workshopBox}
        ${activeProjects.length > 0
        ? activeProjects.map(p => buildProjectCard(p)).join('')
        : `<div style="text-align:center; padding:32px; color:var(--text-muted); background:var(--bg-secondary); border-radius:16px; border:1px solid var(--border-color);">
              <i class="fas fa-folder-open" style="font-size:2rem; margin-bottom:8px; display:block;"></i>
              <p>Không có công trình đang thi công.</p>
            </div>`
      }
        ${completedProjects.length > 0 ? `
          <div style="border-top:1px solid var(--border-color); padding-top:14px;">
            <h5 style="font-family:var(--font-title); font-size:0.82rem; color:var(--text-muted); margin-bottom:8px;">
              <i class="fas fa-archive"></i> Đã bàn giao (${completedProjects.length} công trình)
            </h5>
            <div style="display:flex; flex-direction:column; gap:4px;">
              ${completedProjects.map(p => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:rgba(255,255,255,0.015); border:1px solid rgba(255,255,255,0.04); border-radius:8px; font-size:0.75rem; color:var(--text-muted);">
                  <span><i class="fas fa-check-circle" style="color:var(--status-approved);"></i> ${p.name}</span>
                  <span style="flex-shrink:0;">${p.completedAt ? new Date(p.completedAt).toLocaleDateString('vi-VN') : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // Bind room accordion header expand/collapse
    container.querySelectorAll('.progress-room-header').forEach(header => {
      header.addEventListener('click', (e) => {
        const accordion = header.closest('.progress-room-accordion');
        const body = accordion.querySelector('.progress-room-body');
        const icon = header.querySelector('.room-toggle-icon');
        if (body.style.display === 'none') {
          body.style.display = 'block';
          icon.style.transform = 'rotate(180deg)';
        } else {
          body.style.display = 'none';
          icon.style.transform = 'rotate(0deg)';
        }
      });
    });

    // Bind completed items toggle expand/collapse
    container.querySelectorAll('.btn-toggle-completed-details').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const group = btn.closest('.completed-item-group');
        const subtasksDiv = group.querySelector('.completed-item-subtasks');
        const icon = group.querySelector('.toggle-icon');
        if (subtasksDiv.style.display === 'none') {
          subtasksDiv.style.display = 'flex';
          icon.style.transform = 'rotate(180deg)';
        } else {
          subtasksDiv.style.display = 'none';
          icon.style.transform = 'rotate(0deg)';
        }
      });
    });

    // Bind Resolve Rework buttons
    container.querySelectorAll('.btn-resolve-rework').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute('data-project');
        const tid = btn.getAttribute('data-task');
        if (confirm('Xác nhận đã sửa xong lỗi này?')) {
          try {
            await DB.completeSubtask(pid, tid, user.id);
          } catch (err) {
            Toast.error(DB.saveError(err, 'Chưa lưu được trạng thái sửa lỗi').message);
            return;
          }
          Toast.success('Đã xác nhận sửa xong lỗi.');
          this.renderProgressBoard(user);
        }
      });
    });

    // Bind KTS buttons
    container.querySelectorAll('.btn-board-assign-task').forEach(btn => {
      btn.addEventListener('click', () => {
        const projectId = btn.getAttribute('data-project');
        // Trial: every "giao việc" button opens the same quick-assign form.
        Workflow.openQuickAssign(user, { projectId }, () => this.renderProgressBoard(user));
        if (projectId) return;
        const dispatchBtn = document.getElementById('tab-dispatch-btn');
        // Tasks are now given out from "Điều Phối Thợ"; fall back to the old dialog without it.
        if (!dispatchBtn) { this.openAssignTaskModal(projectId, user, () => this.renderProgressBoard(user)); return; }
        this.openDispatchWorkerPicker(projectId, worker => {
          DispatchView.pendingAssign = { projectId, workerId: worker.id };
          dispatchBtn.click();
        });
      });
    });
    // Bind card click on empty space to open project details drawer
    container.querySelectorAll('.progress-project-card').forEach(card => {
      card.addEventListener('click', (e) => {
        // Stop if clicking on interactive controls or accordion header
        if (e.target.closest('button, .progress-room-header, .btn-resolve-rework, input, select, a, .room-toggle-icon')) {
          return;
        }
        const pid = card.getAttribute('data-project');
        if (pid) {
          this.openProjectDetailsDrawer(pid, user, () => this.renderProgressBoard(user));
        }
      });
    });

    container.querySelectorAll('.btn-postpone-deadline').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openPostponeDeadlineModal(btn.getAttribute('data-project'), user, () => this.renderProgressBoard(user));
      });
    });

    // Bind Sales buttons
    container.querySelectorAll('.btn-board-edit-project').forEach(btn => {
      btn.addEventListener('click', () => {
        this.openEditProjectModal(btn.getAttribute('data-project'), user, () => this.renderProgressBoard(user));
      });
    });
    container.querySelectorAll('.btn-board-delete-project').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-project');
        if (confirm('Xác nhận xóa công trình này? Hành động không thể hoàn tác.')) {
          DB.deleteProject(pid, user.id);
          Toast.success('Đã xóa công trình.');
          this.renderProgressBoard(user);
        }
      });
    });
    container.querySelectorAll('.btn-board-complete-project').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-project');
        if (confirm('Lưu trữ công trình này? Công trình sẽ chuyển sang Kho Bàn Giao.')) {
          btn.disabled = true;
          await DB.completeProject(pid, user.id);
          Toast.success('Công trình đã được lưu vào kho bàn giao.');
          this.renderProgressBoard(user);
        }
      });
    });
  },
  getJournalDate(value = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(value);
    const fields = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${fields.year}-${fields.month}-${fields.day}`;
  },

  getJournalRows(log, project) {
    const items = Array.isArray(log.items) && log.items.length ? log.items : [null];
    return items.map(item => {
      const task = item?.taskId && project.subtasks?.find(t => t.id === item.taskId);
      const done = item && (item.isCompleted === true || item.isCompleted === 'true' || Number(item.progress) === 100);
      // A linked task is not an old version of the room/category in this report.
      // Only show handover text from an actually earlier approved report of this task.
      const previousLog = item?.taskId ? (project.dailyLogs || []).filter(candidate => {
        if (candidate.id === log.id || candidate.approved === false || !candidate.items?.some(it => it.taskId === item.taskId)) return false;
        if (candidate.date < log.date) return true;
        if (candidate.date !== log.date) return false;
        const before = Date.parse(candidate.createdAt || candidate.timestamp);
        const current = Date.parse(log.createdAt || log.timestamp);
        return Number.isFinite(before) && Number.isFinite(current) && before < current;
      }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) ||
        (Date.parse(b.createdAt || b.timestamp) || 0) - (Date.parse(a.createdAt || a.timestamp) || 0))[0] : null;
      const previousItem = previousLog?.items.find(it => it.taskId === item.taskId);
      const previousDone = previousItem && (previousItem.isCompleted === true || previousItem.isCompleted === 'true' || Number(previousItem.progress) === 100);
      return {
        date: log.date || '', project: project.name || '', reporter: log.reporterName || 'Chưa rõ nhân sự',
        room: [item?.room, item?.item && !this.isWholeRoomItem(item.item) ? item.item : ''].filter(Boolean).join(' · '),
        task: (item?.taskTitle || item?.title || task?.title || '').replace(/^\s*\[.*?\]:\s*/, '') || 'Báo cáo công việc',
        previousRemaining: previousItem && !previousDone ? previousItem.pendingNotes || '' : '',
        previousDate: previousLog?.date || '',
        previousReporter: previousLog?.reporterName || '',
        work: item ? item.todayWork || '' : this.formatReportNote(log.note),
        status: item ? done ? 'Xong' : 'Chưa xong' : 'Chưa ghi trạng thái',
        remaining: item && !done ? item.pendingNotes || '' : ''
      };
    });
  },

  // 7.1 Daily journal shared by manager, engineering, sales and marketing.
  renderManagerLogs(user) {
    const container = document.getElementById('manager-tab-content');
    const prior = container.querySelector('.manager-journal');
    const retained = prior?.dataset.user === user.id ? {
      reporter: container.querySelector('#filter-log-reporter').value,
      project: container.querySelector('#filter-log-project').value,
      date: container.querySelector('#filter-log-date').value,
      status: container.querySelector('#filter-log-status').value,
      followToday: prior.dataset.followToday !== 'false'
    } : null;
    const today = this.getJournalDate();
    const projects = DB.getProjects();
    const users = DB.load().users;
    const escape = value => this.escapeWorkerText(value);
    let allLogs = projects.flatMap(project => (project.dailyLogs || [])
      .filter(log => log.approved !== false).map(log => ({ log, project })));
    allLogs.sort((a, b) => String(b.log.date || '').localeCompare(String(a.log.date || '')) ||
      String(b.log.createdAt || b.log.timestamp || '').localeCompare(String(a.log.createdAt || a.log.timestamp || '')));
    const canDelete = ['manager', 'kts', 'sales'].includes(user.role);
    container.innerHTML = `
      <section class="manager-journal" data-user="${escape(user.id)}" data-follow-today="${retained?.followToday !== false}">
        <div class="journal-heading"><div><h2>Nhật ký báo cáo</h2><p>Xem công việc đã làm và phần còn lại theo từng công trình.</p></div></div>
        <div class="journal-filters">
          <div class="journal-date-filter"><label for="filter-log-date">Ngày báo cáo</label><div><input type="date" id="filter-log-date" class="form-input"><button type="button" id="journal-today">Hôm nay</button></div></div>
          <div><label for="filter-log-project">Công trình</label><select id="filter-log-project" class="form-select"><option value="all">Tất cả công trình</option>${projects.map(p => `<option value="${escape(p.id)}">${escape(p.name)}</option>`).join('')}</select></div>
          <div><label for="filter-log-reporter">Nhân sự</label><select id="filter-log-reporter" class="form-select"><option value="all">Tất cả nhân sự</option>${users.map(w => `<option value="${escape(w.id)}">${escape(w.name)}</option>`).join('')}</select></div>
          <div><label for="filter-log-status">Tiến độ báo cáo</label><select id="filter-log-status" class="form-select"><option value="all">Tất cả tiến độ</option><option value="on_track">Đúng tiến độ</option><option value="delayed">Bị chậm</option></select></div>
        </div>
        <div class="journal-overview" id="journal-overview" aria-live="polite"></div>
        <div id="filtered-logs-list" class="journal-project-list"></div>
      </section>`;
    const section = container.querySelector('.manager-journal');
    const reporterSelect = container.querySelector('#filter-log-reporter');
    const projectSelect = container.querySelector('#filter-log-project');
    const dateInput = container.querySelector('#filter-log-date');
    const statusSelect = container.querySelector('#filter-log-status');
    dateInput.value = retained && !retained.followToday ? retained.date : today;
    if (retained) {
      for (const [select, value] of [[reporterSelect, retained.reporter], [projectSelect, retained.project], [statusSelect, retained.status]]) {
        select.value = Array.from(select.options).some(o => o.value === value) ? value : 'all';
      }
    }
    const filterAndRender = () => {
      const filtered = allLogs.filter(({ log, project }) =>
        (reporterSelect.value === 'all' || log.reporterId === reporterSelect.value) &&
        (projectSelect.value === 'all' || project.id === projectSelect.value) &&
        (!dateInput.value || log.date === dateInput.value) &&
        (statusSelect.value === 'all' || log.status === statusSelect.value));
      const groups = new Map();
      filtered.forEach((entry, index) => {
        if (!groups.has(entry.project.id)) groups.set(entry.project.id, { project: entry.project, entries: [] });
        groups.get(entry.project.id).entries.push({ ...entry, index });
      });
      const dayLabel = dateInput.value ? dateInput.value.split('-').reverse().join('/') : 'Tất cả ngày';
      container.querySelector('#journal-overview').textContent = `${dayLabel} · ${filtered.length} báo cáo · ${groups.size} công trình · ${new Set(filtered.map(e => e.log.reporterId || e.log.reporterName)).size} nhân sự`;
      const list = container.querySelector('#filtered-logs-list');
      list.innerHTML = Array.from(groups.values()).map(({ project, entries }) => `
        <section class="journal-project"><header><span>Công trình · ${entries.length} báo cáo</span><h3>${escape(project.name)}</h3></header>
          ${entries.map(({ log, index }) => {
            const stamp = log.createdAt || log.timestamp;
            const time = stamp && !Number.isNaN(Date.parse(stamp)) ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format(new Date(stamp)) : '';
            return `<article class="manager-log-card journal-report" data-log-id="${escape(log.id)}">
              <div class="journal-report-heading"><div><strong>${escape(log.reporterName || 'Chưa rõ nhân sự')}</strong><p>${escape(log.date?.split('-').reverse().join('/') || '')}${time ? ` · ${time}` : ''} · ${(log.photos || []).length} ảnh</p></div>
                <div class="journal-report-actions"><button type="button" data-view-log="${index}">Chi tiết</button>${canDelete ? `<button type="button" class="btn-delete-log-from-tab" data-delete-log="${index}">Xóa</button>` : ''}</div></div>
              ${this.getJournalRows(log, project).map(row => `<div class="journal-item">
                <div class="journal-current-task"><div class="journal-item-heading"><label>Nhiệm vụ</label><span class="${row.status === 'Xong' ? 'is-done' : ''}">${escape(row.status)}</span></div><h4>${escape(row.task)}</h4></div>
                ${row.room ? `<p class="journal-report-scope"><strong>Phòng / Hạng mục:</strong> ${escape(row.room)}</p>` : ''}
                ${row.previousRemaining ? `<div class="journal-previous-report"><label>Còn lại từ lần trước · ${escape(row.previousDate.split('-').reverse().join('/'))}</label><p>${escape(row.previousRemaining)}</p>${row.previousReporter ? `<small>${escape(row.previousReporter)}</small>` : ''}</div>` : ''}
                <div class="journal-work-columns"><div class="journal-done-work"><label>Đã làm gì</label><p>${escape(row.work || 'Chưa ghi nội dung')}</p></div>${row.status !== 'Xong' ? `<div class="journal-remaining-work"><label>Còn lại / Cần xử lý</label><p>${escape(row.remaining || (row.status === 'Chưa xong' ? 'Chưa ghi phần việc còn lại' : 'Chưa ghi trạng thái'))}</p></div>` : ''}</div>
              </div>`).join('')}
            </article>`;
          }).join('')}
        </section>`).join('') || '<div class="worker-task-empty">Không có báo cáo đã duyệt khớp với bộ lọc. Có thể chọn ngày khác để xem nhật ký cũ.</div>';
      list.querySelectorAll('[data-view-log]').forEach(btn => btn.addEventListener('click', () => {
        const entry = filtered[Number(btn.dataset.viewLog)];
        this.openLogDetailModal(entry.log, entry.project);
      }));
      list.querySelectorAll('[data-delete-log]').forEach(btn => btn.addEventListener('click', () => {
        const entry = filtered[Number(btn.dataset.deleteLog)];
        if (!confirm('Bạn có chắc chắn muốn XÓA BÁO CÁO này khỏi hệ thống?\nHành động này không thể khôi phục!')) return;
        if (!DB.deleteDailyLog(entry.project.id, entry.log.id, user.id)) return;
        allLogs = allLogs.filter(e => e.project.id !== entry.project.id || e.log.id !== entry.log.id);
        Toast.success('Đã xóa báo cáo.');
        filterAndRender();
      }));
    };
    reporterSelect.addEventListener('change', filterAndRender);
    projectSelect.addEventListener('change', filterAndRender);
    statusSelect.addEventListener('change', filterAndRender);
    dateInput.addEventListener('change', () => { section.dataset.followToday = String(dateInput.value === this.getJournalDate()); filterAndRender(); });
    container.querySelector('#journal-today').addEventListener('click', () => { dateInput.value = this.getJournalDate(); section.dataset.followToday = 'true'; filterAndRender(); });
    filterAndRender();
  },

  // 7.2 RENDER ATTENDANCE SHEET AND MANAGEMENT (MANAGER TAB)
  renderManagerAttendance(user) {
    const container = document.getElementById('manager-tab-content');

    // Default selected date is today
    let selectedDate = new Date().toISOString().split('T')[0];

    const renderSheet = () => {
      const records = DB.getAttendance(selectedDate);
      const presentCount = records.filter(r => r.status === 'present').length;
      const absentCount = records.filter(r => r.status === 'absent').length;

      container.innerHTML = `
        <div class="fade-in" style="display:flex; flex-direction:column; gap:20px;">
          <!-- Date filter -->
          <div style="background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:16px; padding:16px; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <label class="form-label" style="font-size:0.75rem; margin-bottom:4px;">Chọn Ngày Điểm Danh</label>
              <input type="date" id="attendance-sheet-date" class="form-input" value="${selectedDate}" style="padding-left:14px; width:160px; font-size:0.85rem; padding:8px 12px; height:40px;">
            </div>
            <div style="text-align:right;">
              <span class="status-badge approved" style="font-weight:700;"><i class="fas fa-check-circle"></i> Đi làm: ${presentCount}</span>
              <span class="status-badge rejected" style="font-weight:700; margin-left:6px;"><i class="fas fa-times-circle"></i> Vắng: ${absentCount}</span>
            </div>
          </div>

          <!-- Attendance list -->
          <div class="report-list">
            ${records.map(r => {
        const roleDisplay = r.userRole === 'lead_worker' ? 'Thợ chính' : r.userRole === 'assistant_worker' ? 'Thợ phụ' : r.userRole === 'kts' ? 'Thiết kế' : r.userRole === 'sales' ? 'Sale' : 'Marketing';
        let badgeHtml = '';
        if (r.status === 'present') {
          const workPeriod = ['Cả ngày', 'Buổi sáng', 'Buổi chiều'].includes(r.note) ? r.note : 'Cả ngày';
          badgeHtml = `<span class="status-badge approved" style="font-weight:700; font-size:0.7rem;"><i class="fas fa-check"></i> Đi làm • ${workPeriod}</span>`;
        } else if (r.status === 'absent') {
          badgeHtml = `<span class="status-badge rejected" style="font-weight:700; font-size:0.7rem;"><i class="fas fa-ban"></i> Vắng mặt</span>`;
        } else {
          badgeHtml = `<span class="status-badge pending" style="background-color:rgba(255,255,255,0.05); color:var(--text-muted); font-weight:600; font-size:0.7rem;"><i class="fas fa-question-circle"></i> Chưa chấm công</span>`;
        }

        let assignInfoHtml = '';
        if (r.status === 'present') {
          const workPeriod = ['Cả ngày', 'Buổi sáng', 'Buổi chiều'].includes(r.note) ? r.note : 'Cả ngày';
          assignInfoHtml = `
            <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:4px; display:flex; flex-direction:column; gap:2px; background:rgba(255,255,255,0.02); padding:6px 10px; border-radius:8px; border:1px dashed var(--border-color); text-align: left;">
              <span>Thời lượng: <strong style="color:var(--primary);">${workPeriod}</strong></span>
            </div>
          `;
        } else if (r.status === 'absent') {
          const absenceReason = r.note && !['Cả ngày', 'Buổi sáng', 'Buổi chiều'].includes(r.note) ? r.note : 'Chưa cập nhật lý do';
          assignInfoHtml = `<div style="font-size:0.75rem; color:var(--status-rejected); margin-top:4px; font-style:italic;">"${absenceReason}"</div>`;
        }

        return `
                <div style="background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:20px; padding:16px; display:flex; justify-content:space-between; align-items:center;">
                  <div style="display:flex; align-items:center; gap:12px;">
                    <img src="${r.userAvatar}" style="width:40px; height:40px; border-radius:50%; object-fit:cover; border:1px solid var(--border-color);">
                    <div>
                      <strong style="font-size:0.85rem; color:var(--text-primary);">${r.userName}</strong>
                      <div style="font-size:0.7rem; color:var(--text-muted);">${roleDisplay}</div>
                      ${assignInfoHtml}
                    </div>
                  </div>
                  <div style="text-align:right; display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
                    ${badgeHtml}
                    <button class="btn-edit-attendance" data-user="${r.userId}" style="background:none; border:1px solid var(--border-color); color:var(--text-secondary); border-radius:6px; padding:2px 8px; font-size:0.75rem; cursor:pointer;">
                      <i class="fas fa-edit"></i> Sửa
                    </button>
                  </div>
                </div>
              `;
      }).join('')}
          </div>
        </div>
      `;

      // Date change listener
      document.getElementById('attendance-sheet-date').addEventListener('change', (e) => {
        selectedDate = e.target.value;
        renderSheet();
      });

      // Edit attendance listener
      container.querySelectorAll('.btn-edit-attendance').forEach(btn => {
        btn.addEventListener('click', () => {
          const wId = btn.getAttribute('data-user');
          const record = records.find(rec => rec.userId === wId);
          if (record) {
            this.openEditAttendanceModal(record, () => {
              renderSheet();
            });
          }
        });
      });
    };

    renderSheet();
  },

  // 7.3 OPEN ATTENDANCE EDIT MODAL DIALOG (FOR MANAGER)
  openEditAttendanceModal(record, onSaved) {
    const workPeriodValues = ['Cả ngày', 'Buổi sáng', 'Buổi chiều'];
    const currentWorkPeriod = workPeriodValues.includes(record.note) ? record.note : 'Cả ngày';
    const existingAbsenceReason = record.status === 'absent' && record.note && !workPeriodValues.includes(record.note) ? record.note : '';

    const html = `
      <form id="edit-attendance-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Nhân sự: <strong>${record.userName}</strong></label>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:-4px;">Ngày điều chỉnh: ${record.date}</div>
        </div>

        <div>
          <label class="form-label">Trạng thái chấm công</label>
          <select id="edit-att-status" class="form-select" required style="height:auto;">
            <option value="present" ${record.status === 'present' ? 'selected' : ''}>Đi làm ✅</option>
            <option value="absent" ${record.status === 'absent' ? 'selected' : ''}>Vắng mặt ❌</option>
            <option value="no_record" ${record.status === 'no_record' ? 'selected' : ''}>Chưa chấm công ⏱️</option>
          </select>
        </div>

        <div id="edit-att-time-box">
          <label class="form-label">Thời lượng làm việc</label>
          <select id="edit-att-work-period" class="form-select" style="height:auto;">
            <option value="Cả ngày" ${currentWorkPeriod === 'Cả ngày' ? 'selected' : ''}>Cả ngày</option>
            <option value="Buổi sáng" ${currentWorkPeriod === 'Buổi sáng' ? 'selected' : ''}>Buổi sáng</option>
            <option value="Buổi chiều" ${currentWorkPeriod === 'Buổi chiều' ? 'selected' : ''}>Buổi chiều</option>
          </select>
        </div>

        <div id="edit-att-note-box">
          <label class="form-label">Lý do vắng</label>
          <textarea id="edit-att-note" class="form-textarea" placeholder="Nhập lý do vắng mặt...">${existingAbsenceReason}</textarea>
          <div id="edit-att-note-help" style="font-size:.68rem; color:var(--status-rejected); margin-top:5px;">Bắt buộc nhập lý do khi chọn Vắng mặt.</div>
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px;">Lưu Thay Đổi</button>
      </form>
    `;

    const modal = Modal.create('Điều Chỉnh Chấm Công', html);

    // Show only the field needed for the selected attendance status.
    const statusSelect = document.getElementById('edit-att-status');
    const timeBox = document.getElementById('edit-att-time-box');
    const noteBox = document.getElementById('edit-att-note-box');
    const noteInput = document.getElementById('edit-att-note');
    const updateAttendanceFields = () => {
      timeBox.style.display = statusSelect.value === 'present' ? 'block' : 'none';
      noteBox.style.display = statusSelect.value === 'absent' ? 'block' : 'none';
      noteInput.required = statusSelect.value === 'absent';
    };
    statusSelect.addEventListener('change', updateAttendanceFields);

    // Initial check
    updateAttendanceFields();

    document.getElementById('edit-attendance-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const status = statusSelect.value;
      const note = status === 'present'
        ? document.getElementById('edit-att-work-period').value
        : status === 'absent' ? noteInput.value.trim() : '';

      DB.updateAttendance(record.userId, record.date, status, '', note, '', '', '', false);
      Toast.success('Đã lưu thay đổi chấm công!');
      modal.close();
      onSaved();
    });
  },

  // 8.1 RENDER COMPLETED PROJECTS ARCHIVE FOR MANAGER
  renderManagerCompleted(user) {
    const container = document.getElementById('manager-tab-content');
    const completedProjects = DB.getProjects().filter(p => p.isCompleted);

    const headerHtml = `
      <div style="background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:16px; padding:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <h4 style="font-family:var(--font-title); font-size:0.95rem; font-weight:600;"><i class="fas fa-archive"></i> Kho Lưu Trữ Công Trình (${completedProjects.length})</h4>
          <p style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">Nơi lưu giữ thông tin các dự án nội thất đã bàn giao cho khách hàng.</p>
        </div>
        ${['manager', 'sales'].includes(user.role) ? `
          <div>
            <button id="btn-import-project-backup" class="btn-primary" style="padding:8px 12px; font-size:0.78rem; font-weight:700; height:auto; background:linear-gradient(135deg, var(--primary), #9E815B); display:flex; align-items:center; gap:6px; border:none; cursor:pointer; border-radius:8px;">
              <i class="fas fa-file-upload"></i> Khôi phục công trình (.json)
            </button>
            <input type="file" id="import-project-file-input" accept=".json" style="display:none;">
          </div>
        ` : ''}
      </div>
    `;

    if (completedProjects.length === 0) {
      container.innerHTML = `
        <div class="fade-in" style="display:flex; flex-direction:column;">
          ${headerHtml}
          <div style="text-align:center; padding: 40px 20px; color:var(--text-muted); background-color:var(--bg-secondary); border-radius:20px; border:1px solid var(--border-color); margin-top:20px;">
            <i class="fas fa-archive" style="font-size:2.5rem; margin-bottom:12px; color:var(--primary);"></i>
            <h4 style="font-family:var(--font-title); color:var(--text-primary); margin-bottom:8px; font-weight:600;">Chưa Có Công Trình Hoàn Thành</h4>
            <p style="font-size:0.8rem; line-height:1.4;">Các công trình hoàn thành bước 9 và được sếp phê duyệt đóng hồ sơ bàn giao sẽ xuất hiện tại đây.</p>
          </div>
        </div>
      `;
      this.bindImportBackupListener(user);
      return;
    }

    container.innerHTML = `
      <div class="fade-in" style="display:flex; flex-direction:column;">
        ${headerHtml}
        <div class="report-list" style="display:flex; flex-direction:column; gap:16px;">
          ${completedProjects.map(p => `
            <div class="report-card" data-project="${p.id}" style="cursor:pointer; background-color:var(--bg-secondary); border:1px solid var(--border-color); border-radius:20px; padding:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
              <div style="flex:1; min-width:200px;">
                <h4 style="font-family:var(--font-title); font-size:1.05rem; font-weight:700; color:var(--text-primary);">${p.name}</h4>
                <p style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">Hạn gốc: ${p.originalDeadline} • Hoàn thành: ${p.completedAt ? new Date(p.completedAt).toLocaleDateString('vi-VN') : ''}</p>
              </div>
              <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
                <button class="btn-download-excel" data-project="${p.id}" style="background-color:rgba(16, 185, 129, 0.12); border:1px solid rgba(16, 185, 129, 0.3); color:#10B981; padding:8px 12px; border-radius:8px; font-size:0.78rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;" title="Tải báo cáo Excel">
                  <i class="fas fa-file-excel"></i> Xuất Excel
                </button>
                <button class="btn-download-json" data-project="${p.id}" style="background-color:rgba(59, 130, 246, 0.12); border:1px solid rgba(59, 130, 246, 0.3); color:#3B82F6; padding:8px 12px; border-radius:8px; font-size:0.78rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;" title="Tải file cứng sao lưu JSON">
                  <i class="fas fa-file-download"></i> File Backup (JSON)
                </button>
                ${(user.role === 'sales' || user.role === 'manager') ? `
                  <button class="btn-restore-completed-project" data-id="${p.id}" style="background-color:rgba(245, 158, 11, 0.12); border:1px solid rgba(245, 158, 11, 0.35); color:#F59E0B; padding:8px 12px; border-radius:8px; font-size:0.78rem; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:4px; height:auto; line-height:1.2;" title="Đưa công trình trở lại bảng tiến độ">
                    <i class="fas fa-undo-alt"></i> Đưa lại tiến độ
                  </button>
                ` : ''}
                ${['manager', 'sales'].includes(user.role) ? `
                  <button class="btn-completed-edit-project" data-id="${p.id}" style="background:none; border:none; padding:4px; color:var(--primary); cursor:pointer;" title="Sửa công trình"><i class="fas fa-edit"></i></button>
                  <button class="btn-completed-delete-project" data-id="${p.id}" style="background:none; border:none; padding:4px; color:var(--status-rejected); cursor:pointer;" title="Xóa công trình giải phóng bộ nhớ"><i class="fas fa-trash-alt"></i></button>
                ` : ''}
                <span class="status-badge approved" style="font-weight:700; background-color:rgba(78, 141, 124, 0.15); white-space:nowrap;">
                  <i class="fas fa-check-circle"></i> Đã Bàn Giao
                </span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    // Click to view completed project details (read-only)
    container.querySelectorAll('.report-card').forEach(card => {
      card.addEventListener('click', () => {
        const prjId = card.getAttribute('data-project');
        this.openProjectDetailsDrawer(prjId, user, () => {
          this.renderManagerCompleted(user);
        });
      });
    });

    // Excel export handler
    container.querySelectorAll('.btn-download-excel').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent drawer trigger
        const prjId = btn.getAttribute('data-project');
        this.exportProjectToExcel(prjId);
      });
    });

    // JSON export handler
    container.querySelectorAll('.btn-download-json').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent drawer trigger
        const prjId = btn.getAttribute('data-project');
        this.exportProjectToJson(prjId);
      });
    });

    // Restore from archive while preserving the exact workflow phase.
    container.querySelectorAll('.btn-restore-completed-project').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const projectId = btn.getAttribute('data-id');
        const project = DB.getProject(projectId);
        if (!project) return;

        if (confirm(`Đưa công trình "${project.name}" trở lại bảng tiến độ?`)) {
          btn.disabled = true;
          try {
            await DB.restoreCompletedProject(projectId, user.id);
            Toast.success('Đã đưa công trình trở lại bảng tiến độ.');
            this.renderManagerCompleted(user);
          } catch (error) {
            btn.disabled = false;
            Toast.error('Không thể khôi phục công trình: ' + error.message);
          }
        }
      });
    });

    // Edit project click
    container.querySelectorAll('.btn-completed-edit-project').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prjId = btn.getAttribute('data-id');
        this.openEditProjectModal(prjId, user, () => {
          this.renderManagerCompleted(user);
        });
      });
    });

    // Delete project click
    container.querySelectorAll('.btn-completed-delete-project').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prjId = btn.getAttribute('data-id');
        const prj = DB.getProject(prjId);
        if (prj && confirm(`Bạn có chắc chắn muốn XÓA HOÀN TOÀN công trình đã hoàn thành: "${prj.name}"?\n\nLưu ý: Hãy chắc chắn bạn đã tải "File Backup (JSON)" của công trình này về máy trước khi xóa để giải phóng dung lượng bộ nhớ. Thao tác xóa sẽ không thể khôi phục tự động!`)) {
          DB.deleteProject(prjId, user.id);
          Toast.success('Đã xóa công trình để giải phóng bộ nhớ.');
          this.renderManagerCompleted(user);
        }
      });
    });

    // Bind import triggers
    this.bindImportBackupListener(user);
  },

  // "🏭 Xưởng / Việc chung" pinned on top of Tiến Độ: a plain list of jobs (no rooms,
  // no deadline). Open jobs first; finished ones folded below, grouped by the day
  // they were finished. Jobs are given from the dispatch tab only.
  buildWorkshopBox(db) {
    const escape = value => this.escapeWorkerText(value);
    const short = name => String(name || '').replace(/\s*\([^)]*\)/g, '').trim() || 'Chưa giao';
    const project = (db.projects || []).find(p => DB.isWorkshopProject(p));
    const tasks = project ? (project.subtasks || []) : [];
    const nameOf = t => { const m = String(t.title || '').match(/^\s*\[[^\]]*\]:\s*(.*)$/s); return m ? m[1] : t.title; };
    const userName = id => short(db.users.find(u => u.id === id)?.name);
    const lastLog = t => (project?.dailyLogs || []).filter(l => (l.items || []).some(it => it.taskId === t.id))
      .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')))[0];
    const open = tasks.filter(t => t.status !== 'completed');
    const done = tasks.filter(t => t.status === 'completed');
    const dayOf = t => t.completedAt && !Number.isNaN(Date.parse(t.completedAt)) ? this.getJournalDate(new Date(t.completedAt)) : '';
    const byDay = new Map();
    done.slice().sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || ''))).forEach(t => {
      const d = dayOf(t) || 'Không rõ ngày';
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(t);
    });
    const openRow = t => {
      const log = lastLog(t);
      const item = log ? log.items.find(it => it.taskId === t.id) : null;
      const state = !log ? '<span class="ws-state">⏳ Chưa báo cáo</span>'
        : `<span class="ws-state is-part">🟡 Đang làm${item?.pendingNotes ? ` · Còn: ${escape(item.pendingNotes)}` : ''}</span>`;
      return `<li class="ws-item"><div><b>${escape(nameOf(t))}</b><small>${escape(userName(t.assignedTo))}</small></div>${state}</li>`;
    };
    return `
      <section class="ws-box" aria-label="Xưởng / Việc chung">
        <header class="ws-head"><h3><i class="fas fa-thumbtack"></i> 🏭 Xưởng / Việc chung</h3><span>${open.length} việc đang làm</span></header>
        ${open.length ? `<ul class="ws-list">${open.map(openRow).join('')}</ul>` : '<p class="ws-empty">Không có việc xưởng đang làm. Giao việc ở tab Điều Phối Thợ (chọn 🏭 Xưởng / việc chung).</p>'}
        ${done.length ? `<details class="ws-done"><summary>Đã xong (${done.length})</summary>
          ${[...byDay].map(([d, list]) => `<div class="ws-day"><h4>${escape(d.includes('-') ? d.split('-').reverse().join('/') : d)}</h4>
            <ul class="ws-list">${list.map(t => `<li class="ws-item is-done"><div><b>${escape(nameOf(t))}</b><small>${escape(userName(t.assignedTo))}</small></div><span class="ws-state is-done">✅ Xong</span></li>`).join('')}</ul></div>`).join('')}
        </details>` : ''}
      </section>`;
  },

  // Ask which worker gets work on this project, then continue in the dispatch tab.
  openDispatchWorkerPicker(projectId, onPick) {
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    const crew = ['usr_cuong', 'usr_ut', 'usr_minhnhat'].map(id => db.users.find(u => u.id === id)).filter(Boolean);
    if (!project) return;
    const name = u => this.escapeWorkerText(u.name.replace(/\s*\([^)]*\)/g, '').trim());
    const modal = Modal.create('Giao việc', `
      <div class="dsp-choice">
        <p><b>${this.escapeWorkerText(project.name)}</b><br><span class="dsp-muted">Chọn thợ. Việc được giao trong tab Điều Phối Thợ, ngày hôm nay.</span></p>
        ${crew.map(u => `<button type="button" class="dsp-choice-btn" data-worker="${u.id}"><b>${name(u)}</b><span>${u.role === 'lead_worker' ? 'Thợ chính' : 'Thợ phụ'}</span></button>`).join('')}
      </div>`);
    modal.element.querySelectorAll('[data-worker]').forEach(btn => btn.addEventListener('click', () => {
      modal.close();
      onPick(crew.find(u => u.id === btn.dataset.worker));
    }));
  },

  // 9. OPEN PROJECT DETAILS DRAWER (MANAGER VIEW)
  openProjectDetailsDrawer(projectId, user, onUpdate) {
    const project = DB.getProject(projectId);
    const isManagementRole = ['manager', 'kts', 'sales', 'marketing'].includes(user.role);

    // Build interactive Scope Manager HTML (always show, even if empty)
    const buildScopeManagerHtml = (proj) => {
      const scopeItems = proj.scope || [];
      const approvedLogs = (proj.dailyLogs || []).filter(l => l.approved === true || l.approved === 'true');
      const dbUsers = DB.load().users;

      // Group scope items by Room (Level 1)
      const roomsGrouped = {};
      scopeItems.forEach(s => {
        const rName = s.room.trim();
        if (!roomsGrouped[rName]) {
          roomsGrouped[rName] = [];
        }
        if (!roomsGrouped[rName].includes(s.item.trim())) {
          roomsGrouped[rName].push(s.item.trim());
        }
      });

      const roomNames = Object.keys(roomsGrouped);

      const itemsHtml = roomNames.length === 0
        ? `<p style="text-align:center; font-size:0.75rem; color:var(--text-muted); margin:12px 0;">Chưa có phòng nào được thiết lập. Nhấn "Thêm Hạng Mục" để bắt đầu.</p>`
        : roomNames.map((roomName, roomIdx) => {
          const items = roomsGrouped[roomName];

          // Gather all tasks for this room
          const roomTasks = (proj.subtasks || []).filter(st => {
            const match = st.title.match(/^\[([^\]\-]+)\s*-\s*([^\]]+)\]:/);
            if (match) {
              const stRoom = match[1].trim();
              return stRoom === roomName;
            }
            return false;
          });

          const totalRoomTasks = roomTasks.length;
          const doneRoomTasks = roomTasks.filter(st => st.status === 'completed').length;

          // Determine status text/badge for Room Header
          let roomStatusText = 'Chờ triển khai ⏳';
          let roomBadgeStyle = 'background:rgba(255,255,255,0.05); color:var(--text-muted); border:1px solid var(--border-color);';
          if (totalRoomTasks > 0) {
            if (doneRoomTasks === totalRoomTasks) {
              roomStatusText = `${doneRoomTasks}/${totalRoomTasks} xong ✅`;
              roomBadgeStyle = 'background:rgba(16,185,129,0.12); color:var(--status-approved); border:1px solid rgba(16,185,129,0.3);';
            } else {
              roomStatusText = `${doneRoomTasks}/${totalRoomTasks} xong ⏱️`;
              roomBadgeStyle = 'background:rgba(245,158,11,0.12); color:var(--status-pending); border:1px solid rgba(245,158,11,0.3);';
            }
          }

          // Render Level 2 cards inside this Room
          const level2CardsHtml = items.map(item => {
            const isWholeRoom = this.isWholeRoomItem(item);
            const matchedSubtasks = roomTasks.filter(st => {
              const match = st.title.match(/^\[([^\]\-]+)\s*-\s*([^\]]+)\]:/);
              return match && match[2].trim() === item;
            });

            const totalTasks = matchedSubtasks.length;
            const doneTasks = matchedSubtasks.filter(st => st.status === 'completed').length;

            // Compute status for Level 2 card
            let itemStatusBadge = '';
            if (totalTasks > 0) {
              if (doneTasks === totalTasks) {
                itemStatusBadge = `<span style="font-size:0.65rem; color:var(--status-approved); background:rgba(16,185,129,0.08); padding:2px 6px; border-radius:4px; font-weight:600;">Xong ✅</span>`;
              } else {
                itemStatusBadge = `<span style="font-size:0.65rem; color:var(--status-pending); background:rgba(245,158,11,0.08); padding:2px 6px; border-radius:4px; font-weight:600;">${doneTasks}/${totalTasks} việc ⏱️</span>`;
              }
            } else {
              itemStatusBadge = `<span style="font-size:0.65rem; color:var(--text-muted); background:rgba(255,255,255,0.02); padding:2px 6px; border-radius:4px;">Chờ giao việc</span>`;
            }

            // Subtask list for Level 2 item
            const subtaskRowsHtml = totalTasks === 0
              ? `<p style="font-size:0.7rem; color:var(--text-muted); margin:4px 0 0 0; font-style:italic; padding-left:4px;">Chưa giao việc</p>`
              : matchedSubtasks.map(st => {
                const assignedUser = dbUsers.find(u => u.id === st.assignedTo);
                const taskDesc = st.title.replace(/^\[[^\]]+\]:/, '').trim();
                const isDone = st.status === 'completed';
                const compTimeText = isDone && st.completedAt
                  ? ` · <i class="fas fa-check" style="font-size:0.55rem;"></i> ${new Date(st.completedAt).toLocaleDateString('vi-VN')}`
                  : '';

                if (isDone) {
                  return `
                       <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 6px; border-radius:6px; margin-top:2px; background:rgba(255,255,255,0.015);">
                         <div style="flex:1; min-width:0; padding-right:6px; display:flex; align-items:center; gap:8px;">
                           <i class="fas fa-check-circle" style="color:var(--status-approved); font-size:0.78rem; flex-shrink:0;"></i>
                           <div style="font-size:0.74rem; color:var(--text-muted); text-decoration:line-through; word-break:break-word; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                             ${st.type === 'rework' ? '<span style="color:var(--status-rejected); font-weight:700; text-decoration:none;">[SỬA LỖI]</span> ' : ''}
                             ${st.type === 'small_scope' ? '<span style="color:var(--status-pending); font-weight:700; text-decoration:none;">[PHÁT SINH]</span> ' : ''}
                             ${taskDesc}
                             <span style="font-size:0.62rem; color:var(--text-muted); font-weight:normal; margin-left:4px; text-decoration:none;">(bởi ${assignedUser ? assignedUser.name.split(' ').pop() : 'Chưa giao'}${compTimeText})</span>
                           </div>
                         </div>
                         
                         <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                           ${isManagementRole && !proj.isCompleted ? `
                             <button class="btn-edit-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--primary); cursor:pointer; display:flex; align-items:center;" title="Sửa nhiệm vụ"><i class="fas fa-edit" style="font-size:0.7rem;"></i></button>
                             <button class="btn-delete-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--status-rejected); cursor:pointer; display:flex; align-items:center;" title="Xóa nhiệm vụ"><i class="fas fa-trash-alt" style="font-size:0.7rem;"></i></button>
                           ` : ''}
                         </div>
                       </div>
                     `;
                } else {
                  return `
                       <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; background:rgba(245,158,11,0.04); border:1px solid rgba(245,158,11,0.12); border-radius:8px; margin-top:4px;">
                         <div style="flex:1; min-width:0; padding-right:6px;">
                           <div style="font-size:0.76rem; font-weight:600; color:var(--text-primary); word-break:break-word; line-height:1.35; display:flex; align-items:center; gap:6px;">
                             <i class="far fa-circle" style="color:var(--status-pending); font-size:0.78rem; flex-shrink:0;"></i>
                             <span>
                               ${st.type === 'rework' ? '<span style="color:var(--status-rejected); font-weight:700;">[SỬA LỖI]</span> ' : ''}
                               ${st.type === 'small_scope' ? '<span style="color:var(--status-pending); font-weight:700;">[PHÁT SINH]</span> ' : ''}
                               ${taskDesc}
                             </span>
                           </div>
                           <div style="font-size:0.62rem; color:var(--text-muted); margin-top:2px; padding-left:16px;">
                             <i class="fas fa-user" style="font-size:0.52rem;"></i>
                             <strong>${assignedUser ? assignedUser.name : 'Chưa giao'}</strong>
                           </div>
                         </div>
                         
                         <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                           ${!proj.isCompleted
                      ? `<button class="btn-drawer-complete-task" data-task="${st.id}" style="background-color:rgba(78, 141, 124, 0.12); border:1px solid rgba(78,141,124,0.25); color:var(--status-approved); padding:3px 6px; border-radius:5px; font-size:0.65rem; font-weight:700; cursor:pointer; height:auto; line-height:1.2;">Xong</button>`
                      : ''
                    }
                           ${isManagementRole && !proj.isCompleted ? `
                             <button class="btn-edit-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--primary); cursor:pointer; display:flex; align-items:center;" title="Sửa nhiệm vụ"><i class="fas fa-edit" style="font-size:0.7rem;"></i></button>
                             <button class="btn-delete-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--status-rejected); cursor:pointer; display:flex; align-items:center;" title="Xóa nhiệm vụ"><i class="fas fa-trash-alt" style="font-size:0.7rem;"></i></button>
                           ` : ''}
                         </div>
                       </div>
                     `;
                }
              }).join('');

            // Get absolute index of this scope item in proj.scope
            const scopeIndexInProj = proj.scope.findIndex(sc => sc.room === roomName && sc.item === item);
            const canEdit = isManagementRole && !proj.isCompleted;

            return `
                <div style="background:rgba(255,255,255,0.01); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; display:flex; flex-direction:column; gap:4px; margin-bottom:4px;">
                  <div style="display:flex; justify-content:${isWholeRoom ? 'flex-end' : 'space-between'}; align-items:center; ${isWholeRoom ? '' : 'border-bottom:1px solid rgba(255,255,255,0.03); padding-bottom:4px; margin-bottom:2px;'}">
                    ${isWholeRoom ? '' : `
                      <span style="font-size:0.78rem; font-weight:700; color:var(--primary); display:flex; align-items:center; gap:6px;">
                        <i class="fas fa-cube" style="font-size:0.7rem; color:var(--text-muted);"></i> ${item}
                      </span>
                    `}
                    <div style="display:flex; align-items:center; gap:6px;">
                      ${itemStatusBadge}
                      ${canEdit && scopeIndexInProj > -1 ? `
                        <div style="display:flex; gap:2px;">
                          <button class="btn-scope-edit" data-idx="${scopeIndexInProj}" style="background:none; border:1px solid rgba(255,255,255,0.05); padding:2px 5px; border-radius:4px; color:var(--primary); cursor:pointer; font-size:0.65rem;" title="Sửa"><i class="fas fa-edit"></i></button>
                          <button class="btn-scope-delete" data-idx="${scopeIndexInProj}" style="background:none; border:1px solid rgba(255,255,255,0.05); padding:2px 5px; border-radius:4px; color:var(--status-rejected); cursor:pointer; font-size:0.65rem;" title="Xóa"><i class="fas fa-trash-alt"></i></button>
                        </div>
                      ` : ''}
                    </div>
                  </div>
                  <div style="display:flex; flex-direction:column; gap:4px;">
                    ${subtaskRowsHtml}
                  </div>
                </div>
              `;
          }).join('');
          return `
              <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; box-shadow:var(--shadow-sm); overflow:hidden;" data-scope-idx="${roomIdx}">
                <!-- Level 1: Room Header -->
                <div class="scope-item-header" data-idx="${roomIdx}" style="padding:12px 14px; display:flex; align-items:center; justify-content:space-between; cursor:pointer; background:rgba(255,255,255,0.01);">
                  <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                    <i class="fas fa-chevron-right scope-expand-icon" style="font-size:0.68rem; color:var(--text-muted); transition:transform 0.2s; flex-shrink:0;"></i>
                    <span style="font-size:0.85rem; font-weight:700; color:var(--text-primary); display:flex; align-items:center; gap:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                      <i class="fas fa-folder-open" style="color:var(--primary); font-size:0.78rem;"></i> ${roomName}
                    </span>
                  </div>
                  <div style="flex-shrink:0; margin-left:8px;">
                    <span style="font-size:0.68rem; font-weight:600; padding:3px 8px; border-radius:6px; white-space:nowrap; ${roomBadgeStyle}">${roomStatusText}</span>
                  </div>
                </div>

                <!-- Level 2 panels (hidden by default) -->
                <div class="scope-subtask-panel" style="display:none; border-top:1px solid var(--border-color); padding:12px; background:rgba(0,0,0,0.1);">
                  <div style="display:flex; flex-direction:column; gap:10px;">
                    ${level2CardsHtml}
                  </div>
                </div>
              </div>
            `;
        }).join('');

      // Find all tasks that DO NOT match any scope item
      const unmatchedSubtasks = (proj.subtasks || []).filter(st => {
        const matchesScope = scopeItems.some(s => {
          const match = st.title.match(/^\[([^\]\-]+)\s*-\s*([^\]]+)\]:/);
          const stRoom = match ? match[1].trim() : '';
          const stItem = match ? match[2].trim() : '';
          return stRoom === s.room && stItem === s.item;
        });
        return !matchesScope;
      });

      let unmatchedHtml = '';
      if (unmatchedSubtasks.length > 0) {
        const totalTasks = unmatchedSubtasks.length;
        const doneTasks = unmatchedSubtasks.filter(st => st.status === 'completed').length;

        const subtaskRowsHtml = unmatchedSubtasks.map(st => {
          const assignedUser = dbUsers.find(u => u.id === st.assignedTo);
          const isDone = st.status === 'completed';
          const compTimeText = isDone && st.completedAt
            ? ` · <i class="fas fa-check" style="font-size:0.55rem;"></i> ${new Date(st.completedAt).toLocaleDateString('vi-VN')}`
            : '';

          return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; background:rgba(0,0,0,0.18); border-radius:8px; margin-top:4px; border-left:3px solid ${isDone ? 'var(--status-approved)' : 'var(--status-pending)'};">
              <div style="flex:1; min-width:0; padding-right:6px;">
                <div style="font-size:0.76rem; font-weight:600; color:${isDone ? 'var(--text-muted)' : 'var(--text-primary)'}; text-decoration:${isDone ? 'line-through' : 'none'}; word-break:break-word; line-height:1.35;">
                  ${st.type === 'rework' ? '<span style="color:var(--status-rejected); font-weight:700;">[SỬA LỖI]</span> ' : ''}
                  ${st.type === 'small_scope' ? '<span style="color:var(--status-pending); font-weight:700;">[PHÁT SINH]</span> ' : ''}
                  ${this.formatReportNote(st.title)}
                </div>
                <div style="font-size:0.62rem; color:var(--text-muted); margin-top:2px;">
                  <i class="fas fa-user" style="font-size:0.52rem;"></i>
                  <strong>${assignedUser ? assignedUser.name : 'Chưa giao'}</strong>
                  ${compTimeText}
                </div>
              </div>
              
              <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                ${isDone
              ? '<span style="color:var(--status-approved); font-weight:700; font-size:0.65rem; white-space:nowrap; display:flex; align-items:center; gap:2px;"><i class="fas fa-check-double"></i> Đã xong</span>'
              : '<span style="color:var(--text-muted); font-size:0.65rem; font-weight:500;">Chưa xong</span>'
            }
                ${isManagementRole && !proj.isCompleted ? `
                  <button class="btn-edit-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--primary); cursor:pointer; display:flex; align-items:center;" title="Sửa nhiệm vụ"><i class="fas fa-edit" style="font-size:0.7rem;"></i></button>
                  <button class="btn-delete-subtask" data-task="${st.id}" style="background:none; border:none; padding:2px; color:var(--status-rejected); cursor:pointer; display:flex; align-items:center;" title="Xóa nhiệm vụ"><i class="fas fa-trash-alt" style="font-size:0.7rem;"></i></button>
                ` : ''}
              </div>
            </div>
          `;
        }).join('');

        unmatchedHtml = `
          <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; box-shadow:var(--shadow-sm); overflow:hidden; margin-top:10px;" data-scope-idx="unmatched">
            <!-- Level 1: Room Header for Unmatched -->
            <div class="scope-item-header" data-idx="unmatched" style="padding:12px 14px; display:flex; align-items:center; justify-content:space-between; cursor:pointer; background:rgba(255,255,255,0.01);">
              <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                <i class="fas fa-chevron-right scope-expand-icon" style="font-size:0.68rem; color:var(--text-muted); transition:transform 0.2s; flex-shrink:0;"></i>
                <span style="font-size:0.85rem; font-weight:700; color:var(--text-primary); display:flex; align-items:center; gap:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  <i class="fas fa-info-circle" style="color:var(--primary); font-size:0.78rem;"></i> Nhiệm vụ chung / Khác
                </span>
              </div>
              <div style="flex-shrink:0; margin-left:8px;">
                <span style="font-size:0.68rem; font-weight:600; padding:3px 8px; border-radius:6px; white-space:nowrap; background:rgba(245,158,11,0.12); color:var(--status-pending); border:1px solid rgba(245,158,11,0.3);">${doneTasks}/${totalTasks} xong ⏱️</span>
              </div>
            </div>

            <!-- Level 2 panel -->
            <div class="scope-subtask-panel" style="display:none; border-top:1px solid var(--border-color); padding:12px; background:rgba(0,0,0,0.1);">
              <div style="font-size:0.72rem; font-weight:700; color:var(--text-secondary); margin-bottom:6px; display:flex; align-items:center; gap:5px;">
                <i class="fas fa-list-ul"></i> Công việc không thuộc hạng mục cụ thể
              </div>
              <div style="display:flex; flex-direction:column; gap:4px;">
                ${subtaskRowsHtml}
              </div>
            </div>
          </div>
        `;
      }

      const canAdd = isManagementRole && !proj.isCompleted;
      return `
        <div id="scope-manager-section" class="project-detail-section project-detail-scope-section" style="margin-top:8px;">
          <h5 class="project-detail-section-heading" style="font-family:var(--font-title); font-size:0.9rem; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; color:var(--primary);">
            <span><i class="fas fa-list-check"></i> Hạng mục & Nhiệm vụ thi công</span>
            ${canAdd ? `
              <div style="display:flex; gap:6px;">
                <button id="drawer-add-task-btn" class="project-detail-section-action" style="background:linear-gradient(135deg, var(--primary), #9E815B); color:var(--bg-primary); border:none; font-size:0.72rem; padding:6px 12px; border-radius:8px; cursor:pointer; font-weight:700; display:flex; align-items:center; gap:4px; box-shadow:var(--shadow-sm);"><i class="fas fa-plus"></i> GIAO VIỆC</button>
              </div>
            ` : ''}
          </h5>

          <!-- Items list -->
          <div id="scope-items-list" style="display:flex; flex-direction:column; gap:8px;">
            ${itemsHtml}
            ${unmatchedHtml}
          </div>
        </div>
      `;
    };

    const scopeManagerHtml = buildScopeManagerHtml(project);
    const html = `
      <div class="project-detail-content" style="display:flex; flex-direction:column; gap:20px;">
        <div class="project-detail-summary" style="border-bottom:1px solid var(--border-color); padding-bottom:12px;">
          <h4 class="project-detail-project-name" style="font-family:var(--font-title); font-size:1.15rem; color:var(--text-primary);">${project.name}</h4>
          ${Workflow.projectInfoHtml(project)}
          
          <p class="project-detail-deadline" style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px;">
            Hạn deadline: <span style="font-weight:700; font-size:0.78rem; padding:2px 8px; border-radius:6px; background-color:rgba(197, 168, 128, 0.12); border:1px solid rgba(197, 168, 128, 0.3); color:var(--primary);">${project.deadline}</span>
            (Hạn gốc: ${project.originalDeadline})
            ${this.deadlineChangesBadge(project)}
          </p>
          ${this.canPostponeDeadline(user, project) ? `
            <button type="button" id="drawer-btn-postpone-deadline" class="btn-postpone-deadline-drawer"><i class="fas fa-calendar-plus"></i> Dời hạn</button>
          ` : ''}
        </div>

        <!-- System state & action buttons -->
        <div class="project-drawer-actions ${isManagementRole ? 'has-management-actions' : ''} ${project.isCompleted ? 'is-completed' : ''}">
          ${isManagementRole && !project.isCompleted
        ? `
              <button class="btn-primary project-drawer-action project-drawer-action--complete" id="drawer-btn-complete-project">
                <i class="fas fa-check-double"></i> Hoàn Thành Công Trình
              </button>
            `
        : ''
      }
          ${!project.isCompleted
        ? `
              <button class="btn-action project-drawer-action project-drawer-action--rework" id="drawer-btn-rework"><i class="fas fa-exclamation-triangle"></i><span>Báo Hàng Lỗi</span></button>
              ${isManagementRole ? `
                <button class="btn-action project-drawer-action project-drawer-action--scope" id="drawer-btn-scope"><i class="fas fa-plus-circle"></i><span>Báo Phát Sinh Hạng Mục</span></button>
              ` : ''}
            `
        : ''
      }
          ${isManagementRole && project.isCompleted
        ? `
              <div class="project-drawer-status">
                <i class="fas fa-check-double"></i> Dự án này đã hoàn thành toàn bộ và lưu trữ
              </div>
              <button class="btn-primary project-drawer-action project-drawer-action--export" id="drawer-btn-export-excel">
                <i class="fas fa-file-excel"></i> Xuất Báo Cáo Excel (.CSV)
              </button>
            `
        : ''
      }
        </div>

        <!-- Scope Manager: Add/Edit/Delete scope items -->
        ${scopeManagerHtml}



        <div class="project-detail-section project-detail-report-section">
          <h5 class="project-detail-section-heading" style="font-family:var(--font-title); font-size:0.9rem; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <span>Lịch Sử Báo Cáo Hàng Ngày (${project.dailyLogs.filter(l => l.approved !== false).length})</span>
            ${['manager', 'kts', 'sales'].includes(user.role) && !project.isCompleted
        ? `<button id="drawer-add-log-btn" class="project-detail-section-action" style="background:linear-gradient(135deg, var(--primary), #9E815B); color:var(--bg-primary); border:none; font-size:0.72rem; padding:6px 12px; border-radius:8px; cursor:pointer; font-weight:700; display:flex; align-items:center; gap:4px; box-shadow:var(--shadow-sm);"><i class="fas fa-plus"></i> THÊM BÁO CÁO</button>`
        : ''
      }
          </h5>
          <div style="display:flex; flex-direction:column; gap:10px;" id="drawer-timeline-container">
            ${project.dailyLogs.filter(l => l.approved !== false).map((l, idx) => {
        const roleDisplay = l.reporterRole === 'lead_worker' ? 'Thợ chính' : l.reporterRole === 'assistant_worker' ? 'Thợ phụ' : l.reporterRole === 'kts' ? 'Thiết kế' : l.reporterRole === 'sales' ? 'Sale' : l.reporterRole === 'manager' ? 'Sếp' : 'Khác';
        const actualIdx = project.dailyLogs.findIndex(dl => dl.id === l.id);
        return `
                <div class="project-report-log-row" style="background-color:rgba(0,0,0,0.15); border:1px solid var(--border-color); border-radius:10px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px; width:100%; box-sizing:border-box;">
                  <div class="btn-view-log-item project-report-log-copy" data-log-index="${actualIdx}" style="cursor:pointer; display:flex; align-items:center; gap:10px; flex:1;">
                    <div style="width:8px; height:8px; border-radius:50%; background-color:${l.status === 'on_track' ? 'var(--status-approved)' : 'var(--status-rejected)'}; flex-shrink:0;"></div>
                    <div>
                      <div style="font-size:0.85rem; font-weight:600;">${l.date} - ${l.reporterName} ${l.isEdited ? '<span style="font-size:0.68rem; color:var(--status-pending); font-weight:700; margin-left:4px;">[ĐÃ SỬA]</span>' : ''}</div>
                      <div style="font-size:0.75rem; color:var(--text-muted); overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; line-height:1.4;">${roleDisplay} • ${this.formatReportNote(l.note)}</div>
                    </div>
                  </div>
                  <div class="project-report-log-actions" style="display:flex; align-items:center; gap:8px;">
                    <div class="btn-view-log-item" data-log-index="${actualIdx}" style="font-size:0.75rem; color:var(--primary); font-weight:600; cursor:pointer;">Xem &rarr;</div>
                    ${['manager', 'kts', 'sales'].includes(user.role) ? `
                      <button class="btn-delete-log-item" data-log-id="${l.id}" style="background:none; border:none; padding:4px; color:var(--status-rejected); cursor:pointer;" title="Xóa báo cáo"><i class="fas fa-trash-alt"></i></button>
                    ` : ''}
                  </div>
                </div>
              `;
      }).join('')}
            ${project.dailyLogs.filter(l => l.approved !== false).length === 0 ? '<p style="text-align:center; font-size:0.75rem; color:var(--text-muted);">Chưa có nhật ký cuối ngày nào được gửi.</p>' : ''}
          </div>
        </div>

        <!-- Project History Logs -->
        <div class="project-detail-section project-detail-system-section">
          <h5 class="project-detail-section-heading" style="font-family:var(--font-title); font-size:0.9rem; margin-bottom:8px;">Nhật Ký Hệ Thống</h5>
          <div class="project-system-log-list" style="background-color: var(--bg-primary); border-radius:12px; padding:12px; font-size:0.75rem; color:var(--text-secondary); display:flex; flex-direction:column; gap:8px; max-height:150px; overflow-y:auto; border:1px solid var(--border-color);">
            ${[...(project.history || [])].reverse().map(h => {
        const dt = new Date(h.timestamp);
        let timeStr = '';
        if (!isNaN(dt.getTime())) {
          const hh = dt.getHours().toString().padStart(2, '0');
          const mm = dt.getMinutes().toString().padStart(2, '0');
          const dd = dt.getDate().toString().padStart(2, '0');
          const mo = (dt.getMonth() + 1).toString().padStart(2, '0');
          timeStr = `${hh}:${mm} - ${dd}/${mo}`;
        } else {
          timeStr = h.timestamp || '';
        }
        return `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.03);">
                  <div style="flex:1; min-width:0;">
                    <span style="color:var(--text-muted); font-size:0.7rem;">${timeStr}</span> • 
                    <strong style="color:var(--text-primary);">${this.formatReportNote(h.action)}</strong>
                  </div>
                  <span style="color:var(--primary); font-weight:600; font-size:0.7rem; flex-shrink:0;">(${h.user})</span>
                </div>
              `;
      }).join('')}
          </div>
        </div>
      </div>
    `;

    const drawer = Modal.create('Chi Tiết Dự Án & Quản Lý', html);
    drawer.element.classList.add('project-detail-modal');

    // Keep project workflows inside the project dialog after a successful action.
    // The underlying board is refreshed first, then the same project is reopened
    // with its latest step, tasks, logs and status.
    const refreshAndReopenProject = () => {
      if (typeof onUpdate === 'function') onUpdate();
      setTimeout(() => {
        if (DB.getProject(projectId)) {
          this.openProjectDetailsDrawer(projectId, user, onUpdate);
        }
      }, 80);
    };

    const btnPostpone = document.getElementById('drawer-btn-postpone-deadline');
    if (btnPostpone) {
      btnPostpone.addEventListener('click', () => {
        this.openPostponeDeadlineModal(projectId, user, refreshAndReopenProject);
      });
    }

    // ── SCOPE MANAGER BINDINGS ──────────────────────────────────────────
    const bindScopeManager = () => {
      const section = drawer.element.querySelector('#scope-manager-section');
      if (!section) return;

      let editingIdx = null; // null = adding new, number = editing existing

      const roomSelect = section.querySelector('#scope-form-room-select');
      const roomCustom = section.querySelector('#scope-form-room-custom');
      const itemSelect = section.querySelector('#scope-form-item-select');
      const itemCustom = section.querySelector('#scope-form-item-custom');

      const fallbackMap = {
        'Phòng ngủ': ['Tủ áo', 'Bàn trang điểm', 'Giường', 'Tủ đầu giường', 'Vách trang trí', 'Khác...'],
        'Phòng khách': ['Tủ giày', 'Vách trang trí', 'Kệ TV', 'Sofa', 'Bàn trà', 'Khác...'],
        'Phòng bếp': ['Bếp trên', 'Bếp dưới', 'Tủ đồ khô', 'Quầy bar', 'Bàn ăn', 'Khác...'],
        'Phòng thờ': ['Bàn thờ', 'Vách CNC', 'Khác...'],
        'Phòng tắm': ['Lavabo', 'Tủ gương', 'Khác...']
      };

      const updateItemsList = (roomVal, currentItem = '') => {
        itemSelect.innerHTML = '';
        if (!roomVal) {
          itemSelect.disabled = true;
          itemSelect.innerHTML = '<option value="" disabled selected>-- Chọn phòng trước --</option>';
          itemCustom.style.display = 'none';
          return;
        }

        itemSelect.disabled = false;
        const items = fallbackMap[roomVal] || ['Khác...'];

        let selectHtml = '<option value="" disabled selected>-- Chọn nội thất --</option>';
        items.forEach(it => {
          selectHtml += `<option value="${it}" ${currentItem === it ? 'selected' : ''}>${it}</option>`;
        });

        // If currentItem is a custom name not in list, select 'Khác...'
        const isCustomItem = currentItem && !items.includes(currentItem);
        if (isCustomItem) {
          selectHtml += `<option value="Khác..." selected>Khác...</option>`;
          itemCustom.style.display = 'block';
          itemCustom.value = currentItem;
        } else {
          itemCustom.style.display = currentItem === 'Khác...' ? 'block' : 'none';
          itemCustom.value = '';
        }

        itemSelect.innerHTML = selectHtml;
      };

      if (roomSelect) roomSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'Khác...') {
          roomCustom.style.display = 'block';
          roomCustom.value = '';
          roomCustom.required = true;
          roomCustom.focus();

          itemSelect.disabled = false;
          itemSelect.innerHTML = '<option value="Khác..." selected>Khác...</option>';
          itemCustom.style.display = 'block';
          itemCustom.value = '';
          itemCustom.required = true;
        } else {
          roomCustom.style.display = 'none';
          roomCustom.value = '';
          roomCustom.required = false;
          updateItemsList(val);
        }
      });

      if (itemSelect) itemSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'Khác...') {
          itemCustom.style.display = 'block';
          itemCustom.value = '';
          itemCustom.required = true;
          itemCustom.focus();
        } else {
          itemCustom.style.display = 'none';
          itemCustom.value = '';
          itemCustom.required = false;
        }
      });

      const showForm = (title, roomVal = '', itemVal = '') => {
        const form = section.querySelector('#scope-inline-form');
        section.querySelector('#scope-form-title').textContent = title;

        const isPredefinedRoom = ['Phòng ngủ', 'Phòng khách', 'Phòng bếp', 'Phòng thờ', 'Phòng tắm'].includes(roomVal);

        if (roomVal) {
          if (isPredefinedRoom) {
            roomSelect.value = roomVal;
            roomCustom.style.display = 'none';
            roomCustom.value = '';
            updateItemsList(roomVal, itemVal);
          } else {
            roomSelect.value = 'Khác...';
            roomCustom.style.display = 'block';
            roomCustom.value = roomVal;

            itemSelect.disabled = false;
            itemSelect.innerHTML = '<option value="Khác..." selected>Khác...</option>';
            itemCustom.style.display = 'block';
            itemCustom.value = itemVal;
          }
        } else {
          roomSelect.value = '';
          roomCustom.style.display = 'none';
          roomCustom.value = '';
          updateItemsList('');
        }

        form.style.display = 'block';
      };

      const hideForm = () => {
        const form = section.querySelector('#scope-inline-form');
        form.style.display = 'none';
        editingIdx = null;
      };

      const refreshScopeList = () => {
        const updatedProject = DB.getProject(projectId);
        const tmpDiv = document.createElement('div');
        tmpDiv.innerHTML = buildScopeManagerHtml(updatedProject);
        const newSection = tmpDiv.querySelector('#scope-manager-section');
        section.replaceWith(newSection);
        bindScopeManager();
      };

      const btnAdd = section.querySelector('#btn-scope-add-new');
      if (btnAdd) {
        btnAdd.addEventListener('click', () => {
          editingIdx = null;
          showForm('Thêm hạng mục mới');
        });
      }

      const cancelScopeButton = section.querySelector('#scope-form-cancel');
      if (cancelScopeButton) cancelScopeButton.addEventListener('click', hideForm);

      const saveScopeButton = section.querySelector('#scope-form-save');
      if (saveScopeButton) saveScopeButton.addEventListener('click', () => {
        const selRoom = roomSelect.value;
        const room = (selRoom === 'Khác...' ? roomCustom.value.trim() : selRoom);

        const selItem = itemSelect.value;
        const item = (selItem === 'Khác...' ? itemCustom.value.trim() : selItem);

        if (!room || !item) { Toast.error('Vui lòng điền đầy đủ Phòng và Nội thất.'); return; }

        if (editingIdx === null) {
          DB.addScopeItem(projectId, room, item, user.id);
          Toast.success(`Đã thêm hạng mục: [${room}] - ${item}`);
        } else {
          DB.editScopeItem(projectId, editingIdx, room, item, user.id);
          Toast.success('Đã cập nhật hạng mục.');
        }
        hideForm();
        refreshScopeList();
        if (onUpdate) onUpdate();
      });


      // Buttons: Sửa từng dòng
      section.querySelectorAll('.btn-scope-edit').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-idx'));
          const proj = DB.getProject(projectId);
          const s = proj.scope[idx];
          if (!s) return;
          editingIdx = idx;
          showForm(`Sửa hạng mục #${idx + 1}`, s.room, s.item);
        });
      });

      // Buttons: Xóa từng dòng
      section.querySelectorAll('.btn-scope-delete').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-idx'));
          const proj = DB.getProject(projectId);
          const s = proj.scope[idx];
          if (!s) return;
          if (confirm(`Xóa hạng mục "[${s.room}] - ${s.item}"?\nHành động này không thể hoàn tác.`)) {
            DB.deleteScopeItem(projectId, idx, user.id);
            Toast.success('Đã xóa hạng mục.');
            refreshScopeList();
            if (onUpdate) onUpdate();
          }
        });
      });

      // Accordion: click header to toggle subtask panel
      section.querySelectorAll('.scope-item-header').forEach(header => {
        header.addEventListener('click', () => {
          const card = header.closest('[data-scope-idx]');
          const panel = card.querySelector('.scope-subtask-panel');
          const icon = header.querySelector('.scope-expand-icon');
          if (!panel) return;
          const isOpen = panel.style.display !== 'none';
          panel.style.display = isOpen ? 'none' : 'block';
          if (icon) icon.style.transform = isOpen ? 'none' : 'rotate(90deg)';
        });
      });
    };

    bindScopeManager();
    // ── END SCOPE MANAGER BINDINGS ──────────────────────────────────────

    // Bind timeline log clicks to detail view modal
    const timelineContainer = drawer.element.querySelector('#drawer-timeline-container');
    if (timelineContainer) {
      // View log detail click
      timelineContainer.querySelectorAll('.btn-view-log-item').forEach(item => {
        item.addEventListener('click', () => {
          const logIndex = parseInt(item.getAttribute('data-log-index'));
          const log = project.dailyLogs[logIndex];
          if (log) {
            this.openLogDetailModal(log, project);
          }
        });
      });

      // Delete log item click
      timelineContainer.querySelectorAll('.btn-delete-log-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const logId = btn.getAttribute('data-log-id');
          if (confirm('Bạn có chắc chắn muốn XÓA BÁO CÁO này không?\nHành động này không thể khôi phục!')) {
            DB.deleteDailyLog(projectId, logId, user.id);
            Toast.success('Đã xóa báo cáo thi công.');
            refreshAndReopenProject();
          }
        });
      });
    }

    // Add daily log on behalf of manager click
    const btnAddLog = document.getElementById('drawer-add-log-btn');
    if (btnAddLog) {
      btnAddLog.addEventListener('click', () => {
        this.openManagerAddLogModal(projectId, user, () => {
          refreshAndReopenProject();
        });
      });
    }



    // Rework click
    const btnRework = document.getElementById('drawer-btn-rework');
    if (btnRework) {
      btnRework.addEventListener('click', () => {
        this.openReworkModal(projectId, user, () => {
          refreshAndReopenProject();
        });
      });
    }

    // Scope click
    const btnScope = document.getElementById('drawer-btn-scope');
    if (btnScope) {
      btnScope.addEventListener('click', () => {
        this.openScopeModal(projectId, user, () => {
          refreshAndReopenProject();
        });
      });
    }

    drawer.element.querySelectorAll('.btn-drawer-complete-task').forEach(btn => {
      btn.addEventListener('click', async () => {
        const taskId = btn.getAttribute('data-task');
        btn.disabled = true;
        try {
          await DB.completeSubtask(projectId, taskId, user.id);
        } catch (err) {
          Toast.error(DB.saveError(err, 'Chưa lưu được trạng thái hoàn thành').message);
          btn.disabled = false;
          return;
        }
        Toast.success('Đã hoàn thành nhiệm vụ.');
        refreshAndReopenProject();
      });
    });

    // Edit subtask
    drawer.element.querySelectorAll('.btn-edit-subtask').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const taskId = btn.getAttribute('data-task');
        this.openEditSubtaskModal(projectId, taskId, user, () => {
          refreshAndReopenProject();
        });
      });
    });

    // Delete subtask
    drawer.element.querySelectorAll('.btn-delete-subtask').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const taskId = btn.getAttribute('data-task');
        if (!confirm('Bạn có chắc chắn muốn xóa nhiệm vụ này?')) return;
        btn.disabled = true;
        try {
          await DB.deleteSubtask(projectId, taskId, user.id);
        } catch (err) {
          Toast.error(err.message);
          btn.disabled = false;
          return;
        }
        Toast.success('Đã xóa nhiệm vụ.');
        refreshAndReopenProject();
      });
    });

    // Complete project entire click
    const btnCompleteProject = document.getElementById('drawer-btn-complete-project');
    if (btnCompleteProject) {
      btnCompleteProject.addEventListener('click', async () => {
        if (confirm('Bạn có chắc chắn muốn xác nhận hoàn thành toàn bộ công trình này và chuyển vào kho Lưu trữ?')) {
          btnCompleteProject.disabled = true;
          await DB.completeProject(projectId, user.id);
          Toast.success(`Chúc mừng! Công trình đã chính thức hoàn thành.`);
          refreshAndReopenProject();
        }
      });
    }

    // Export Excel click
    const btnExportExcel = document.getElementById('drawer-btn-export-excel');
    if (btnExportExcel) {
      btnExportExcel.addEventListener('click', () => {
        this.exportProjectToExcel(projectId);
      });
    }

    // Add subtask within drawer modal
    const btnAddTask = document.getElementById('drawer-add-task-btn');
    if (btnAddTask) {
      btnAddTask.addEventListener('click', () => {
        Workflow.openQuickAssign(user, { projectId }, () => {
          refreshAndReopenProject();
        });
      });
    }

    // Assign project owners click
    const btnAssignProject = document.getElementById('drawer-assign-project-btn');
    if (btnAssignProject) {
      btnAssignProject.addEventListener('click', () => {
        this.openAssignProjectOwnersModal(projectId, user, () => {
          refreshAndReopenProject();
        });
      });
    }
  },

  // 9.2 OPEN EDIT PROJECT ASSIGNEES MODAL
  openAssignProjectOwnersModal(projectId, user, onComplete) {
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    if (!project) return;

    // Filter workers (lead and assistant workers)
    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const currentAssignees = project.assignees || [];

    const html = `
      <form id="assign-project-owners-form" style="display:flex; flex-direction:column; gap:16px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:8px;">
          <h4 style="font-family:var(--font-title); font-size:1rem; color:var(--text-primary);"><i class="fas fa-user-check"></i> Giao Nhân Sự Phụ Trách</h4>
          <p style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">Công trình: <strong>${project.name}</strong></p>
        </div>

        <div style="max-height: 280px; overflow-y: auto; display:flex; flex-direction:column; gap:10px; padding:4px;">
          ${workers.map(w => {
      const isChecked = currentAssignees.includes(w.id);
      const roleLabel = w.role === 'lead_worker' ? 'Thợ chính' : 'Thợ phụ';
      return `
              <label style="display:flex; align-items:center; justify-content:space-between; background:rgba(255, 255, 255, 0.02); border:1px solid var(--border-color); padding:10px 14px; border-radius:12px; cursor:pointer; transition:background-color var(--transition-fast);" onmouseover="this.style.backgroundColor='rgba(255,255,255,0.01)'" onmouseout="this.style.backgroundColor='transparent'">
                <div style="display:flex; align-items:center; gap:10px;">
                  <img src="${w.avatar}" style="width:28px; height:28px; border-radius:50%; object-fit:cover;">
                  <div>
                    <div style="font-size:0.85rem; font-weight:600; color:var(--text-primary);">${w.name}</div>
                    <div style="font-size:0.7rem; color:var(--text-muted);">${roleLabel}</div>
                  </div>
                </div>
                <input type="checkbox" name="project-assignee" value="${w.id}" ${isChecked ? 'checked' : ''} style="width:18px; height:18px; accent-color:var(--primary);">
              </label>
            `;
    }).join('')}
        </div>

        <div style="display:flex; gap:12px; margin-top:12px;">
          <button type="button" class="btn-secondary modal-close-btn" style="flex:1;">Hủy bỏ</button>
          <button type="submit" class="btn-primary" style="flex:1;">Lưu thay đổi</button>
        </div>
      </form>
    `;

    const modal = Modal.create('Giao Công Trình', html);

    document.getElementById('assign-project-owners-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const selectedCheckboxes = document.querySelectorAll('input[name="project-assignee"]:checked');
      const selectedIds = Array.from(selectedCheckboxes).map(cb => cb.value);

      // Save to DB
      const loadedDb = DB.load();
      const prj = loadedDb.projects.find(p => p.id === projectId);
      if (prj) {
        prj.assignees = selectedIds;

        // Add project history action
        const namesStr = selectedIds.map(id => {
          const u = loadedDb.users.find(usr => usr.id === id);
          return u ? u.name : id;
        }).join(', ') || 'Không có ai';

        const hist = {
          timestamp: new Date().toISOString(),
          action: `Cập nhật nhân sự phụ trách công trình: [${namesStr}]`,
          user: user.name
        };
        prj.history.push(hist);

        DB.save(loadedDb);
        DB.sbUpdateProject(prj.id, { assignees: prj.assignees });
        DB.sbInsertHistory(hist, prj.id);
        Toast.success('Cập nhật nhân sự phụ trách công trình thành công!');
        modal.close();
        onComplete();
      }
    });

    modal.element.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => modal.close());
    });
  },

  // 9.1 OPEN INDIVIDUAL DAILY LOG DETAILS MODAL
  openLogDetailModal(log, project) {
    const roleDisplay = log.reporterRole === 'lead_worker' ? 'Thợ chính' : log.reporterRole === 'assistant_worker' ? 'Thợ phụ' : log.reporterRole === 'kts' ? 'Thiết kế' : log.reporterRole === 'sales' ? 'Sale' : 'Khác';

    const html = `
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
          <div>
            <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary);">Chi Tiết Báo Cáo Ngày: ${log.date}</h4>
            <p style="font-size:0.8rem; color:var(--text-secondary); margin-top:2px;">
              Người gửi: <strong>${log.reporterName}</strong> (${roleDisplay}) ${DB.getLogSubmitter(log) ? ` | <strong style="color:#C084FC;">✍ ${this.escapeWorkerText(DB.getLogSubmitter(log).name || '')} báo cáo thay</strong>` : ''} ${log.approvedBy ? ` | Duyệt bởi: <strong>${log.approvedBy}</strong>` : ''}
            </p>
          </div>

        </div>

        ${log.items && log.items.length > 0 ? `
          <div>
            <label class="form-label" style="font-size:0.75rem; margin-bottom:8px;">Hạng mục chi tiết báo cáo</label>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${log.items.map(it => {
      const isDone = it.progress === 100 || it.isCompleted === true || it.isCompleted === 'true';
      const progressPercent = it.progress || (isDone ? 100 : 50);
      const statusColor = isDone ? 'var(--status-approved)' : 'var(--status-pending)';
      const statusIcon = isDone ? '<i class="fas fa-check-circle"></i>' : '<i class="fas fa-spinner fa-spin"></i>';

      let prevReportWork = '';
      if (!isDone && project && project.dailyLogs) {
        const prevLog = project.dailyLogs.find(l =>
          l.id !== log.id &&
          l.approved !== false &&
          new Date(l.createdAt || l.date) < new Date(log.createdAt || log.date) &&
          l.items && l.items.some(pIt =>
            (it.taskId && pIt.taskId === it.taskId) ||
            (pIt.room.trim() === it.room.trim() && pIt.item.trim() === it.item.trim())
          )
        );
        if (prevLog) {
          const pItem = prevLog.items.find(pIt =>
            (it.taskId && pIt.taskId === it.taskId) ||
            (pIt.room.trim() === it.room.trim() && pIt.item.trim() === it.item.trim())
          );
          if (pItem) {
            prevReportWork = pItem.todayWork || pItem.pendingNotes || '';
          }
        }
      }

      return `
                  <div style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.01) 100%); border: 1px solid rgba(255, 255, 255, 0.06); border-left: 3px solid ${statusColor}; border-radius:10px; padding:10px 14px; display:flex; flex-direction:column; gap:6px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span style="font-size:0.85rem; font-weight:700; color:var(--text-primary);">
                        ${this.isWholeRoomItem(it.item) ? it.room : `${it.room} ➔ <span style="color:var(--primary);">${it.item}</span>`} ${prevReportWork ? `<span style="font-size:0.75rem; color:var(--status-pending); font-weight:normal; font-style:italic; margin-left:4px;">(Lần trước: ${prevReportWork})</span>` : ''}
                      </span>
                      <span style="font-size:0.75rem; font-weight:700; color:${statusColor}; display:flex; align-items:center; gap:4px;">
                        ${statusIcon} ${isDone ? 'Đã hoàn thành' : 'Đang làm'}
                      </span>
                    </div>
                    
                    <div style="font-size:0.78rem; color:var(--text-secondary); line-height:1.4;">
                      <strong>Đã làm hôm nay:</strong> ${it.todayWork || 'Chưa ghi chú'}
                    </div>

                    ${!isDone ? `
                      <div style="display:flex; flex-direction:column; gap:4px; font-size:0.75rem; background:rgba(210, 144, 98, 0.05); border:1px dashed rgba(210, 144, 98, 0.2); padding:6px 10px; border-radius:6px; margin-top:2px;">
                        <div><strong>Việc còn lại:</strong> ${it.pendingNotes || 'Chưa ghi chú'}</div>
                        ${it.expectedCompletionDate ? `<div><strong>Dự kiến xong:</strong> <span style="color:var(--primary); font-weight:600;">${this.formatExpectedDateTime(it.expectedCompletionDate)}</span></div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
    }).join('')}
            </div>
          </div>
        ` : `
          <div>
            <label class="form-label" style="font-size:0.75rem;">Nội dung ghi chú báo cáo</label>
            <div style="background-color: var(--bg-primary); border:1px solid var(--border-color); border-radius:10px; padding:12px; font-size:0.85rem; color:var(--text-primary); line-height:1.5; white-space:pre-wrap;">${this.formatReportNote(log.note)}</div>
          </div>
        `}
        ${log.expectedCompletionDate ? `
          <div>
            <label class="form-label" style="font-size:0.75rem;">Thời gian hoàn thành dự kiến</label>
            <div style="background-color: rgba(197, 168, 128, 0.12); border:1px solid rgba(197, 168, 128, 0.3); border-radius:10px; padding:10px 12px; font-size:0.85rem; font-weight:600; color:var(--primary); width:max-content; display:flex; align-items:center; gap:6px;">
              <i class="fas fa-calendar-alt"></i> ${this.formatExpectedDateTime(log.expectedCompletionDate)}
            </div>
          </div>
        ` : ''}

        ${log.photos && log.photos.length > 0 ? `
          <div>
            <label class="form-label" style="font-size:0.75rem; margin-bottom:8px;">Hình ảnh thực tế đính kèm (${log.photos.length} ảnh)</label>
            <div class="report-photos-grid" style="grid-template-columns: repeat(3, 1fr);">
              ${log.photos.map(pUrl => `
                <div style="aspect-ratio:4/3; border-radius:8px; overflow:hidden; border:1px solid var(--border-color); cursor:zoom-in;">
                  <img src="${pUrl}" style="width:100%; height:100%; object-fit:cover;" onclick="window.showPhotoLightbox('${pUrl}')">
                </div>
              `).join('')}
            </div>
          </div>
        ` : `
          <div>
            <label class="form-label" style="font-size:0.75rem;">Hình ảnh thực tế</label>
            <p style="font-size:0.8rem; color:var(--text-muted);">Không đính kèm hình ảnh.</p>
          </div>
        `}
      </div>
    `;

    Modal.create('Chi Tiết Nhật Ký Báo Cáo', html);
  },

  openEditLogModal(project, log, user, onUpdate) {
    const isWorker = log.items && log.items.length > 0;
    let currentPhotos = [...(log.photos || [])];
    const db = DB.load();
    const leadWorkers = db.users.filter(u => u.role === 'lead_worker');

    const html = `
      <form id="edit-log-form" style="display:flex; flex-direction:column; gap:16px; max-height:80vh; overflow-y:auto; padding:4px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:8px;">
          <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary);"><i class="fas fa-edit"></i> Chỉnh Sửa Báo Cáo</h4>
          <p style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">Công trình: <strong>${project.name}</strong> • Ngày: ${log.date}</p>
        </div>

        ${user.role === 'assistant_worker' ? `
          <div style="${DB.getSelectedLeadWorkerForAssistant(user.id) ? 'display:none;' : ''}">
            <label class="form-label">Làm cùng thợ chính</label>
            <select id="edit-log-approver-id" class="form-select" ${DB.getSelectedLeadWorkerForAssistant(user.id) ? '' : 'required'}>
              ${leadWorkers.map(w => `<option value="${w.id}" ${log.approverId === w.id || DB.getSelectedLeadWorkerForAssistant(user.id) === w.id ? 'selected' : ''}>${w.name}</option>`).join('')}
              ${leadWorkers.length === 0 ? '<option value="" disabled>Không có thợ chính nào</option>' : ''}
            </select>
          </div>
        ` : ''}



        ${isWorker ? `
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <label class="form-label" style="font-size:0.8rem; font-weight:700; margin:0; color:var(--text-primary);">HẠNG MỤC THI CÔNG CHI TIẾT TRONG NGÀY</label>
              <button type="button" id="edit-btn-add-chk-item" class="btn-action" style="font-size:0.75rem; padding:6px 12px; border-radius:8px; background:linear-gradient(135deg, var(--status-pending), #B07C59); color:white; font-weight:700; cursor:pointer;">
                <i class="fas fa-plus"></i> Thêm hạng mục
              </button>
            </div>
            <div id="edit-checklist-items-list" style="display:flex; flex-direction:column; gap:14px;"></div>
          </div>
        ` : `
          <div>
            <label class="form-label">Nội dung ghi chú báo cáo</label>
            <textarea id="edit-log-note" class="form-textarea" placeholder="Nhập nội dung báo cáo..." required style="min-height:100px;">${log.note || ''}</textarea>
          </div>
        `}

        <div>
          <label class="form-label">Hình ảnh thực tế đính kèm (Bắt buộc tối thiểu 1 ảnh)</label>
          <div class="photo-uploader" id="edit-log-photo-uploader" style="margin-bottom:8px;">
            <i class="fas fa-camera"></i>
            <p style="font-size:0.85rem; margin-top:4px; font-weight:500;">Bấm chụp ảnh hoặc tải thêm tệp</p>
            <input type="file" id="edit-log-photo-file-input" accept="image/*" multiple style="display:none;">
          </div>
          <div class="upload-preview-container" id="edit-log-preview-container"></div>
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px;">
          <i class="fas fa-save"></i> Lưu Thay Đổi
        </button>
      </form>
    `;

    const modal = Modal.create('Chỉnh Sửa Nhật Ký Báo Cáo', html);

    if (isWorker) {
      const editContainer = modal.element.querySelector('#edit-checklist-items-list');
      const btnAddEditItem = modal.element.querySelector('#edit-btn-add-chk-item');

      if (editContainer) {
        if (log.items && log.items.length > 0) {
          log.items.forEach(it => {
            this.addChecklistItemRow(editContainer, it, project, user);
          });
        } else {
          this.addChecklistItemRow(editContainer, null, project, user);
        }

        if (btnAddEditItem) {
          btnAddEditItem.addEventListener('click', () => {
            this.addChecklistItemRow(editContainer, null, project, user);
          });
        }
      }
    }

    const previewContainer = modal.element.querySelector('#edit-log-preview-container');
    const uploader = modal.element.querySelector('#edit-log-photo-uploader');
    const fileInput = modal.element.querySelector('#edit-log-photo-file-input');

    const renderPreviews = () => {
      previewContainer.innerHTML = currentPhotos.map((url, idx) => `
        <div class="upload-preview-item" style="position:relative; width:80px; aspect-ratio:4/3; border-radius:8px; overflow:hidden; border:1px solid var(--border-color);">
          <img src="${url}" style="width:100%; height:100%; object-fit:cover;">
          <button type="button" class="upload-preview-remove btn-remove-edit-photo" data-idx="${idx}" style="position:absolute; top:2px; right:2px; background:rgba(0,0,0,0.6); color:white; border:none; border-radius:50%; width:20px; height:20px; display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:12px;">&times;</button>
        </div>
      `).join('');

      previewContainer.querySelectorAll('.btn-remove-edit-photo').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.getAttribute('data-idx'));
          currentPhotos.splice(idx, 1);
          renderPreviews();
        });
      });
    };

    renderPreviews();

    uploader.addEventListener('click', () => {
      fileInput.click();
    });

    this.bindPhotoUpload(fileInput, currentPhotos, renderPreviews);

    modal.element.querySelector('#edit-log-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const statusEl = modal.element.querySelector('input[name="edit-log-status"]:checked');
      const status = statusEl ? statusEl.value : (log.status || 'on_track');
      const expEl = modal.element.querySelector('#edit-log-expected-completion');
      let expectedDate = expEl ? expEl.value : '';
      if (!expectedDate && items && items.length > 0) {
        const validDates = items.map(it => it.expectedCompletionDate).filter(Boolean).sort();
        if (validDates.length > 0) expectedDate = validDates[validDates.length - 1];
      }

      if (currentPhotos.length < 1) {
        Toast.error('Yêu cầu bắt buộc đính kèm tối thiểu 1 ảnh thực tế.');
        return;
      }

      let note = '';
      let items = undefined;

      if (isWorker) {
        items = [];
        const rows = modal.element.querySelectorAll('.edit-log-item-row');

        const loadedDb = DB.load();
        const loadedProj = loadedDb.projects.find(p => p.id === project.id);

        rows.forEach(row => {
          const idx = parseInt(row.getAttribute('data-idx'));
          const originalItem = log.items[idx];

          const todayWork = row.querySelector('.edit-txt-today-work').value.trim();
          const progress = parseInt(row.querySelector('.edit-select-progress').value) || 50;
          const isCompleted = progress === 100;
          const pendingNotes = isCompleted ? '' : row.querySelector('.edit-txt-pending-notes').value.trim();
          const expectedCompletionDate = '';
          const taskId = row.getAttribute('data-task-id') || originalItem.taskId || '';

          const isAssistant = user && user.role === 'assistant_worker';
          const needsApproval = isAssistant && log.approved === false;

          // Sync to the existing task if we have a taskId AND report is approved (or created by non-assistant)
          if (taskId && loadedProj && !needsApproval) {
            const existingTask = loadedProj.subtasks.find(st => st.id === taskId);
            if (existingTask) {
              existingTask.status = isCompleted ? 'completed' : 'pending';
              existingTask.completedAt = isCompleted ? new Date().toISOString() : null;
              existingTask.items = [{
                progress: progress,
                pendingNotes: isCompleted ? '' : pendingNotes,
                expectedCompletionDate: isCompleted ? '' : expectedCompletionDate
              }];

              // Sync with Supabase
              DB.sbUpdateSubtask(taskId, {
                status: existingTask.status,
                completed_at: existingTask.completedAt,
                items: existingTask.items
              });
            }
          }

          items.push({
            room: originalItem.room,
            item: originalItem.item,
            todayWork,
            progress,
            isCompleted,
            pendingNotes: isCompleted ? '' : pendingNotes,
            expectedCompletionDate: isCompleted ? '' : expectedCompletionDate,
            taskId
          });
        });

        // Save local DB with synced subtasks
        DB.save(loadedDb);

        // Generate text note summary for old compatibility
        note = items.map(it => {
          return `${this.formatScopeTitle(it.room, it.item)}: ${it.todayWork || 'Thi công'}\n` +
            (it.isCompleted ? '  + Trạng thái: Đã hoàn thành xong ✅' : `  + Việc còn lại: ${it.pendingNotes}`);
        }).join('\n\n');

      } else {
        note = modal.element.querySelector('#edit-log-note').value;
      }

      const approverEl = modal.element.querySelector('#edit-log-approver-id');
      const approverId = approverEl ? approverEl.value : undefined;
      const success = DB.editDailyLog(project.id, log.id, note, status, expectedDate, currentPhotos, items, user.id, approverId);
      if (success) {
        Toast.success('Cập nhật báo cáo thành công.');
        modal.close();
        onUpdate();
      } else {
        Toast.error('Chỉnh sửa báo cáo thất bại.');
      }
    });
  },
  // 10. OPEN ASSIGN SUBTASK MODAL FOR MANAGER
  openAssignTaskModal(projectId, user, onTaskAdded) {
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const roleTitle = user.role === 'manager' ? 'Sếp' : user.role === 'kts' ? 'KTS' : user.role === 'sales' ? 'Sale' : 'MKT';

    if (!project) return;

    // Check if project has scope items
    const hasScope = project.scope && project.scope.length > 0;

    const html = `
      <div style="display:flex; flex-direction:column; gap:16px; max-height:85vh; overflow-y:auto; padding:4px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
          <h4 style="font-family:var(--font-title); font-size:1.1rem; color:var(--text-primary); margin:0;"><i class="fas fa-tasks"></i> Giao Nhiệm Vụ Theo Hạng Mục</h4>
        </div>

        ${!hasScope ? `
          <div style="text-align:center; padding:24px 12px; background:rgba(255,255,255,0.02); border-radius:12px; border:1px dashed var(--border-color);">
            <i class="fas fa-info-circle" style="font-size:2rem; color:var(--primary); margin-bottom:12px;"></i>
            <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:14px;">Công trình này chưa được thiết lập hạng mục thi công (phòng/nội thất).</p>
            <button type="button" id="btn-assign-goto-edit" class="btn-primary" style="width:auto; padding:8px 16px; font-size:0.8rem; height:auto;">
              <i class="fas fa-edit"></i> Đi thiết lập hạng mục ngay
            </button>
          </div>
        ` : `
          <!-- Search/Filter Input -->
          <div style="position:relative;">
            <input type="text" id="assign-scope-search" class="form-input" placeholder="Tìm kiếm phòng hoặc nội thất..." style="padding-left:36px; height:38px; font-size:0.82rem;">
            <i class="fas fa-search" style="position:absolute; left:12px; top:11px; color:var(--text-muted); font-size:0.85rem;"></i>
          </div>

          <!-- Scope Columns/Sections -->
          <div style="display:flex; flex-direction:column; gap:16px;" id="assign-scope-groups-container">
            <!-- Will be populated dynamically by renderScopeGroups -->
          </div>
        `}
      </div>
    `;

    const modal = Modal.create('Giao Nhiệm Vụ', html);

    // Bind edit project link if no scope
    const btnGotoEdit = document.getElementById('btn-assign-goto-edit');
    if (btnGotoEdit) {
      btnGotoEdit.addEventListener('click', () => {
        modal.close();
        this.openEditProjectModal(projectId, user, () => {
          this.openAssignTaskModal(projectId, user, onTaskAdded);
        });
      });
    }

    if (hasScope) {
      const searchInput = document.getElementById('assign-scope-search');
      const groupsContainer = document.getElementById('assign-scope-groups-container');

      const renderScopeGroups = () => {
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        const currentDb = DB.load();
        const currentProject = currentDb.projects.find(p => p.id === projectId);
        if (!currentProject) return;

        // Group project scope items into the 3 statuses
        const unassigned = [];
        const inProgress = [];
        const completed = [];

        const uniqueRooms = [...new Set(currentProject.scope.map(s => s.room.trim()))];
        const allScopes = [];
        uniqueRooms.forEach(room => {
          allScopes.push({ room, item: 'Cả phòng' });
          currentProject.scope.filter(sc => sc.room.trim() === room).forEach(sc => {
            if (sc.item.trim() !== 'Cả phòng') {
              allScopes.push({ room, item: sc.item.trim() });
            }
          });
        });

        allScopes.forEach(sc => {
          const room = sc.room.trim();
          const item = sc.item.trim();

          // Filter by search query if present
          if (query && !room.toLowerCase().includes(query) && !item.toLowerCase().includes(query)) {
            return;
          }

          // Find matched tasks for this scope item
          const matchedTasks = currentProject.subtasks.filter(st => st.title.startsWith(`[${room} - ${item}]:`));

          const scopeInfo = {
            room,
            item,
            tasks: matchedTasks
          };

          if (matchedTasks.length === 0) {
            unassigned.push(scopeInfo);
          } else if (matchedTasks.every(t => t.status === 'completed')) {
            completed.push(scopeInfo);
          } else {
            inProgress.push(scopeInfo);
          }
        });

        const renderSection = (title, items, badgeColor, badgeBg, themeClass) => {
          if (items.length === 0) return '';

          // Group items by Room
          const roomMap = {};
          items.forEach(sc => {
            if (!roomMap[sc.room]) roomMap[sc.room] = [];
            roomMap[sc.room].push(sc);
          });

          return `
            <div class="scope-group-section" style="margin-bottom:12px;">
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px; padding-bottom:4px; border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="font-weight:700; font-size:0.8rem; color:${badgeColor}; text-transform:uppercase; letter-spacing:0.5px;">${title}</span>
                <span style="background:${badgeBg}; color:${badgeColor}; font-size:0.7rem; font-weight:700; padding:2px 8px; border-radius:10px;">${items.length}</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${Object.entries(roomMap).map(([roomName, roomScopes]) => {
            return `
                    <div class="assign-room-card" style="background:linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%); border:1px solid var(--border-color); border-left:4px solid ${badgeColor}; border-radius:12px; padding:10px 12px; display:flex; flex-direction:column; gap:8px; box-shadow:0 2px 8px rgba(0,0,0,0.15);">
                      <div style="font-weight:700; font-size:0.86rem; color:var(--text-primary); border-bottom:1px solid rgba(255,255,255,0.05); padding-bottom:6px; display:flex; align-items:center; gap:6px;">
                        <i class="fas fa-folder-open" style="color:var(--primary); font-size:0.85rem;"></i> ${roomName}
                      </div>

                      <div style="display:flex; flex-direction:column; gap:6px;">
                        ${roomScopes.map(sc => {
              const isWholeRoom = sc.item === 'Cả phòng';
              return `
                            <div class="scope-task-card" data-room="${sc.room}" data-item="${sc.item}" style="background:${isWholeRoom ? 'rgba(197,168,128,0.08)' : 'var(--bg-secondary)'}; border:1px solid ${isWholeRoom ? 'rgba(197,168,128,0.3)' : 'var(--border-color)'}; border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:6px;">
                              <div style="display:flex; justify-content:space-between; align-items:center;">
                                <span style="font-weight:700; font-size:0.8rem; color:${isWholeRoom ? 'var(--primary)' : 'var(--text-primary)'};">
                                  ${isWholeRoom ? `
                                    <i class="fas fa-tasks" style="color:var(--primary); margin-right:4px;"></i> CÔNG VIỆC CÒN LẠI
                                  ` : `
                                    <i class="fas fa-cube" style="color:var(--text-muted); margin-right:4px; font-size:0.75rem;"></i> ${sc.item}
                                  `}
                                </span>
                                <button type="button" class="btn-trigger-inline-add" style="background:none; border:none; color:var(--primary); cursor:pointer; font-size:0.75rem; font-weight:600; display:flex; align-items:center; gap:4px;">
                                  <i class="fas fa-plus-circle"></i> + Giao thêm việc
                                </button>
                              </div>

                              <!-- Matched subtasks list -->
                              ${sc.tasks.length > 0 ? `
                                <div style="display:flex; flex-direction:column; gap:4px; background:var(--bg-input); padding:6px 8px; border-radius:6px; border:1px solid var(--border-color);">
                                  ${sc.tasks.map(st => {
                const splitNotes = st.title.split(']:')[1];
                const notes = splitNotes ? splitNotes.trim() : st.title;
                const assignedWorker = currentDb.users.find(u => u.id === st.assignedTo);
                const workerName = assignedWorker ? assignedWorker.name : 'Chưa rõ';
                const isDone = st.status === 'completed';
                return `
                                      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding:2px 0;">
                                        <div style="display:flex; align-items:center; gap:6px; flex:1; min-width:0; padding-right:8px;">
                                          ${isDone
                    ? '<i class="fas fa-check-circle" style="color:var(--status-approved); flex-shrink:0; font-size:0.75rem;"></i>'
                    : '<i class="fas fa-circle-notch fa-spin" style="color:var(--status-pending); flex-shrink:0; font-size:0.75rem;"></i>'
                  }
                                          <span style="color:var(--text-secondary); line-height:1.4; word-break:break-word;">
                                            <strong>${workerName}</strong>: ${notes}
                                          </span>
                                        </div>
                                        <button type="button" class="btn-delete-scope-task" data-taskid="${st.id}" style="background:none; border:none; color:var(--status-rejected); cursor:pointer; font-size:0.75rem; padding:2px; display:flex; align-items:center;" title="Xóa nhiệm vụ">
                                          <i class="fas fa-trash-alt"></i>
                                        </button>
                                      </div>
                                    `;
              }).join('')}
                                </div>
                              ` : ''}

                              <!-- Inline form to add task -->
                              <div class="inline-add-task-form-container" style="display:none; background:var(--bg-secondary); border:1px solid var(--border-color); box-shadow:var(--shadow-sm); padding:8px; border-radius:6px; margin-top:4px;">
                                <div style="display:flex; flex-direction:column; gap:6px;">
                                  <div>
                                    <label class="form-label" style="font-size:0.7rem; margin-bottom:2px; color:var(--text-primary); font-weight:700;">Chọn thợ phụ trách</label>
                                    <select class="form-select inline-worker-select" style="height:32px; font-size:0.75rem; padding:2px 6px;">
                                      <option value="">-- Chọn thợ --</option>
                                      ${workers.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}
                                    </select>
                                  </div>
                                  <div>
                                    <label class="form-label" style="font-size:0.7rem; margin-bottom:2px; color:var(--text-primary); font-weight:700;">Chi tiết công việc bàn giao</label>
                                    <input type="text" class="form-input inline-notes-input" placeholder="Ví dụ: cắt CNC, ráp khung, sơn..." style="height:32px; font-size:0.75rem; padding-left:8px;">
                                  </div>
                                  <div style="display:flex; gap:6px; justify-content:flex-end; margin-top:2px;">
                                    <button type="button" class="btn-cancel-inline-task" style="padding:4px 10px; font-size:0.7rem; border-radius:6px; background:var(--bg-input); color:var(--text-primary); border:1px solid var(--border-color); cursor:pointer;">Hủy</button>
                                    <button type="button" class="btn-submit-inline-task" data-room="${sc.room}" data-item="${sc.item}" style="padding:4px 10px; font-size:0.7rem; border-radius:6px; background:var(--primary); color:white; border:none; cursor:pointer;">Giao việc</button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          `;
            }).join('')}
                      </div>
                    </div>
                  `;
          }).join('')}
              </div>
            </div>
          `;
        };

        let finalHtml = '';

        // 1. In Progress
        finalHtml += renderSection('Đang thi công', inProgress, 'var(--status-pending)', 'rgba(235, 147, 50, 0.15)', 'in_progress');

        // 2. Unassigned
        finalHtml += renderSection('Chưa giao việc', unassigned, 'var(--text-muted)', 'rgba(156, 163, 175, 0.15)', 'unassigned');

        // 3. Completed
        finalHtml += renderSection('Đã hoàn thành', completed, 'var(--status-approved)', 'rgba(46, 204, 113, 0.15)', 'completed');

        if (inProgress.length === 0 && unassigned.length === 0 && completed.length === 0) {
          finalHtml = `<p style="text-align:center; font-size:0.8rem; color:var(--text-muted); padding:16px;">Không tìm thấy hạng mục nào khớp với bộ lọc.</p>`;
        }

        groupsContainer.innerHTML = finalHtml;

        // Bind interactive event listeners for newly rendered list
        // 1. Toggle add form
        groupsContainer.querySelectorAll('.btn-trigger-inline-add').forEach(btn => {
          btn.addEventListener('click', () => {
            const card = btn.closest('.scope-task-card');
            const form = card.querySelector('.inline-add-task-form-container');
            btn.style.display = 'none';
            form.style.display = 'block';

            // Focus on notes input
            const input = form.querySelector('.inline-notes-input');
            if (input) input.focus();
          });
        });

        // 2. Cancel add form
        groupsContainer.querySelectorAll('.btn-cancel-inline-task').forEach(btn => {
          btn.addEventListener('click', () => {
            const card = btn.closest('.scope-task-card');
            const form = card.querySelector('.inline-add-task-form-container');
            const triggerBtn = card.querySelector('.btn-trigger-inline-add');
            form.style.display = 'none';
            triggerBtn.style.display = 'flex';
          });
        });

        // 3. Submit new task
        groupsContainer.querySelectorAll('.btn-submit-inline-task').forEach(btn => {
          btn.addEventListener('click', async () => {
            const card = btn.closest('.scope-task-card');
            const workerId = card.querySelector('.inline-worker-select').value;
            const notes = card.querySelector('.inline-notes-input').value.trim();
            const room = btn.getAttribute('data-room');
            const item = btn.getAttribute('data-item');

            if (!workerId) {
              Toast.error('Vui lòng chọn thợ phụ trách.');
              return;
            }
            if (!notes) {
              Toast.error('Vui lòng nhập nội dung công việc.');
              return;
            }

            const title = `[${room} - ${item}]: ${notes}`;
            const newTask = {
              id: 'sub_' + Math.random().toString(36).substr(2, 9),
              title: title,
              assignedTo: workerId,
              status: 'pending',
              type: 'normal'
            };
            const workerName = (DB.load().users.find(u => u.id === workerId) || { name: 'Thợ' }).name;
            const hist = {
              timestamp: new Date().toISOString(),
              action: `${roleTitle} giao việc: "${title}" (Giao cho: ${workerName})`,
              user: user.name
            };

            btn.disabled = true;
            btn.textContent = 'Đang lưu...';
            try {
              await DB.addSubtask(projectId, newTask, hist);
            } catch (err) {
              Toast.error(err.message);
              btn.disabled = false;
              btn.textContent = 'Giao việc';
              return;
            }
            PushNotifications.emitEvent('task_assigned', {
              task_id: newTask.id,
              project_id: projectId,
              actor_id: user.id
            });
            Toast.success('Giao việc thành công!');
            renderScopeGroups();
            if (onTaskAdded) onTaskAdded();
          });
        });

        // 4. Delete task
        groupsContainer.querySelectorAll('.btn-delete-scope-task').forEach(btn => {
          btn.addEventListener('click', async () => {
            const taskId = btn.getAttribute('data-taskid');
            if (!confirm('Bạn có chắc chắn muốn xóa nhiệm vụ này?')) return;
            btn.disabled = true;
            try {
              await DB.deleteSubtask(projectId, taskId, user.id);
            } catch (err) {
              Toast.error(err.message);
              btn.disabled = false;
              return;
            }
            Toast.success('Đã xóa nhiệm vụ!');
            renderScopeGroups();
            if (onTaskAdded) onTaskAdded();
          });
        });
      };

      // Initial render
      renderScopeGroups();

      // Search event listener
      if (searchInput) {
        searchInput.addEventListener('input', () => {
          renderScopeGroups();
        });
      }
    }
  },

  // 10.1 OPEN ASSIGN EXISTING TASK MODAL FOR KTS
  openAssignExistingTaskModal(projectId, taskId, onAssigned) {
    const db = DB.load();
    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const project = db.projects.find(p => p.id === projectId);
    const task = project ? project.subtasks.find(st => st.id === taskId) : null;

    if (!task) return;

    const html = `
      <form id="assign-existing-task-form" style="display:flex; flex-direction:column; gap:16px;">
        <div style="border-bottom:1px solid var(--border-color); padding-bottom:8px; margin-bottom:8px;">
          <label class="form-label" style="font-size:0.75rem; color:var(--text-secondary);">Nhiệm vụ cần phân công</label>
          <span style="font-size:0.95rem; font-weight:700; color:var(--text-primary); line-height:1.4; display:block; margin-top:2px;">
            ${this.formatReportNote(task.title)}
          </span>
        </div>

        <div>
          <label class="form-label">Chọn nhân sự phụ trách xử lý</label>
          <select id="assign-existing-worker" class="form-select" required>
            <option value="">-- Chọn thợ --</option>
            ${workers.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}
          </select>
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px; background:linear-gradient(135deg, var(--primary), #9E815B);">
          Xác Nhận Phân Công
        </button>
      </form>
    `;

    const modal = Modal.create('Phân Công Nhiệm Vụ', html);

    const assignForm = document.getElementById('assign-existing-task-form');
    assignForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const workerId = document.getElementById('assign-existing-worker').value;
      if (!workerId) { Toast.error('Vui lòng chọn thợ phụ trách.'); return; }
      const worker = db.users.find(u => u.id === workerId);
      const currentUser = DB.getCurrentUser();
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Phân công nhiệm vụ "${task.title}" cho: ${worker ? worker.name : 'Chưa rõ'}`,
        user: currentUser.name
      };
      const submitBtn = assignForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        await DB.updateSubtask(projectId, taskId, { assignedTo: workerId }, { assigned_to: workerId }, hist);
      } catch (err) {
        Toast.error(err.message);
        submitBtn.disabled = false;
        return;
      }
      PushNotifications.emitEvent('task_assigned', {
        task_id: taskId,
        project_id: projectId,
        actor_id: currentUser.id
      });
      Toast.success('Đã giao nhiệm vụ thành công!');
      modal.close();
      onAssigned();
    });
  },

  // 10.2 OPEN EDIT SUBTASK MODAL FOR MANAGER/KTS
  openEditSubtaskModal(projectId, taskId, user, onComplete) {
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    const task = project ? project.subtasks.find(st => st.id === taskId) : null;
    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');

    if (!task) return;

    // The room is stored as a "[Phòng - Hạng mục]: " prefix of the title. Edit it with a
    // picker and the task text separately, so a typo can never detach a task from its room.
    const escape = value => this.escapeWorkerText(value);
    const prefixMatch = String(task.title || '').match(/^\s*\[([^\]]+)\]:\s*(.*)$/s);
    const currentPrefix = prefixMatch ? prefixMatch[1].trim() : '';
    const currentText = prefixMatch ? prefixMatch[2] : String(task.title || '');
    const prefixLabel = prefix => {
      const [room, ...rest] = prefix.split(' - ');
      const item = rest.join(' - ');
      return !item || this.isWholeRoomItem(item) ? room : `${room} · ${item}`;
    };
    const prefixOptions = [];
    const addPrefix = prefix => { if (prefix && !prefixOptions.includes(prefix)) prefixOptions.push(prefix); };
    addPrefix(currentPrefix);
    (project.scope || []).forEach(sc => {
      const room = String(sc.room || '').trim();
      if (!room) return;
      addPrefix(`${room} - Cả phòng`);
      const item = String(sc.item || '').trim();
      if (item && item !== 'Cả phòng') addPrefix(`${room} - ${item}`);
    });

    const html = `
      <form id="edit-subtask-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Phòng / Hạng mục</label>
          <select id="edit-subtask-room" class="form-select">
            ${prefixOptions.map(p => `<option value="${escape(p)}" ${p === currentPrefix ? 'selected' : ''}>${escape(prefixLabel(p))}</option>`).join('')}
            <option value="" ${currentPrefix ? '' : 'selected'}>Không gắn phòng</option>
          </select>
        </div>

        <div>
          <label class="form-label">Nội dung công việc</label>
          <input type="text" id="edit-subtask-title" class="form-input" value="${escape(currentText)}" required style="padding-left:14px;">
        </div>

        <div>
          <label class="form-label">Giao nhân sự phụ trách</label>
          <select id="edit-subtask-worker" class="form-select" required>
            <option value="">-- Chưa giao --</option>
            ${workers.map(w => `<option value="${w.id}" ${task.assignedTo === w.id ? 'selected' : ''}>${w.name}</option>`).join('')}
          </select>
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px; background:linear-gradient(135deg, var(--primary), #9E815B);">Cập Nhật Nhiệm Vụ</button>
      </form>
    `;

    const modal = Modal.create('Chỉnh Sửa Nhiệm Vụ', html);

    const editForm = document.getElementById('edit-subtask-form');
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = document.getElementById('edit-subtask-title').value.trim();
      const prefix = document.getElementById('edit-subtask-room').value;
      const workerId = document.getElementById('edit-subtask-worker').value;
      if (!text) { Toast.error('Vui lòng nhập nội dung công việc.'); return; }
      const nameCheck = DB.checkTaskName(text, prefix.split(' - ')[0]);
      if (nameCheck && nameCheck.level === 'block') { Toast.error(this.escapeWorkerText(nameCheck.message)); return; }
      const title = prefix ? `[${prefix}]: ${text}` : text;

      const loadedDb = DB.load();
      const loadedTask = loadedDb.projects.find(p => p.id === projectId)?.subtasks?.find(st => st.id === taskId);
      if (!loadedTask) { Toast.error('Không tìm thấy nhiệm vụ.'); return; }
      const oldTitle = loadedTask.title;
      const oldAssigned = loadedTask.assignedTo;
      const nameOf = id => id ? ((loadedDb.users.find(u => u.id === id) || {}).name || 'Chưa rõ') : 'Chưa giao';

      const hist = {
        timestamp: new Date().toISOString(),
        action: `Sửa nhiệm vụ "${oldTitle}" -> "${title}" (Người làm: ${nameOf(oldAssigned)} -> ${nameOf(workerId)})`,
        user: user.name
      };

      const submitBtn = editForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        await DB.updateSubtask(projectId, taskId,
          { title, assignedTo: workerId },
          { title, assigned_to: workerId },
          hist);
      } catch (err) {
        Toast.error(err.message);
        submitBtn.disabled = false;
        return;
      }
      if (workerId && workerId !== oldAssigned) {
        PushNotifications.emitEvent('task_assigned', {
          task_id: taskId,
          project_id: projectId,
          actor_id: user.id
        });
      }
      Toast.success('Cập nhật nhiệm vụ thành công!');
      modal.close();
      onComplete();
    });
  },

  initScopeEditor(container, initialScope = null) {
    const roomsList = [];
    if (initialScope && initialScope.length > 0) {
      initialScope.forEach(s => {
        if (!roomsList.includes(s.room)) {
          roomsList.push(s.room);
        }
      });
    }

    const render = () => {
      container.innerHTML = `
        <div style="display:block;">
          <!-- Add new Room inline panel -->
          <div style="display:flex; gap:10px; background:rgba(255,255,255,0.03); padding:12px; border-radius:12px; border:1px dashed var(--border-color); margin-bottom:12px; align-items:center;">
            <div style="flex:1;">
              <input type="text" id="scope-add-name" class="form-input" placeholder="Tên phòng / Hạng mục (VD: Phòng ngủ 1, Bếp, Cửa tầng 2...)" style="height:40px; font-size:0.85rem; padding-left:12px; margin:0; width:100%;">
            </div>
            <button type="button" id="scope-btn-add-room" class="btn-primary" style="width:90px; flex-shrink:0; font-size:0.82rem; margin:0; height:40px; padding:0 12px; display:flex; align-items:center; justify-content:center; gap:6px;"><i class="fas fa-plus"></i> Thêm</button>
          </div>

          <!-- List of rooms -->
          <div id="scope-accordion-list" style="max-height:260px; overflow-y:auto; padding:2px; display:flex; flex-direction:column; gap:8px;">
            ${roomsList.map((room, idx) => `
              <div class="scope-room-card" data-room="${room}" style="border:1px solid var(--border-color); border-radius:10px; padding:10px 14px; background:var(--bg-secondary); display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:700; font-size:0.85rem; color:var(--text-primary); display:flex; align-items:center; gap:8px;">
                  <i class="fas fa-folder-open" style="color:var(--primary); font-size:0.85rem;"></i>
                  <span>${room}</span>
                </span>
                <button type="button" class="scope-btn-delete-room" data-idx="${idx}" style="background:none; border:none; color:var(--status-rejected); cursor:pointer; font-size:0.85rem; padding:4px;" title="Xóa phòng này">
                  <i class="fas fa-trash-alt"></i>
                </button>
              </div>
            `).join('')}
            ${roomsList.length === 0 ? '<p style="text-align:center; font-size:0.8rem; color:var(--text-muted); margin:12px 0;">Chưa thiết lập phòng/hạng mục nào.</p>' : ''}
          </div>
        </div>
      `;

      // Bind Delete Room button
      container.querySelectorAll('.scope-btn-delete-room').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-idx'));
          const room = roomsList[idx];
          if (confirm(`Bạn có chắc chắn muốn XÓA phòng "${room}" khỏi danh sách thi công?`)) {
            roomsList.splice(idx, 1);
            render();
          }
        });
      });

      // Bind Add Room Button
      const btnAdd = document.getElementById('scope-btn-add-room');
      const inputName = document.getElementById('scope-add-name');
      if (btnAdd && inputName) {
        // Enter adds the room instead of submitting the surrounding project form.
        inputName.addEventListener('keydown', e => {
          if (e.key !== 'Enter' || e.isComposing) return;
          e.preventDefault();
          btnAdd.click();
          const again = document.getElementById('scope-add-name');
          if (again) again.focus();
        });
        btnAdd.addEventListener('click', () => {
          const name = inputName.value.trim();
          if (!name) {
            Toast.error('Vui lòng nhập tên phòng hoặc hạng mục!');
            return;
          }
          if (roomsList.includes(name)) {
            Toast.error('Phòng/Hạng mục này đã tồn tại!');
            return;
          }

          roomsList.push(name);
          inputName.value = '';
          render();
        });
      }
    };

    render();

    return {
      getSelectedScope() {
        return roomsList.map(r => ({ room: r, item: 'Cả phòng' }));
      }
    };
  },

  openCreateProjectModal(user, onCreateSuccess) {

    const html = `
      <form id="create-project-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Tên công trình nội thất</label>
          <input type="text" id="new-prj-name" class="form-input" placeholder="" required style="padding-left:14px;">
        </div>

        <!-- 2-level Scope of work collapsible accordion editor -->
        <div>
          <label class="form-label" style="color:var(--primary); font-weight:700; display:flex; align-items:center; gap:6px;"><i class="fas fa-list-check"></i> Thiết lập Hạng mục thi công</label>
          <div id="new-project-scope-container"></div>
        </div>

        <div style="background-color: rgba(188, 156, 116, 0.08); padding: 14px; border-radius: 12px; border: 1px dashed var(--primary); margin-top: 4px;">
          <label class="form-label" style="margin-bottom:6px; font-weight:700; color:var(--primary); display:flex; align-items:center; gap:6px;"><i class="fas fa-calendar-alt"></i> Hạn hoàn thành tổng (Deadline)</label>
          <input type="date" id="new-prj-deadline" class="form-input" required style="padding-left:14px; border-color: var(--primary);">
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px;">Tạo Thẻ Công Trình</button>
      </form>
    `;

    const modal = Modal.create('Thêm Mới Công Trình', html);

    // Initialize scope editor
    const scopeContainer = document.getElementById('new-project-scope-container');
    const scopeEditor = this.initScopeEditor(scopeContainer);

    // Default date is today + 10 days
    const d = new Date();
    d.setDate(d.getDate() + 10);
    document.getElementById('new-prj-deadline').value = d.toISOString().split('T')[0];

    const createForm = document.getElementById('create-project-form');
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (createForm.querySelector('button[type="submit"]').disabled) return; // already saving
      const name = document.getElementById('new-prj-name').value.trim();
      if (!name) { Toast.error('Vui lòng nhập tên công trình.'); return; }
      const deadline = document.getElementById('new-prj-deadline').value;

      const assignees = [];

      const scope = scopeEditor.getSelectedScope();

      const loadedDb = DB.load();

      // Get assignees names for history action text
      const namesStr = assignees.map(id => {
        const u = loadedDb.users.find(usr => usr.id === id);
        return u ? u.name : id;
      }).join(', ') || 'Chưa gán';

      const newPrj = {
        id: 'prj_' + Math.random().toString(36).substr(2, 9),
        name: name,
        step: 1, // Khảo Sát
        deadline: deadline,
        originalDeadline: deadline,
        isFrozen: false,
        freezeReason: null,
        freezeStartedAt: null,
        totalFreezeTime: 0,
        isRework: false,
        isSmallScope: false,
        subtasks: [],
        dailyLogs: [],
        assignees: assignees,
        scope: scope,
        history: [
          { timestamp: new Date().toISOString(), action: `Khởi tạo công trình. Nhân sự phụ trách: [${namesStr}]`, user: user.name }
        ]
      };

      loadedDb.projects.push(newPrj);
      DB.save(loadedDb);
      const submitBtn = createForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang lưu...';
      try {
        await DB.sbInsertProject(newPrj);
      } catch (err) {
        // Not on the server: drop the local copy and keep the form open so nothing typed is lost.
        const rollbackDb = DB.load();
        rollbackDb.projects = rollbackDb.projects.filter(p => p.id !== newPrj.id);
        DB.save(rollbackDb);
        Toast.error(DB.saveError(err, 'Chưa lưu được công trình lên máy chủ').message);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Tạo Thẻ Công Trình';
        return;
      }
      DB.logHistory(newPrj.history[0], newPrj.id);
      PushNotifications.emitEvent('project_created', {
        project_id: newPrj.id,
        actor_id: user.id
      });
      Toast.success('Đã tạo công trình mới.');
      modal.close();
      onCreateSuccess();
    });
  },

  // 11.1 OPEN EDIT PROJECT MODAL FOR MANAGER
  // ---- Dời hạn công trình ------------------------------------------------
  canPostponeDeadline(user, project) {
    return !!user && !!project && !project.isCompleted && !DB.isWorkshopProject(project)
      && ['manager', 'kts', 'sales'].includes(user.role);
  },

  deadlineChangesBadge(project) {
    const n = DB.countDeadlineChanges(project);
    return n ? `<span class="deadline-moved-badge" title="Số lần đã dời hạn (xem lý do trong Nhật ký hệ thống)"><i class="fas fa-clock-rotate-left"></i> Đã dời ${n} lần</span>` : '';
  },

  openPostponeDeadlineModal(projectId, user, onDone) {
    const project = DB.getProject(projectId);
    if (!project) { Toast.error('Không tìm thấy công trình.'); return; }
    const esc = value => this.escapeWorkerText(value);
    const vnToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const addDays = (iso, n) => {
      const d = new Date(`${iso}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };
    const pretty = iso => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || 'chưa đặt';
      const d = new Date(`${iso}T12:00:00Z`);
      const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' }).format(d);
      return `${weekday}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    };
    const current = /^\d{4}-\d{2}-\d{2}$/.test(project.deadline || '') ? project.deadline : vnToday;
    // Count from the later of the current deadline and today, so an overdue project
    // never gets a "new" deadline that is already in the past.
    const base = current > vnToday ? current : vnToday;
    const reasons = ['Khách đổi thiết kế', 'Chờ vật tư / phụ kiện', 'Phát sinh hạng mục', 'Thiếu thợ', 'Mặt bằng chưa sẵn sàng'];
    const moved = DB.countDeadlineChanges(project);

    const modal = Modal.create('Dời hạn công trình', `
      <form id="postpone-deadline-form" class="postpone-form">
        <div class="postpone-current">
          <b>${esc(project.name)}</b>
          <span>Hạn hiện tại: <strong>${esc(pretty(project.deadline))}</strong></span>
          <span>Hạn gốc: ${esc(pretty(project.originalDeadline))}${moved ? ` · đã dời ${moved} lần` : ''}</span>
        </div>

        <label class="form-label">Dời thêm <span class="postpone-hint">(tính từ ${base === current ? 'hạn hiện tại' : 'hôm nay, vì hạn đã qua'})</span></label>
        <div class="postpone-chips" id="postpone-quick">
          <button type="button" class="postpone-chip" data-days="3">+3 ngày</button>
          <button type="button" class="postpone-chip" data-days="7">+7 ngày</button>
          <button type="button" class="postpone-chip" data-days="14">+14 ngày</button>
        </div>
        <label class="form-label" for="postpone-date">Hoặc chọn ngày</label>
        <input type="date" id="postpone-date" class="form-input" style="padding-left:14px;">
        <p class="postpone-preview" id="postpone-preview">Chưa chọn hạn mới.</p>

        <label class="form-label" for="postpone-reason">Lý do dời hạn <span style="color:var(--status-rejected);">*</span></label>
        <div class="postpone-chips" id="postpone-reasons">
          ${reasons.map(r => `<button type="button" class="postpone-chip" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
        </div>
        <textarea id="postpone-reason" class="form-textarea" rows="2" placeholder="Ghi rõ lý do để Sếp và đội nắm được…"></textarea>

        <button type="submit" class="btn-primary">Lưu hạn mới</button>
      </form>`);

    const form = modal.element.querySelector('#postpone-deadline-form');
    const dateInput = form.querySelector('#postpone-date');
    const preview = form.querySelector('#postpone-preview');
    const reasonInput = form.querySelector('#postpone-reason');
    const drawPreview = () => {
      form.querySelectorAll('[data-days]').forEach(b => b.classList.toggle('is-on', addDays(base, Number(b.dataset.days)) === dateInput.value));
      const value = dateInput.value;
      if (!value) { preview.textContent = 'Chưa chọn hạn mới.'; preview.className = 'postpone-preview'; return; }
      const diff = Math.round((new Date(`${value}T12:00:00Z`) - new Date(`${current}T12:00:00Z`)) / 86400000);
      const change = diff === 0 ? 'trùng hạn hiện tại' : diff > 0 ? `lùi ${diff} ngày so với hạn hiện tại` : `sớm hơn ${-diff} ngày so với hạn hiện tại`;
      preview.innerHTML = `Hạn mới: <strong>${esc(pretty(value))}</strong> (${esc(change)})`;
      preview.className = `postpone-preview ${diff === 0 ? 'is-warn' : 'is-ok'}`;
    };
    form.querySelector('#postpone-quick').addEventListener('click', e => {
      const b = e.target.closest('[data-days]');
      if (!b) return;
      dateInput.value = addDays(base, Number(b.dataset.days));
      drawPreview();
    });
    dateInput.addEventListener('change', drawPreview);
    dateInput.addEventListener('input', drawPreview);
    form.querySelector('#postpone-reasons').addEventListener('click', e => {
      const b = e.target.closest('[data-reason]');
      if (!b) return;
      const text = b.dataset.reason;
      const now = reasonInput.value.trim();
      if (!now.includes(text)) reasonInput.value = now ? `${now}; ${text}` : text;
      b.classList.add('is-on');
      reasonInput.focus();
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn.disabled) return;
      if (!dateInput.value) { Toast.error('Vui lòng chọn hạn mới.'); return; }
      if (dateInput.value === project.deadline) { Toast.error('Hạn mới đang trùng với hạn hiện tại.'); return; }
      if (!reasonInput.value.trim()) { Toast.error('Vui lòng ghi lý do dời hạn.'); reasonInput.focus(); return; }
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang lưu...';
      try {
        await DB.postponeDeadline(projectId, dateInput.value, reasonInput.value, user.id);
      } catch (err) {
        Toast.error(esc(err.message));
        submitBtn.disabled = false;
        submitBtn.textContent = 'Lưu hạn mới';
        return;
      }
      Toast.success(`Đã dời hạn sang ${esc(pretty(dateInput.value))}.`);
      modal.close();
      if (onDone) onDone();
    });
  },

  openEditProjectModal(projectId, user, onComplete) {
    const db = DB.load();
    const project = db.projects.find(p => p.id === projectId);
    if (!project) return;

    const workers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const currentAssignees = project.assignees || [];

    const html = `
      <form id="edit-project-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Tên công trình nội thất</label>
          <input type="text" id="edit-prj-name" class="form-input" value="${project.name}" required style="padding-left:14px;">
        </div>

        <!-- Removed Project Assignees Section -->
        <!-- 2-level Scope of work collapsible accordion editor -->
        <div>
          <label class="form-label" style="color:var(--primary); font-weight:700; display:flex; align-items:center; gap:6px;"><i class="fas fa-list-check"></i> Thiết lập Hạng mục thi công (Scope of Work)</label>
          <div id="edit-project-scope-container"></div>
        </div>

        <div>
          <label class="form-label">Hạn hoàn thành tổng (Deadline)</label>
          <input type="date" id="edit-prj-deadline" class="form-input" value="${project.deadline}" required style="padding-left:14px;">
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px; background:linear-gradient(135deg, var(--primary), #9E815B);">
          Lưu Thay Đổi
        </button>
      </form>
    `;

    const modal = Modal.create('Chỉnh Sửa Công Trình', html);

    // Initialize scope editor with existing project scope
    const scopeContainer = document.getElementById('edit-project-scope-container');
    const scopeEditor = this.initScopeEditor(scopeContainer, project.scope || []);

    document.getElementById('edit-project-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('edit-prj-name').value;
      const deadline = document.getElementById('edit-prj-deadline').value;

      const assignees = currentAssignees; // Keep existing assignees unchanged

      const scope = scopeEditor.getSelectedScope();

      const updated = DB.updateProjectInfo(projectId, name, deadline, user.id, assignees, scope);
      if (updated) {
        Toast.success('Cập nhật thông tin công trình thành công!');
        modal.close();
        onComplete();
      }
    });
  },

  // 12. RENDER MANAGER REPORT & ANALYTICS DASHBOARD
  renderManagerDashboard() {
    const container = document.getElementById('manager-tab-content');
    const analytics = DB.getAnalytics();

    // Sum data for stats
    const totalProjects = DB.getProjects().length;

    container.innerHTML = `
      <div class="fade-in" style="display:flex; flex-direction:column; gap:24px;">
        
        <!-- Summary widgets -->
        <div class="stats-grid">
          <div class="stat-mini-card btn-summary-errors" style="cursor:pointer; border-color:var(--status-rejected); transition: transform var(--transition-fast);" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">
            <span class="stat-mini-title" style="display:flex; justify-content:space-between; align-items:center;">
              <span>Nhãn Đỏ [SỬA LỖI]</span>
              <i class="fas fa-search-plus" style="font-size:0.7rem; color:var(--status-rejected); opacity:0.6;"></i>
            </span>
            <span class="stat-mini-val" style="color:var(--status-rejected);"><i class="fas fa-exclamation-triangle"></i> ${analytics.errorsCount}</span>
          </div>
          <div class="stat-mini-card btn-summary-scopes" style="cursor:pointer; border-color:var(--status-pending); transition: transform var(--transition-fast);" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">
            <span class="stat-mini-title" style="display:flex; justify-content:space-between; align-items:center;">
              <span>Nhãn Cam [PHÁT SINH]</span>
              <i class="fas fa-search-plus" style="font-size:0.7rem; color:var(--status-pending); opacity:0.6;"></i>
            </span>
            <span class="stat-mini-val" style="color:var(--status-pending);"><i class="fas fa-plus-circle"></i> ${analytics.scopeCount}</span>
          </div>
        </div>

        <!-- 1. Biểu đồ luồng (Pipeline Distribution) -->
        <div class="material-stats-card">
          <h4 class="section-title" style="margin-bottom:14px;"><i class="fas fa-chart-line"></i> Biểu đồ Luồng Tiến Độ</h4>
          
          <div class="material-list">
            
            <div class="material-row">
              <span style="width:120px; font-size:0.8rem;">Thiết kế (B1-B4)</span>
              <div class="material-progress-container">
                <div class="material-progress-bar" style="width: ${totalProjects ? (analytics.pipeline.design / totalProjects * 100) : 0}%; background:var(--primary);"></div>
              </div>
              <span style="font-weight:600; font-size:0.85rem;">${analytics.pipeline.design} căn</span>
            </div>

            <div class="material-row">
              <span style="width:120px; font-size:0.8rem;">Gia công xưởng (B5-B7)</span>
              <div class="material-progress-container">
                <div class="material-progress-bar" style="width: ${totalProjects ? (analytics.pipeline.workshop / totalProjects * 100) : 0}%; background:#9E815B;"></div>
              </div>
              <span style="font-weight:600; font-size:0.85rem;">${analytics.pipeline.workshop} căn</span>
            </div>

            <div class="material-row">
              <span style="width:120px; font-size:0.8rem;">Lắp đặt hiện trường (B8)</span>
              <div class="material-progress-container">
                <div class="material-progress-bar" style="width: ${totalProjects ? (analytics.pipeline.onsite / totalProjects * 100) : 0}%; background:var(--status-pending);"></div>
              </div>
              <span style="font-weight:600; font-size:0.85rem;">${analytics.pipeline.onsite} căn</span>
            </div>

            <div class="material-row">
              <span style="width:120px; font-size:0.8rem;">Đã bàn giao (B9)</span>
              <div class="material-progress-container">
                <div class="material-progress-bar" style="width: ${totalProjects ? (analytics.pipeline.completed / totalProjects * 100) : 0}%; background:var(--status-approved);"></div>
              </div>
              <span style="font-weight:600; font-size:0.85rem;">${analytics.pipeline.completed} căn</span>
            </div>

          </div>
        </div>

        <!-- 2. Tỉ lệ nguyên nhân gây chậm tiến độ -->
        <div class="material-stats-card">
          <h4 class="section-title" style="margin-bottom:14px;"><i class="fas fa-hourglass-half"></i> Nguyên Nhân Chậm Tiến Độ Nhiều Nhất</h4>
          <div class="material-list">
            ${Object.entries(analytics.delayReasons).map(([reason, count]) => {
      const maxCount = Math.max(...Object.values(analytics.delayReasons), 1);
      return `
                <div class="material-row btn-delay-reason-detail" data-reason="${reason}" style="cursor:pointer; padding:8px; border-radius:8px; transition: background-color var(--transition-fast);" onmouseover="this.style.backgroundColor='rgba(255,255,255,0.02)'" onmouseout="this.style.backgroundColor='transparent'">
                  <span style="width:140px; font-size:0.8rem; line-height:1.2; font-weight:500;">${reason}</span>
                  <div class="material-progress-container" style="flex:1;">
                    <div class="material-progress-bar" style="width: ${(count / maxCount * 100)}%; background-color: var(--status-rejected);"></div>
                  </div>
                  <span style="font-weight:700; font-size:0.85rem; color:var(--primary); margin-left:8px; display:flex; align-items:center; gap:4px;">
                    ${count} vụ <i class="fas fa-search-plus" style="font-size:0.75rem; opacity:0.6;"></i>
                  </span>
                </div>
              `;
    }).join('')}
          </div>
        </div>

      </div>
    `;
    this.bindDashboardDetailListeners();
  },

  // 13. EXPORT COMPLETED PROJECT TO EXCEL CSV (UTF-8 WITH BOM)
  exportProjectToExcel(projectId) {
    const project = DB.getProject(projectId);
    if (!project) {
      Toast.error('Không tìm thấy thông tin công trình.');
      return;
    }

    const db = DB.load();

    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '';
      let str = String(val).replace(/"/g, '""');
      if (str.includes(',') || str.includes('\n') || str.includes('"')) {
        return `"${str}"`;
      }
      return str;
    };

    let csvContent = '\uFEFF'; // UTF-8 BOM for Microsoft Excel Vietnamese support

    csvContent += 'THÔNG TIN CHUNG CÔNG TRÌNH\n';
    csvContent += `Tên công trình,${escapeCSV(project.name)}\n`;
    csvContent += `Trạng thái,Đã hoàn thành bàn giao\n`;
    csvContent += `Hoàn thành lúc,${escapeCSV(project.completedAt ? new Date(project.completedAt).toLocaleString('vi-VN') : '')}\n`;
    csvContent += `Hạn hoàn thành gốc,${escapeCSV(project.originalDeadline)}\n`;
    csvContent += `Hạn hoàn thành điều chỉnh,${escapeCSV(project.deadline)}\n`;
    csvContent += `Tổng thời gian đóng băng,${escapeCSV(project.totalFreezeTime ? Math.round(project.totalFreezeTime / 60000) + ' phút' : '0 phút')}\n\n`;

    csvContent += 'DANH SÁCH NHIỆM VỤ CON\n';
    csvContent += 'Mã nhiệm vụ,Tên nhiệm vụ,Loại,Người phụ trách,Trạng thái,Thời gian hoàn thành\n';
    project.subtasks.forEach(st => {
      const worker = db.users.find(u => u.id === st.assignedTo);
      const workerName = worker ? worker.name : 'Chưa giao';
      const typeDisplay = st.type === 'rework' ? 'Sửa hàng lỗi' : st.type === 'small_scope' ? 'Phát sinh' : 'Nhiệm vụ thường';
      const statusDisplay = st.status === 'completed' ? 'Đã xong' : 'Chưa xong';
      const compTime = st.completedAt ? new Date(st.completedAt).toLocaleString('vi-VN') : '';
      csvContent += `${escapeCSV(st.id)},${escapeCSV(st.title)},${escapeCSV(typeDisplay)},${escapeCSV(workerName)},${escapeCSV(statusDisplay)},${escapeCSV(compTime)}\n`;
    });
    csvContent += '\n';

    csvContent += 'NHẬT KÝ BÁO CÁO HÀNG NGÀY\n';
    csvContent += 'Ngày báo cáo,Người báo cáo,Vai trò,Trạng thái tiến độ,Nội dung ghi chú\n';
    project.dailyLogs.forEach(l => {
      const roleDisplay = l.reporterRole === 'lead_worker' ? 'Thợ chính' : l.reporterRole === 'assistant_worker' ? 'Thợ phụ' : l.reporterRole === 'kts' ? 'Thiết kế' : l.reporterRole === 'sales' ? 'Sale' : 'Khác';
      const statusDisplay = l.status === 'on_track' ? 'Đúng tiến độ' : 'Bị chậm';
      csvContent += `${escapeCSV(l.date)},${escapeCSV(l.reporterName)},${escapeCSV(roleDisplay)},${escapeCSV(statusDisplay)},${escapeCSV(l.note)}\n`;
    });
    csvContent += '\n';

    csvContent += 'LỊCH SỬ HỆ THỐNG\n';
    csvContent += 'Thời gian,Hành động,Người thực hiện\n';
    project.history.forEach(h => {
      csvContent += `${escapeCSV(new Date(h.timestamp).toLocaleString('vi-VN'))},${escapeCSV(h.action)},${escapeCSV(h.user)}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);

    // Normalize filename
    const sanitizedName = project.name.replace(/[^a-zA-Z0-9-]/g, '_');
    link.setAttribute('download', `[MocTienPhat]_${sanitizedName}_BaoCaoChiTiet.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    Toast.success('Đã tải xuống file báo cáo Excel (CSV) thành công.');
  },

  // 13.1 EXPORT PROJECT TO RAW JSON FILE FOR HARD STORAGE/BACKUP
  exportProjectToJson(projectId) {
    const project = DB.getProject(projectId);
    if (!project) {
      Toast.error('Không tìm thấy thông tin công trình.');
      return;
    }
    const jsonStr = JSON.stringify(project, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);

    const sanitizedName = project.name.replace(/[^a-zA-Z0-9-]/g, '_');
    link.setAttribute('download', `[MocTienPhat]_${sanitizedName}_BackupData.json`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    Toast.success('Đã tải file sao lưu cứng (.json) thành công! Hãy lưu giữ file này để giải phóng dung lượng web.');
  },

  // 13.2 IMPORT PROJECT FROM BACKUP JSON FILE
  importProjectFromJson(file, user, onComplete) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const project = JSON.parse(e.target.result);
        if (!project.id || !project.name || !Array.isArray(project.subtasks)) {
          throw new Error('Định dạng file sao lưu JSON không hợp lệ.');
        }

        const db = DB.load();
        const existingIdx = db.projects.findIndex(p => p.id === project.id);
        if (existingIdx > -1) {
          if (!confirm(`Công trình "${project.name}" đã tồn tại trong hệ thống. Bạn có muốn ghi đè dữ liệu hiện tại bằng file sao lưu này không?`)) {
            return;
          }
          db.projects[existingIdx] = project;
        } else {
          db.projects.push(project);
        }

        db.systemLogs.push({
          timestamp: new Date().toISOString(),
          action: `Khôi phục công trình từ file sao lưu JSON: "${project.name}"`,
          user: user.name
        });

        DB.save(db);
        if (typeof supabaseClient !== 'undefined' && supabaseClient) {
          DB.sbInsertProject(project);
          if (existingIdx > -1) {
            supabaseClient.from('project_history').delete().eq('project_id', project.id).then(() => {
              if (project.history) project.history.forEach(h => DB.sbInsertHistory(h, project.id));
            });
            supabaseClient.from('subtasks').delete().eq('project_id', project.id).then(() => {
              if (project.subtasks) project.subtasks.forEach(st => DB.sbInsertSubtask(st, project.id));
            });
            supabaseClient.from('daily_logs').delete().eq('project_id', project.id).then(() => {
              if (project.dailyLogs) project.dailyLogs.forEach(dl => DB.sbInsertDailyLog(dl, project.id));
            });
          } else {
            if (project.history) project.history.forEach(h => DB.sbInsertHistory(h, project.id));
            if (project.subtasks) project.subtasks.forEach(st => DB.sbInsertSubtask(st, project.id));
            if (project.dailyLogs) project.dailyLogs.forEach(dl => DB.sbInsertDailyLog(dl, project.id));
          }
        }
        Toast.success('Khôi phục công trình thành công!');
        onComplete();
      } catch (err) {
        Toast.error('Lỗi khôi phục: ' + err.message);
      }
    };
    reader.readAsText(file);
  },

  // 13.3 BIND IMPORT FILE LISTENERS
  bindImportBackupListener(user) {
    const btn = document.getElementById('btn-import-project-backup');
    const input = document.getElementById('import-project-file-input');
    if (btn && input) {
      // Avoid adding multiple listeners if bound multiple times
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);

      const newInput = input.cloneNode(true);
      input.parentNode.replaceChild(newInput, input);

      newBtn.addEventListener('click', () => newInput.click());
      newInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          this.importProjectFromJson(file, user, () => {
            this.renderManagerCompleted(user);
          });
        }
        newInput.value = '';
      });
    }
  },

  // 9. SILENT UPDATE CURRENT SCREEN DATA WITHOUT WIPING FORM INPUTS
  refreshActiveView(user) {
    const userRoleTag = document.querySelector('.user-role-tag');
    if (!userRoleTag) return; // Not logged in yet

    // 9.1 If manager is logged in, refresh the active tab's specific render function
    const btnGeneral = document.getElementById('tab-general-btn');
    const btnProgress = document.getElementById('tab-progress-btn');
    const btnCompleted = document.getElementById('tab-completed-btn');
    const btnLogs = document.getElementById('tab-logs-btn');
    const btnDashboard = document.getElementById('tab-dashboard-btn');
    const btnDispatch = document.getElementById('tab-dispatch-btn');

    if (btnGeneral || btnProgress || btnCompleted || btnLogs || btnDashboard || btnDispatch) {
      if (btnDispatch && btnDispatch.classList.contains('active')) {
        DispatchView.refresh();
      } else if (btnGeneral && btnGeneral.classList.contains('active')) {
        this.renderGeneralManagement(user);
      } else if (btnProgress && btnProgress.classList.contains('active')) {
        this.renderProgressBoard(user);
      } else if (btnCompleted && btnCompleted.classList.contains('active')) {
        this.renderManagerCompleted(user);
      } else if (btnLogs && btnLogs.classList.contains('active')) {
        this.renderManagerLogs(user);
      } else if (btnDashboard && btnDashboard.classList.contains('active')) {
        this.renderManagerDashboard();
      }
    } else {
      if (['lead_worker', 'assistant_worker'].includes(user.role) && this.refreshWorkerTaskBoard) this.refreshWorkerTaskBoard();
      if (['lead_worker', 'assistant_worker'].includes(user.role)) {
        if (this.refreshWorkerToday) this.refreshWorkerToday();
        this.ensureWorkerDispatch(user);
      }
      if (this.refreshCrewSummary) this.refreshCrewSummary();
      let relevantProjects = DB.getProjectsForUser(user);

      const statProjects = document.getElementById('stat-projects-btn');
      if (statProjects) {
        const vals = statProjects.parentNode.querySelectorAll('.stat-mini-val');
        if (vals.length >= 2) {
          vals[0].textContent = relevantProjects.length;
          const pendingCount = relevantProjects.reduce((acc, p) => acc + p.subtasks.filter(st => st.assignedTo === user.id && st.status === 'pending').length, 0);
          vals[1].textContent = pendingCount;
        }
      }
    }
  },

  // 12.1 REGISTER DETAILED REPORT EVENT LISTENERS
  bindDashboardDetailListeners() {
    const container = document.getElementById('manager-tab-content');
    if (!container) return;

    // Delay Reasons details
    container.querySelectorAll('.btn-delay-reason-detail').forEach(el => {
      el.addEventListener('click', () => {
        const reason = el.getAttribute('data-reason');
        this.showDelayReasonDetails(reason);
      });
    });

    // Designer freeze details
    container.querySelectorAll('.btn-designer-detail').forEach(el => {
      el.addEventListener('click', () => {
        const userId = el.getAttribute('data-userid');
        const name = el.getAttribute('data-name');
        this.showDesignerProductivityDetails(userId, name);
      });
    });

    // Worker completed tasks details
    container.querySelectorAll('.btn-worker-completed-detail').forEach(el => {
      el.addEventListener('click', () => {
        const userId = el.getAttribute('data-userid');
        const name = el.getAttribute('data-name');
        this.showWorkerCompletedDetails(userId, name);
      });
    });

    // Worker rework details
    container.querySelectorAll('.btn-worker-rework-detail').forEach(el => {
      el.addEventListener('click', () => {
        const userId = el.getAttribute('data-userid');
        const name = el.getAttribute('data-name');
        this.showWorkerReworkDetails(userId, name);
      });
    });

    // Summary widget: Errors (Nhãn Đỏ) details
    container.querySelectorAll('.btn-summary-errors').forEach(el => {
      el.addEventListener('click', () => {
        this.showDelayReasonDetails('Sản xuất/Thi công sai lỗi');
      });
    });

    // Summary widget: Scopes (Nhãn Cam) details
    container.querySelectorAll('.btn-summary-scopes').forEach(el => {
      el.addEventListener('click', () => {
        this.showSummaryScopesDetails();
      });
    });
  },

  // 12.2 SHOW DELAY REASON DETAIL MODAL
  showDelayReasonDetails(reason) {
    const projects = DB.getProjects();
    let itemsHtml = '';

    if (reason === 'Khách đổi ý/chậm duyệt' || reason === 'Tắc nghẽn hiện trường' || reason === 'Trễ vật tư/phụ kiện') {
      const matchKeywords = {
        'Khách đổi ý/chậm duyệt': ['khách', 'duyệt', 'đổi ý', 'ngâm', 'chờ'],
        'Tắc nghẽn hiện trường': ['hiện trường', 'tắc', 'mặt bằng', 'chưa giao', 'vướng'],
        'Trễ vật tư/phụ kiện': ['vật tư', 'thiếu', 'phụ kiện', 'chưa về', 'gỗ', 'ray', 'bản lề', 'trễ']
      }[reason];

      // Find from frozen projects
      const frozenMatches = projects.filter(p => p.isFrozen && p.freezeReason && matchKeywords.some(k => p.freezeReason.toLowerCase().includes(k)));

      // Find from delayed daily logs
      let logMatches = [];
      projects.forEach(p => {
        p.dailyLogs.forEach(l => {
          if (l.status === 'delayed' && l.note && matchKeywords.some(k => l.note.toLowerCase().includes(k))) {
            logMatches.push({
              projectName: p.name,
              date: l.date,
              reporter: l.reporterName,
              note: l.note
            });
          }
        });
      });

      if (frozenMatches.length === 0 && logMatches.length === 0) {
        itemsHtml = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">Không tìm thấy chi tiết sự việc nào.</p>';
      } else {
        itemsHtml = `
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${frozenMatches.map(p => `
              <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px;">
                <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-snowflake" style="color:var(--status-pending); margin-right:4px;"></i> ${p.name}</div>
                <div style="font-size:0.78rem; color:var(--status-rejected); font-weight:600; margin-top:6px;">Lý do treo: "${p.freezeReason}"</div>
                <div style="font-size:0.7rem; color:var(--text-muted); margin-top:4px;">Trạng thái: Đóng băng tiến độ</div>
              </div>
            `).join('')}
            ${logMatches.map(l => `
              <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px;">
                <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-clock" style="color:var(--status-rejected); margin-right:4px;"></i> ${l.projectName}</div>
                <div style="font-size:0.78rem; color:var(--text-secondary); margin-top:6px;">Báo cáo chậm: "${this.formatReportNote(l.note)}"</div>
                <div style="font-size:0.7rem; color:var(--text-muted); margin-top:4px;">Bởi: ${l.reporter} • Ngày: ${l.date}</div>
              </div>
            `).join('')}
          </div>
        `;
      }
    } else if (reason === 'Sản xuất/Thi công sai lỗi') {
      // Find all rework subtasks
      let reworkTasks = [];
      projects.forEach(p => {
        p.subtasks.forEach(st => {
          if (st.type === 'rework') {
            reworkTasks.push({
              projectName: p.name,
              taskTitle: st.title,
              assignedTo: st.assignedTo,
              status: st.status,
              completedAt: st.completedAt
            });
          }
        });
      });

      if (reworkTasks.length === 0) {
        itemsHtml = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">Không có lỗi sản xuất/thi công nào.</p>';
      } else {
        const db = DB.load();
        itemsHtml = `
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${reworkTasks.map(t => {
          const worker = db.users.find(u => u.id === t.assignedTo);
          return `
                <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:12px;">
                  <div>
                    <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-exclamation-triangle" style="color:var(--status-rejected); margin-right:4px;"></i> ${t.taskTitle}</div>
                    <div style="font-size:0.78rem; color:var(--primary); font-weight:600; margin-top:4px;">Dự án: ${t.projectName}</div>
                    <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">Người làm: ${worker ? worker.name : 'Chưa giao'}</div>
                  </div>
                  <div>
                    <span class="status-badge ${t.status === 'completed' ? 'approved' : 'pending'}" style="font-size:0.7rem;">
                      ${t.status === 'completed' ? 'Đã khắc phục' : 'Chưa xử lý'}
                    </span>
                  </div>
                </div>
              `;
        }).join('')}
          </div>
        `;
      }
    }

    Modal.create(`Chi Tiết: ${reason}`, `
      <div style="max-height:480px; overflow-y:auto; padding-right:4px;">
        ${itemsHtml}
      </div>
    `);
  },

  // 12.3 SHOW DESIGNER PRODUCTIVITY DETAILS
  showDesignerProductivityDetails(userId, name) {
    if (!userId) {
      Toast.error('Không tìm thấy ID người dùng.');
      return;
    }
    const projects = DB.getProjects();
    let freezeRecords = [];

    projects.forEach(p => {
      p.history.forEach(h => {
        if (h.action.includes('Đóng băng') && (p.subtasks.some(st => st.assignedTo === userId) || h.action.includes(name))) {
          freezeRecords.push({
            projectName: p.name,
            action: h.action,
            time: h.timestamp
          });
        }
      });
    });

    let html = '';
    if (freezeRecords.length === 0) {
      html = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">KTS không có lịch sử chậm duyệt thiết kế nào.</p>';
    } else {
      html = `
        <div style="display:flex; flex-direction:column; gap:12px; max-height:480px; overflow-y:auto; padding-right:4px;">
          ${freezeRecords.map(r => `
            <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px;">
              <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);">${r.projectName}</div>
              <div style="font-size:0.78rem; color:var(--status-rejected); margin-top:4px; font-weight:600;">${this.formatReportNote(r.action)}</div>
              <div style="font-size:0.7rem; color:var(--text-muted); margin-top:4px;">Thời gian: ${new Date(r.time).toLocaleString('vi-VN')}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    Modal.create(`Chậm Duyệt Thiết Kế: ${name}`, html);
  },

  // 12.4 SHOW WORKER COMPLETED TASKS DETAILS
  showWorkerCompletedDetails(userId, name) {
    if (!userId) {
      Toast.error('Không tìm thấy ID người dùng.');
      return;
    }
    const projects = DB.getProjects();
    let completedTasks = [];

    projects.forEach(p => {
      p.subtasks.forEach(st => {
        if (st.assignedTo === userId && st.status === 'completed') {
          completedTasks.push({
            projectName: p.name,
            taskTitle: st.title,
            completedAt: st.completedAt
          });
        }
      });
    });

    let html = '';
    if (completedTasks.length === 0) {
      html = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">Thợ chưa hoàn thành nhiệm vụ nào.</p>';
    } else {
      html = `
        <div style="display:flex; flex-direction:column; gap:12px; max-height:480px; overflow-y:auto; padding-right:4px;">
          ${completedTasks.map(t => `
            <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);">${t.taskTitle}</div>
                <div style="font-size:0.75rem; color:var(--primary); margin-top:2px;">Dự án: ${t.projectName}</div>
              </div>
              <div style="text-align:right;">
                <span class="status-badge approved" style="font-size:0.7rem;">Xong đúng hạn</span>
                ${t.completedAt ? `<div style="font-size:0.68rem; color:var(--text-muted); margin-top:4px;">${new Date(t.completedAt).toLocaleDateString('vi-VN')}</div>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    Modal.create(`Công Việc Hoàn Thành: ${name}`, html);
  },

  // 12.5 SHOW WORKER REWORK DETAILS
  showWorkerReworkDetails(userId, name) {
    if (!userId) {
      Toast.error('Không tìm thấy ID người dùng.');
      return;
    }
    const projects = DB.getProjects();
    let reworkTasks = [];

    projects.forEach(p => {
      p.subtasks.forEach(st => {
        if (st.assignedTo === userId && st.type === 'rework') {
          reworkTasks.push({
            projectName: p.name,
            taskTitle: st.title,
            status: st.status
          });
        }
      });
    });

    let html = '';
    if (reworkTasks.length === 0) {
      html = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">Thợ chưa từng sản xuất lỗi lần nào (Rát tốt!).</p>';
    } else {
      html = `
        <div style="display:flex; flex-direction:column; gap:12px; max-height:480px; overflow-y:auto; padding-right:4px;">
          ${reworkTasks.map(t => `
            <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-exclamation-triangle" style="color:var(--status-rejected); margin-right:4px;"></i> ${t.taskTitle}</div>
                <div style="font-size:0.75rem; color:var(--primary); margin-top:2px;">Dự án: ${t.projectName}</div>
              </div>
              <div>
                <span class="status-badge ${t.status === 'completed' ? 'approved' : 'pending'}" style="font-size:0.7rem;">
                  ${t.status === 'completed' ? 'Đã sửa xong' : 'Đang xử lý'}
                </span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    Modal.create(`Danh Sách Lỗi Sản Xuất: ${name}`, html);
  },

  // 12.6 SHOW SUMMARY SCOPES (NHÃN CAM) DETAIL MODAL
  showSummaryScopesDetails() {
    const projects = DB.getProjects();
    const db = DB.load();

    // 1. Large scope projects
    const largeScopes = projects.filter(p => p.name.includes('[PHÁT SINH]'));

    // 2. Small scope tasks
    let smallScopes = [];
    projects.forEach(p => {
      p.subtasks.forEach(st => {
        if (st.type === 'small_scope') {
          smallScopes.push({
            projectName: p.name,
            taskTitle: st.title,
            assignedTo: st.assignedTo,
            status: st.status
          });
        }
      });
    });

    let html = '';
    if (largeScopes.length === 0 && smallScopes.length === 0) {
      html = '<p style="font-size:0.85rem; color:var(--text-muted); text-align:center; padding:16px;">Không có dự án/đầu việc phát sinh nào.</p>';
    } else {
      html = `
        <div style="display:flex; flex-direction:column; gap:16px; max-height:480px; overflow-y:auto; padding-right:4px;">
          ${largeScopes.length > 0 ? `
            <div>
              <p style="font-size:0.75rem; color:var(--primary); font-weight:700; margin-bottom:8px; text-transform:uppercase; letter-spacing:0.5px;">Phát sinh lớn (Tách thẻ riêng):</p>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${largeScopes.map(p => `
                  <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px;">
                    <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-folder-plus" style="color:var(--status-pending); margin-right:4px;"></i> ${p.name}</div>
                    <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Hạn hoàn thành: ${p.deadline}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${smallScopes.length > 0 ? `
            <div>
              <p style="font-size:0.75rem; color:var(--primary); font-weight:700; margin-bottom:8px; text-transform:uppercase; letter-spacing:0.5px;">Phát sinh nhỏ (Nhiệm vụ con):</p>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${smallScopes.map(t => {
        const worker = db.users.find(u => u.id === t.assignedTo);
        return `
                    <div style="background-color:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:12px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:12px;">
                      <div>
                        <div style="font-size:0.85rem; font-weight:700; color:var(--text-primary);"><i class="fas fa-plus-circle" style="color:var(--status-pending); margin-right:4px;"></i> ${t.taskTitle}</div>
                        <div style="font-size:0.78rem; color:var(--primary); font-weight:600; margin-top:4px;">Dự án: ${t.projectName}</div>
                        <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">Phụ trách: ${worker ? worker.name : 'Chưa giao'}</div>
                      </div>
                      <div>
                        <span class="status-badge ${t.status === 'completed' ? 'approved' : 'pending'}" style="font-size:0.7rem;">
                          ${t.status === 'completed' ? 'Đã xong' : 'Chưa xong'}
                        </span>
                      </div>
                    </div>
                  `;
      }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    Modal.create('Chi Tiết: Nhãn Cam [PHÁT SINH]', html);
  },

  // 12.7 OPEN MANAGER ADD LOG MODAL
  openManagerAddLogModal(projectId, user, onComplete) {
    const project = DB.getProject(projectId);
    if (!project) return;

    const html = `
      <form id="manager-add-log-form" style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label class="form-label">Tên công trình</label>
          <input type="text" class="form-input" value="${project.name}" disabled style="padding-left:14px;">
        </div>

        <div>
          <label class="form-label">Tình trạng tiến độ ngày hôm nay</label>
          <div style="display:flex; gap:16px; margin-top:4px;">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
              <input type="radio" name="manager-log-status" value="on_track" checked style="accent-color:var(--status-approved); width:18px; height:18px;">
              <span>Đúng tiến độ ✅</span>
            </label>
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
              <input type="radio" name="manager-log-status" value="delayed" style="accent-color:var(--status-rejected); width:18px; height:18px;">
               <span>Bị chậm ⚠️</span>
            </label>
          </div>
        </div>

        <div>
          <label class="form-label">Chi tiết công việc / Ghi chú lý do nếu chậm</label>
          <textarea id="manager-log-note" class="form-textarea" placeholder="Nhập ghi chú tình hình thi công/lắp đặt hôm nay..." required></textarea>
        </div>

        <div>
          <label class="form-label">Hình ảnh thực tế công việc (Không bắt buộc với sếp)</label>
          <div class="photo-uploader" id="manager-log-photo-uploader">
            <i class="fas fa-camera"></i>
            <p style="font-size:0.85rem; margin-top:4px; font-weight:500;">Tải hình ảnh thực tế</p>
            <input type="file" id="manager-log-photo-file-input" accept="image/*" multiple style="display:none;">
          </div>
          <div class="upload-preview-container" id="manager-log-preview-container"></div>
        </div>

        <button type="submit" class="btn-primary" style="margin-top:12px; background:linear-gradient(135deg, var(--primary), #9E815B);">
          Gửi Báo Cáo
        </button>
      </form>
    `;

    const modal = Modal.create('Thêm Báo Cáo Tiến Độ', html);
    const previewContainer = document.getElementById('manager-log-preview-container');
    const uploader = document.getElementById('manager-log-photo-uploader');
    const fileInput = document.getElementById('manager-log-photo-file-input');
    let selectedPhotos = [];

    uploader.addEventListener('click', () => fileInput.click());

    this.bindPhotoUpload(fileInput, selectedPhotos, () => this.updatePhotoPreviews(selectedPhotos, previewContainer), 5);

    document.getElementById('manager-add-log-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const status = document.querySelector('input[name="manager-log-status"]:checked').value;
      const note = document.getElementById('manager-log-note').value;

      try {
        const db = DB.load();
        const proj = db.projects.find(p => p.id === projectId);
        if (proj) {
          const logId = 'log_' + Math.random().toString(36).substr(2, 9);
          const newLog = {
            id: logId,
            date: new Date().toISOString().split('T')[0],
            reporterId: user.id,
            reporterName: user.name,
            reporterRole: user.role,
            status: status,
            note: note,
            photos: selectedPhotos
          };

          proj.dailyLogs.unshift(newLog);

          const hist = {
            timestamp: new Date().toISOString(),
            action: `Sếp gửi báo cáo: Trạng thái [${status === 'on_track' ? 'Đúng tiến độ' : 'Bị chậm'}]`,
            user: user.name
          };
          proj.history.push(hist);

          DB.save(db);
          DB.sbInsertDailyLog(newLog, proj.id);
          DB.sbInsertHistory(hist, proj.id);
          PushNotifications.emitEvent('report_created', {
            log_id: newLog.id,
            project_id: proj.id,
            actor_id: user.id
          });
          Toast.success('Thêm báo cáo thành công!');
          modal.close();
          onComplete();
        }
      } catch (err) {
        Toast.error(err.message);
      }
    });
  }
};
