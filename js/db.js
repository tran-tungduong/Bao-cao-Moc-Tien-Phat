// FurniReport Mock Database Client with LocalStorage Persistence
const DB_KEY = 'furni_report_db';
const SESSION_KEY = 'furni_session';

// SUPABASE CONFIGURATION
// Sếp hãy điền thông tin dự án Supabase của mình ở đây để chạy đám mây:
const SUPABASE_URL = 'https://qadsqfhvrhdmpjpexews.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_oRsfH9QxhIk8yGeDN_gApw_8LZNO5zX';

// Initialize Supabase Client dynamically if configured
let supabaseClient = null;
if (typeof supabase !== 'undefined' && SUPABASE_URL && SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
  try {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('Supabase client successfully initialized.');
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
  }
}

const DEFAULT_USERS = [
  { id: 'usr_luan', username: 'admin', password: '123', name: 'Tôn Thất Uyên Luận (Sếp)', role: 'manager', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_hai', username: 'hai.ta', password: '123', name: 'Tạ Quốc Hải (Sale)', role: 'sales', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_long', username: 'long.tran', password: '123', name: 'Trần Hữu Nhật Long (3D/Kỹ thuật)', role: 'kts', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_duong', username: 'duong.tran', password: '123', name: 'Trần Tùng Dương (Marketing)', role: 'marketing', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_cuong', username: 'cuong.tran', password: '123', name: 'Trần Nhật Cường (Thợ chính)', role: 'lead_worker', avatar: 'https://images.unsplash.com/photo-1489980508314-941910ded1f4?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_ut', username: 'ut.ut', password: '123', name: 'Út Út (Thợ chính)', role: 'lead_worker', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&auto=format&fit=crop&q=60' },
  { id: 'usr_minhnhat', username: 'minh.nhat', password: '123', name: 'Minh Nhật (Thợ phụ)', role: 'assistant_worker', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=60' }
];

const DEFAULT_PROJECTS = [];

const DEFAULT_ATTENDANCE = [];

export const DB = {
  storageKey: DB_KEY,
  syncState: 'connecting',
  syncTimer: null,
  syncPromise: null,
  realtimeChannel: null,
  realtimeRefreshTimer: null,

  backupLocalCache() {
    try {
      const backupKey = `${DB_KEY}_backup_before_online`;
      const cached = localStorage.getItem(DB_KEY);
      // Keep only the first pre-online backup. Re-copying a photo-heavy cache on
      // every launch can exceed iOS Safari's small localStorage quota.
      if (cached && !localStorage.getItem(backupKey)) {
        localStorage.setItem(backupKey, cached);
      }
    } catch (error) {
      // A full/private localStorage must never prevent the online app from starting.
      console.warn('Local cache backup skipped:', error);
    }
  },

  // Ensure the 'daily-photos' bucket exists in Supabase Storage.
  // Called once on startup — safe to call multiple times (idempotent).
  // Storage bucket 'daily-photos' must be created manually in Supabase Dashboard > Storage.
  // (Bucket management APIs require service_role key, not the anon/publishable key.)
  // This is a no-op kept for reference; the bucket is created once by the admin.
  async ensureStorageBucket() {
    // No-op: bucket is managed via Supabase Dashboard, not the client SDK.
    // See: Storage > daily-photos (Public) — Policies must allow INSERT for anon role.
  },

  // Content-addressed uploads are retryable without duplicating photos.
  // Never embed a failed upload into a report.
  async uploadPhotoToStorage(dataUrl) {
    if (typeof dataUrl === 'string' && /^https?:\/\//.test(dataUrl)) return dataUrl;
    if (!supabaseClient || !dataUrl) throw new Error('Chưa kết nối được kho ảnh. Vui lòng thử lại.');
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) throw new Error('Định dạng ảnh không hợp lệ.');
    const blob = await (await fetch(dataUrl)).blob();
    const bytes = await blob.arrayBuffer();
    const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', value)))
      .map(b => b.toString(16).padStart(2, '0')).join('');
    const hash = await digest(bytes);
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const filename = `egress-phase2/${hash}.${ext}`;
    const bucket = supabaseClient.storage.from('daily-photos');
    const { error } = await this.withTimeout(bucket.upload(filename, blob, {
      contentType: blob.type, upsert: false, cacheControl: '31536000'
    }), 30000, 'Tải ảnh quá thời gian. Vui lòng thử lại.');
    // An existing object is valid only if its bytes match; other upload errors
    // must also pass verification before the image can be attached.
    const { data } = bucket.getPublicUrl(filename);
    const controller = new AbortController();
    const verified = await this.withTimeout((async () => {
      const response = await fetch(data.publicUrl, { signal: controller.signal });
      return response.ok && await digest(await response.arrayBuffer()) === hash;
    })(), 30000, 'Kiểm tra ảnh quá thời gian. Vui lòng thử lại.', controller);
    if (!verified) throw new Error(error?.message || 'Chưa xác minh được ảnh đã tải lên. Vui lòng thử lại.');
    return data.publicUrl;
  },

  async initialize() {
    this.backupLocalCache();
    const synced = await this.syncWithServer();
    this.syncState = synced ? 'online' : 'offline';
    return synced;
  },

  async withTimeout(promise, timeoutMs, message, controller) {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((resolve, reject) => {
          timer = setTimeout(() => {
            if (controller) controller.abort();
            reject(new Error(message || 'Yêu cầu máy chủ quá thời gian.'));
          }, timeoutMs);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  },

  scheduleLiveSync(delay = 500) {
    if (!this.liveSyncActive) return;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.runLiveSync(), delay);
  },

  async runLiveSync() {
    if (!this.liveSyncActive || !this.getCurrentUser()) return;
    const generation = this.liveGeneration;
    if (document.hidden || navigator.onLine === false || this.activeWriteRequests > 0 ||
        Date.now() - (this.lastWriteTime || 0) < 4000) {
      this.scheduleLiveSync(5000);
      return;
    }
    const interval = this.realtimeConnected ? 600000 : 120000;
    const due = this.needsSync || Date.now() - (this.lastReadAt || 0) >= interval;
    if (due && Date.now() >= (this.nextSyncAttempt || 0)) {
      await this.syncWithServer();
    }
    if (this.liveSyncActive && generation === this.liveGeneration) {
      this.scheduleLiveSync(this.needsSync ? 5000 : 15000);
    }
  },

  startLiveSync(onRemoteChange = null, onConnectionReady = null) {
    if (!supabaseClient || !this.getCurrentUser()) return;
    this.onRemoteChange = onRemoteChange;
    if (this.liveSyncActive) return;
    this.liveSyncActive = true;
    this.liveGeneration = (this.liveGeneration || 0) + 1;
    const generation = this.liveGeneration;
    this.needsSync = !this.lastReadAt || Date.now() - this.lastReadAt > 30000;
    this.nextSyncAttempt = 0;
    const changed = () => {
      if (!this.liveSyncActive || generation !== this.liveGeneration) return;
      this.remoteRevision = (this.remoteRevision || 0) + 1;
      this.needsSync = true;
      this.scheduleLiveSync();
    };
    this.realtimeChannel = supabaseClient.channel('moc-tien-phat-live-sync');
    ['users', 'projects', 'subtasks', 'daily_logs', 'attendance', 'project_history'].forEach(table => {
      this.realtimeChannel.on('postgres_changes', { event: '*', schema: 'public', table }, changed);
    });
    this.realtimeChannel.subscribe(status => {
      if (!this.liveSyncActive || generation !== this.liveGeneration) return;
      const wasConnected = this.realtimeConnected;
      this.realtimeConnected = status === 'SUBSCRIBED';
      if (this.realtimeConnected) {
        if (this.hadRealtimeConnection && !wasConnected) changed();
        this.hadRealtimeConnection = true;
        if (onConnectionReady) onConnectionReady();
      }
      this.scheduleLiveSync();
    });
    this.onSyncWake = () => {
      if (document.hidden) return;
      if (Date.now() - (this.lastReadAt || 0) >= 30000) this.needsSync = true;
      this.scheduleLiveSync();
    };
    this.onSyncOnline = () => { this.needsSync = true; this.onSyncWake(); };
    window.addEventListener('focus', this.onSyncWake);
    window.addEventListener('online', this.onSyncOnline);
    document.addEventListener('visibilitychange', this.onSyncWake);
    this.scheduleLiveSync();
  },

  stopLiveSync() {
    this.liveSyncActive = false;
    this.liveGeneration = (this.liveGeneration || 0) + 1;
    this.writeRevision = (this.writeRevision || 0) + 1;
    clearTimeout(this.syncTimer);
    this.syncTimer = null;
    if (this.readController) this.readController.abort();
    if (this.realtimeChannel) supabaseClient.removeChannel(this.realtimeChannel);
    this.realtimeChannel = null;
    this.realtimeConnected = false;
    this.hadRealtimeConnection = false;
    window.removeEventListener('focus', this.onSyncWake);
    window.removeEventListener('online', this.onSyncOnline);
    document.removeEventListener('visibilitychange', this.onSyncWake);
    this.onRemoteChange = null;
  },

  // Server Sync API Base URL (same host/origin for simplicity, fallback to localhost:8000 for local file testing)
  getApiUrl(endpoint) {
    const origin = window.location.origin;
    const base = (origin.startsWith('http://') || origin.startsWith('https://')) ? origin : 'http://localhost:8000';
    return `${base}${endpoint}`;
  },

  // Auto-migration helper from old monolithic table to the new tables
  async migrateMonolithicToRelational(oldDb) {
    try {
      console.log('Migrating users to relational users table...');
      if (oldDb.users && oldDb.users.length > 0) {
        await supabaseClient.from('users').delete().neq('id', '');
        await supabaseClient.from('users').insert(oldDb.users);
      }

      console.log('Migrating projects and nested structures to relational tables...');
      if (oldDb.projects && oldDb.projects.length > 0) {
        await supabaseClient.from('projects').delete().neq('id', '');
        
        for (const p of oldDb.projects) {
          // Insert project
          await supabaseClient.from('projects').insert({
            id: p.id,
            name: p.name,
            step: p.step,
            deadline: p.deadline,
            original_deadline: p.originalDeadline,
            is_completed: p.isCompleted || false,
            is_rework: p.isRework || false,
            is_small_scope: p.isSmallScope || false,
            assignees: p.assignees || [],
            scope: p.scope || []
          });

          // Insert subtasks
          if (p.subtasks && p.subtasks.length > 0) {
            const mappedSubtasks = p.subtasks.map(st => ({
              id: st.id,
              project_id: p.id,
              title: st.title,
              assigned_to: st.assignedTo,
              status: st.status,
              type: st.type || 'standard',
              completed_at: st.completedAt || null,
              items: st.items || []
            }));
            await supabaseClient.from('subtasks').insert(mappedSubtasks);
          }

          // Insert daily logs
          if (p.dailyLogs && p.dailyLogs.length > 0) {
            const mappedLogs = p.dailyLogs.map(dl => ({
              id: dl.id,
              project_id: p.id,
              date: dl.date,
              reporter_id: dl.reporterId,
              reporter_name: dl.reporterName,
              reporter_role: dl.reporterRole,
              status: dl.status,
              note: dl.note,
              photos: dl.photos || [],
              expected_completion_date: dl.expectedCompletionDate ? dl.expectedCompletionDate.split('T')[0] : null,
              items: dl.items || [],
              approved: dl.approved !== false,
              approver_id: dl.approverId || null
            }));
            await supabaseClient.from('daily_logs').insert(mappedLogs);
          }

          // Insert history
          if (p.history && p.history.length > 0) {
            const mappedHistory = p.history.map(h => ({
              project_id: p.id,
              timestamp: h.timestamp,
              action: h.action,
              user: h.user
            }));
            await supabaseClient.from('project_history').insert(mappedHistory);
          }
        }
      }

      console.log('Migrating attendance...');
      if (oldDb.attendance && oldDb.attendance.length > 0) {
        await supabaseClient.from('attendance').delete().neq('id', 0);
        const mappedAttendance = oldDb.attendance.map(a => ({
          user_id: a.userId,
          date: a.date,
          time: a.time || null,
          status: a.status,
          note: a.note || null,
          working_project_id: a.workingProjectId || null,
          working_project_name: a.workingProjectName || null,
          daily_workload: a.dailyWorkload || null,
          is_working_at_workshop: a.isWorkingAtWorkshop || false
        }));
        await supabaseClient.from('attendance').insert(mappedAttendance);
      }

      // Clear monolithic app_state row to finalize migration
      await supabaseClient.from('app_state').delete().eq('id', 1);
      console.log('Relational migration completed successfully!');
    } catch (err) {
      console.error('Error during relational migration:', err);
    }
  },

  // Triggered in app.js on startup and periodically (polling)
  async syncWithServer(onSyncComplete = null) {
    if (this.syncPromise) {
      const synced = await this.syncPromise;
      if (synced && onSyncComplete) onSyncComplete(JSON.parse(localStorage.getItem(DB_KEY)));
      return synced;
    }
    // Coalesce rapid manual refreshes without hiding a pending remote change.
    if (!this.needsSync && !this.activeWriteRequests &&
        Date.now() - (this.lastReadAt || 0) < 1000 &&
        (this.lastWriteTime || 0) < this.lastReadAt) return true;
    this.syncPromise = this.performServerSync(onSyncComplete);
    try {
      const synced = await this.syncPromise;
      this.syncState = synced ? 'online' : 'offline';
      if (!synced) this.needsSync = true;
      this.syncFailures = synced ? 0 : (this.syncFailures || 0) + 1;
      this.nextSyncAttempt = synced ? 0 : Date.now() + Math.min(300000, 15000 * 2 ** Math.min(this.syncFailures - 1, 5));
      return synced;
    } finally {
      this.syncPromise = null;
    }
  },

  async performServerSync(onSyncComplete = null) {
    if (this.activeWriteRequests && this.activeWriteRequests > 0) {
      console.log('Sync skipped: active write requests in progress.');
      return false;
    }
    if (this.lastWriteTime && (Date.now() - this.lastWriteTime < 4000)) {
      console.log('Sync skipped: recent local write in progress.');
      return false;
    }
    if (supabaseClient) {
      const revision = this.writeRevision || 0;
      const remoteRevision = this.remoteRevision || 0;
      const originalCache = localStorage.getItem(DB_KEY);
      const controller = new AbortController();
      this.readController = controller;
      try {
        // Fetch all tables from Supabase in parallel
        const [
          { data: users, error: errUsers },
          { data: projects, error: errProjects },
          { data: subtasks, error: errSubtasks },
          { data: dailyLogs, error: errDailyLogs },
          { data: attendance, error: errAttendance },
          { data: history, error: errHistory }
        ] = await this.withTimeout(
          Promise.all([
            supabaseClient.from('users').select('*').abortSignal(controller.signal),
            supabaseClient.from('projects').select('*').abortSignal(controller.signal),
            supabaseClient.from('subtasks').select('*').abortSignal(controller.signal),
            supabaseClient.from('daily_logs').select('*').abortSignal(controller.signal),
            supabaseClient.from('attendance').select('*').abortSignal(controller.signal),
            supabaseClient.from('project_history').select('*').abortSignal(controller.signal)
          ]),
          30000,
          'Không thể tải dữ liệu Supabase trong 30 giây.',
          controller
        );

        if (errUsers || errProjects || errSubtasks || errDailyLogs || errAttendance || errHistory) {
          console.warn('Error fetching relational tables from Supabase. Relational tables might not exist yet.');
          return false;
        }

        if (controller.signal.aborted || revision !== (this.writeRevision || 0) ||
            this.activeWriteRequests > 0 || originalCache !== localStorage.getItem(DB_KEY)) {
          this.needsSync = true;
          return false;
        }

        // Auto-migration check: If projects table is empty, look for monolithic table backups
        if (projects.length === 0) {
          let oldState = null;
          try {
            const { data } = await supabaseClient.from('app_state').select('data').eq('id', 1).maybeSingle();
            oldState = data;
          } catch (e) {
            console.log('app_state table might already be deleted or not accessible:', e);
          }

          if (oldState && oldState.data && oldState.data.projects && oldState.data.projects.length > 0) {
            await this.migrateMonolithicToRelational(oldState.data);
            return this.syncWithServer(onSyncComplete);
          } else {
            // Seed default users if users table is empty
            if (users.length === 0) {
              await supabaseClient.from('users').insert(DEFAULT_USERS);
              return this.syncWithServer(onSyncComplete);
            }
          }
        }

        // Assemble relational data into monolithic db structure for local storage
        const assembledDb = {
          users: users || [],
          projects: (projects || []).map(p => {
            return {
              id: p.id,
              name: p.name,
              step: p.step,
              deadline: p.deadline,
              originalDeadline: p.original_deadline,
              isCompleted: p.is_completed,
              isRework: p.is_rework,
              isSmallScope: p.is_small_scope,
              assignees: p.assignees || [],
              scope: p.scope || [],
              ...(p.info && Object.keys(p.info).length ? { info: p.info } : {}),
              subtasks: (subtasks || []).filter(st => st.project_id === p.id).map(st => ({
                id: st.id,
                title: st.title,
                assignedTo: st.assigned_to,
                status: st.status,
                type: st.type,
                completedAt: st.completed_at,
                items: st.items || [],
                ...(st.due_date ? { dueDate: st.due_date } : {}),
                ...(st.start_date ? { startDate: st.start_date } : {})
              })),
              dailyLogs: (dailyLogs || []).filter(dl => dl.project_id === p.id).map(dl => ({
                id: dl.id,
                date: dl.date,
                // Preserve Supabase's insertion timestamp for accurate report times.
                createdAt: dl.created_at || dl.createdAt || null,
                timestamp: dl.created_at || dl.timestamp || null,
                reporterId: dl.reporter_id,
                reporterName: dl.reporter_name,
                reporterRole: dl.reporter_role,
                status: dl.status,
                note: dl.note,
                photos: dl.photos || [],
                expectedCompletionDate: dl.expected_completion_date,
                items: dl.items || [],
                approved: dl.approved,
                approverId: dl.approver_id
              })),
              history: (history || []).filter(h => h.project_id === p.id).map(h => ({
                timestamp: h.timestamp,
                action: h.action,
                user: h.user
              }))
            };
          }),
          attendance: (attendance || []).map(a => ({
            userId: a.user_id,
            date: a.date,
            time: a.time,
            status: a.status,
            note: a.note,
            workingProjectId: a.working_project_id,
            workingProjectName: a.working_project_name,
            dailyWorkload: a.daily_workload,
            isWorkingAtWorkshop: a.is_working_at_workshop
          })),
          systemLogs: []
        };

        // Sort items chronologically
        assembledDb.projects.forEach(p => {
          p.history.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
          p.dailyLogs.sort((a, b) => b.date.localeCompare(a.date));
        });

        if (controller.signal.aborted || revision !== (this.writeRevision || 0) ||
            this.activeWriteRequests > 0 || originalCache !== localStorage.getItem(DB_KEY)) {
          this.needsSync = true;
          return false;
        }

        this.lastReadAt = Date.now();
        this.needsSync = remoteRevision !== (this.remoteRevision || 0);
        const oldDbStr = localStorage.getItem(DB_KEY);
        const newDbStr = JSON.stringify(assembledDb);
        if (oldDbStr === newDbStr) {
          console.log('Database synced, no changes detected. Skipping UI refresh.');
          this.lastSyncedAt = new Date().toISOString();
          return true;
        }
        localStorage.setItem(DB_KEY, newDbStr);
        this.lastSyncedAt = new Date().toISOString();
        console.log('Database synced from Supabase (relational tables).');
        if (onSyncComplete) onSyncComplete(assembledDb);
        if (this.liveSyncActive && this.onRemoteChange && this.onRemoteChange !== onSyncComplete) {
          this.onRemoteChange(assembledDb);
        }
        return true;
      } catch (err) {
        console.error('Relational sync failed:', err);
      } finally {
        if (this.readController === controller) this.readController = null;
      }
      return false;
    }
    return false;
  },

  // Relational writes helpers (Background, non-blocking)
  async sbUpdateProject(projectId, fields) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('projects').update(fields).eq('id', projectId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbInsertProject(p) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('projects').insert({
        id: p.id,
        name: p.name,
        step: p.step,
        deadline: p.deadline,
        original_deadline: p.originalDeadline,
        is_completed: p.isCompleted || false,
        is_rework: p.isRework || false,
        is_small_scope: p.isSmallScope || false,
        assignees: p.assignees || [],
        scope: p.scope || [],
        info: p.info || {}
      });
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbDeleteProject(projectId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('projects').delete().eq('id', projectId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbInsertSubtask(st, projectId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('subtasks').insert({
        id: st.id,
        project_id: projectId,
        title: st.title,
        assigned_to: st.assignedTo,
        status: st.status,
        type: st.type,
        completed_at: st.completedAt || null,
        items: st.items || [],
        due_date: st.dueDate || null,
        start_date: st.startDate || null
      });
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbUpdateSubtask(subtaskId, fields) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('subtasks').update(fields).eq('id', subtaskId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbDeleteSubtask(subtaskId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('subtasks').delete().eq('id', subtaskId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbInsertDailyLog(dl, projectId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('daily_logs').insert({
        id: dl.id,
        project_id: projectId,
        date: dl.date,
        reporter_id: dl.reporterId,
        reporter_name: dl.reporterName,
        reporter_role: dl.reporterRole,
        status: dl.status,
        note: dl.note,
        photos: await Promise.all((dl.photos || []).map(photo => this.uploadPhotoToStorage(photo))),
        // The column is a PostgreSQL DATE; the precise local date-time is kept in items JSON.
        expected_completion_date: dl.expectedCompletionDate ? dl.expectedCompletionDate.split('T')[0] : null,
        items: dl.items || [],
        approved: dl.approved !== false,
        approver_id: dl.approverId || null
      });
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbUpdateDailyLog(logId, fields) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const dbFields = { ...fields };
      if (Array.isArray(dbFields.photos)) {
        dbFields.photos = await Promise.all(dbFields.photos.map(photo => this.uploadPhotoToStorage(photo)));
      }
      // Keep the DATE column valid while items JSON retains the selected hour/minute.
      if (dbFields.expected_completion_date) {
        dbFields.expected_completion_date = dbFields.expected_completion_date.split('T')[0];
      }
      const { error } = await supabaseClient.from('daily_logs').update(dbFields).eq('id', logId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbDeleteDailyLog(logId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('daily_logs').delete().eq('id', logId);
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbUpsertAttendance(userId, date, fields) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { data } = await supabaseClient
        .from('attendance')
        .select('id')
        .eq('user_id', userId)
        .eq('date', date);
      
      const payload = {
        user_id: userId,
        date: date,
        time: fields.time || null,
        status: fields.status,
        note: fields.note || null,
        working_project_id: fields.workingProjectId || null,
        working_project_name: fields.workingProjectName || null,
        daily_workload: fields.dailyWorkload || null,
        is_working_at_workshop: fields.isWorkingAtWorkshop || false
      };

      if (data && data.length > 0) {
        const { error: errUpdate } = await supabaseClient.from('attendance').update(payload).eq('user_id', userId).eq('date', date);
        if (errUpdate) throw errUpdate;
      } else {
        const { error: errInsert } = await supabaseClient.from('attendance').insert(payload);
        if (errInsert) throw errInsert;
      }
    } catch (e) {
      console.error('Supabase write error details:', e);
      throw new Error(e.message || JSON.stringify(e));
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  async sbInsertHistory(h, projectId) {
    if (!supabaseClient) return;
    this.writeRevision = (this.writeRevision || 0) + 1;
    this.activeWriteRequests = (this.activeWriteRequests || 0) + 1;
    try {
      const { error } = await supabaseClient.from('project_history').insert({
        project_id: projectId,
        timestamp: h.timestamp,
        action: h.action,
        user: h.user
      });
      if (error) {
        console.error('Supabase write error details:', error);
        throw new Error(error.message || JSON.stringify(error));
      }
    } finally {
      this.activeWriteRequests = Math.max(0, this.activeWriteRequests - 1);
    }
  },

  // Remote reset database trigger
  async resetServerDb() {
    if (supabaseClient) {
      try {
        await supabaseClient.from('projects').delete().neq('id', '');
        await supabaseClient.from('attendance').delete().neq('id', 0);
        await supabaseClient.from('users').delete().neq('id', '');
        await supabaseClient.from('users').insert(DEFAULT_USERS);
        
        const seedDb = {
          users: DEFAULT_USERS,
          projects: [],
          attendance: [],
          systemLogs: []
        };
        localStorage.setItem(DB_KEY, JSON.stringify(seedDb));
        localStorage.removeItem('furni_session');
        return true;
      } catch (e) {
        console.error('Failed to reset database on Supabase.', e);
      }
    }
    return false;
  },

  // Load database from localStorage
  load() {
    // Check reset parameter in URL
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('reset') === '1') {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SESSION_KEY);
      this.resetServerDb(); // Also reset the server in background!
      // Clean query parameter from address bar
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    let data = localStorage.getItem(DB_KEY);
    let db = null;
    if (data) {
      db = JSON.parse(data);
    }
    // Overwrite database if it doesn't contain the new user usr_luan or attendance list
    if (!db || !db.users || !db.users.find(u => u.id === 'usr_luan') || !db.attendance) {
      db = {
        users: DEFAULT_USERS,
        projects: DEFAULT_PROJECTS,
        attendance: DEFAULT_ATTENDANCE,
        systemLogs: []
      };
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      localStorage.removeItem(SESSION_KEY); // Clear session
      return db;
    }
    
    // Auto-update: Ensure the assistant worker exists in db.users (Bom, Tài đã nghỉ — không tự thêm lại)
    const targetAssistants = [
      { id: 'usr_minhnhat', username: 'minh.nhat', password: '123', name: 'Minh Nhật (Thợ phụ)', role: 'assistant_worker', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=60' }
    ];
    let dbChanged = false;
    targetAssistants.forEach(a => {
      if (!db.users.some(u => u.id === a.id)) {
        db.users.push(a);
        dbChanged = true;
      }
    });

    // Auto-update: Ensure assignees exists on all projects
    let assigneesChanged = false;
    if (db.projects) {
      db.projects.forEach(p => {
        if (!p.assignees) {
          const uniqueAssignees = [...new Set(p.subtasks.map(st => st.assignedTo).filter(id => id))];
          p.assignees = uniqueAssignees;
          assigneesChanged = true;
        }
      });
    }

    // Supabase already stores the current 4-phase value. Do not rerun the
    // retired 9-step migration here because remote records do not contain its
    // old local-only marker and valid phases 3/4 would be mapped backwards.
    if (dbChanged || assigneesChanged) {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    }
    
    return db;
  },

  // Save database to localStorage
  save(data) {
    this.writeRevision = (this.writeRevision || 0) + 1;
    localStorage.setItem(DB_KEY, JSON.stringify(data));
    this.lastWriteTime = Date.now();
  },

  // Get current user session
  // ---- "Xưởng / Việc chung": one fixed, never-finished project that holds work
  // belonging to no project (dọn xưởng, mua vật tư…). Created on first use from the
  // dispatch tab; shown as a pinned list on Tiến Độ, hidden from project counts.
  WORKSHOP_ID: 'prj_workshop',
  WORKSHOP_NAME: '🏭 Xưởng / Việc chung',

  isWorkshopProject(project) {
    return !!project && (project.id || project) === this.WORKSHOP_ID;
  },

  async ensureWorkshopProject() {
    const db = this.load();
    const existing = db.projects.find(p => p.id === this.WORKSHOP_ID);
    if (existing) return existing;
    const project = {
      id: this.WORKSHOP_ID, name: this.WORKSHOP_NAME, step: 3, deadline: '', originalDeadline: '',
      isCompleted: false, isRework: false, isSmallScope: false, assignees: [],
      scope: [{ room: 'Chung', item: 'Cả phòng' }], subtasks: [], dailyLogs: [], history: []
    };
    db.projects.push(project);
    this.save(db);
    try {
      await this.sbInsertProject(project);
    } catch (error) {
      // Another device created it at the same moment: that is fine.
      if (!/duplicate|already exists|23505/i.test(error.message || '')) {
        const rollback = this.load();
        rollback.projects = rollback.projects.filter(p => p.id !== this.WORKSHOP_ID || (p.subtasks || []).length);
        this.save(rollback);
        throw error;
      }
    }
    return project;
  },

  // Raw Supabase client for modules that read their own small tables on demand
  // (e.g. crew dispatch), outside the full-table live sync.
  getClient() {
    return supabaseClient;
  },

  getCurrentUser() {
    const session = localStorage.getItem(SESSION_KEY);
    return session ? JSON.parse(session) : null;
  },

  // Login
  login(username, password) {
    const db = this.load();
    const user = db.users.find(u => u.username === username.trim() && u.password === password.trim());
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      return user;
    }
    return null;
  },

  // Logout
  logout() {
    this.stopLiveSync();
    localStorage.removeItem(SESSION_KEY);
  },

  // Get all projects
  getProjects() {
    const db = this.load();
    return db.projects;
  },

  // Get projects for a specific user role and assigned tasks
  // ---- Today's crew dispatch (Điều phối thợ), loaded on demand by the worker view.
  // A worker may see and report a task they were dispatched to today even when
  // someone else owns it ("làm cùng hôm nay"). Grants expire at the end of the day.
  dispatchGrants: null,

  vnToday() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  },

  setDispatchGrants(date, workers) {
    const byWorker = {};
    Object.entries(workers || {}).forEach(([id, w]) => {
      byWorker[id] = { attendance: w.attendance || '', rows: (w.rows || []).filter(r => r && (r.taskId || r.task)) };
    });
    this.dispatchGrants = { date, byWorker };
  },

  getDispatchFor(userId) {
    const g = this.dispatchGrants;
    if (!g || g.date !== this.vnToday()) return null;
    return g.byWorker[userId] || { attendance: '', rows: [] };
  },

  getDispatchTaskIds(userId) {
    const d = this.getDispatchFor(userId);
    if (!d || d.attendance === 'Nghỉ') return new Set();
    return new Set(d.rows.filter(r => r.taskId).map(r => r.taskId));
  },

  getProjectsForUser(user) {
    if (!user) return [];
    const base = this.getBaseProjectsForUser(user);
    if (!['lead_worker', 'assistant_worker'].includes(user.role)) return base;
    // Add projects of tasks dispatched to this worker today.
    const taskIds = this.getDispatchTaskIds(user.id);
    if (!taskIds.size) return base;
    const baseIds = new Set(base.map(p => p.id));
    const extra = this.load().projects.filter(p => !p.isCompleted && !baseIds.has(p.id) && (p.subtasks || []).some(st => taskIds.has(st.id)));
    return extra.length ? base.concat(extra) : base;
  },

  getBaseProjectsForUser(user) {
    if (!user) return [];
    const db = this.load();
    const projects = db.projects;

    // Managers see all projects (active and completed)
    if (user.role === 'manager') {
      return projects;
    }

    // Other roles only see active (non-completed) projects that are relevant to them
    const activeProjects = projects.filter(p => !p.isCompleted);

    if (user.role === 'kts' || user.role === 'sales') {
      return activeProjects;
    }

    if (user.role === 'marketing') {
      return activeProjects.filter(p => p.step <= 4 || (p.assignees && p.assignees.includes(user.id)));
    } else if (user.role === 'assistant_worker') {
      const selectedLeadId = this.getSelectedLeadWorkerForAssistant(user.id);

      // The assistant must explicitly choose how they work today. Do not mix the
      // lead worker's projects with the assistant's individual assignments.
      if (!selectedLeadId) return [];

      if (selectedLeadId === 'independent') {
        return activeProjects.filter(p => {
          const isProjectAssignee = p.assignees && p.assignees.includes(user.id);
          const hasAssignedSubtask = p.subtasks && p.subtasks.some(st => st.assignedTo === user.id);
          return isProjectAssignee || hasAssignedSubtask;
        });
      }

      const leadUser = db.users.find(u => u.id === selectedLeadId && u.role === 'lead_worker');
      return leadUser ? this.getBaseProjectsForUser(leadUser) : [];
    } else if (user.role === 'lead_worker') {
      // Get today's working project assignment via attendance
      const today = new Date().toISOString().split('T')[0];
      const todayRecord = db.attendance ? db.attendance.find(a => a.userId === user.id && a.date === today) : null;
      const todayProjectId = todayRecord && todayRecord.status === 'present' ? todayRecord.workingProjectId : '';

      return activeProjects.filter(p => {
        const isProjectAssignee = p.assignees && p.assignees.includes(user.id);
        const hasAssignedSubtask = p.subtasks && p.subtasks.some(st => st.assignedTo === user.id);
        const isTodayWorkingProject = p.id === todayProjectId;
        return isProjectAssignee || hasAssignedSubtask || isTodayWorkingProject;
      });
    }

    return activeProjects;
  },

  // Get single project
  getProject(id) {
    const db = this.load();
    return db.projects.find(p => p.id === id);
  },

  // Move project forward (only forward!)
  async advanceProject(projectId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);

    if (project && project.step < 4) {
      if (project.isRework && project.subtasks.some(st => st.type === 'rework' && st.status === 'pending')) {
        throw new Error('Không thể tiến hành khi có NHIỆM VỤ SỬA LỖI chưa hoàn thành.');
      }

      project.step += 1;
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Chuyển tiến độ sang Giai đoạn ${project.step}`,
        user: user ? user.name : 'Nhân viên'
      };
      project.history.push(hist);
      this.save(db);
      
      try {
        await this.sbUpdateProject(projectId, { step: project.step });
        await this.sbInsertHistory(hist, projectId);
      } catch (err) {
        // Rollback on failure
        const dbRollback = this.load();
        const prjRollback = dbRollback.projects.find(p => p.id === projectId);
        if (prjRollback) {
          prjRollback.step -= 1;
          prjRollback.history = prjRollback.history.filter(h => h.timestamp !== hist.timestamp);
          this.save(dbRollback);
        }
        throw err;
      }
      return project;
    }
    return null;
  },

  // Complete project entirely (Hoàn thành bàn giao)
  async completeProject(projectId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);

    if (project) {
      project.isCompleted = true;
      project.completedAt = new Date().toISOString();
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Hoàn thành công trình toàn bộ, đóng hồ sơ bàn giao`,
        user: user ? user.name : 'Sếp'
      };
      project.history.push(hist);
      this.save(db);
      
      try {
        await this.sbUpdateProject(projectId, { is_completed: true });
        await this.sbInsertHistory(hist, projectId);
      } catch (err) {
        // Rollback
        const dbRollback = this.load();
        const prjRollback = dbRollback.projects.find(p => p.id === projectId);
        if (prjRollback) {
          prjRollback.isCompleted = false;
          delete prjRollback.completedAt;
          prjRollback.history = prjRollback.history.filter(h => h.timestamp !== hist.timestamp);
          this.save(dbRollback);
        }
        throw err;
      }
      return project;
    }
    return null;
  },

  // Tasks an assistant is allowed to see in the current working mode.
  // When assisting a lead, project visibility already guarantees the task belongs
  // to that lead's project. When independent, only the assistant's own tasks show.
  getVisibleSubtasksForUser(project, user) {
    if (!project || !Array.isArray(project.subtasks)) return [];
    if (!user || user.role !== 'assistant_worker') return project.subtasks;

    const selectedLeadId = this.getSelectedLeadWorkerForAssistant(user.id);
    if (!selectedLeadId) return [];
    if (selectedLeadId === 'independent') {
      return project.subtasks.filter(st => st.assignedTo === user.id);
    }

    const isVisibleLeadProject = this.getBaseProjectsForUser(user).some(p => p.id === project.id);
    return isVisibleLeadProject ? project.subtasks : [];
  },

  // Restore a completed project without changing its current workflow phase.
  async restoreCompletedProject(projectId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    if (!project || !project.isCompleted) return null;

    const preservedStep = project.step;
    const previousCompletedAt = project.completedAt;
    project.isCompleted = false;
    delete project.completedAt;
    const hist = {
      timestamp: new Date().toISOString(),
      action: 'Đưa công trình ra khỏi kho lưu trữ, trở lại bảng tiến độ',
      user: user ? user.name : 'Sếp'
    };
    project.history.push(hist);
    this.save(db);

    try {
      await this.sbUpdateProject(projectId, {
        is_completed: false,
        step: preservedStep
      });
      await this.sbInsertHistory(hist, projectId);
    } catch (err) {
      const dbRollback = this.load();
      const projectRollback = dbRollback.projects.find(p => p.id === projectId);
      if (projectRollback) {
        projectRollback.isCompleted = true;
        if (previousCompletedAt) projectRollback.completedAt = previousCompletedAt;
        projectRollback.history = projectRollback.history.filter(h => h.timestamp !== hist.timestamp);
        this.save(dbRollback);
      }
      throw err;
    }
    return project;
  },

  // Rework (Sửa hàng lỗi)
  async triggerRework(projectId, taskTitle, assignedWorkerId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    const worker = db.users.find(u => u.id === assignedWorkerId);

    if (project) {
      project.isRework = true;
      const subtaskId = 'sub_' + Math.random().toString(36).substr(2, 9);
      const st = {
        id: subtaskId,
        title: taskTitle,
        assignedTo: assignedWorkerId,
        status: 'pending',
        type: 'rework'
      };

      project.subtasks.push(st);

      const hist = {
        timestamp: new Date().toISOString(),
        action: `Báo lỗi & Yêu cầu sửa hàng: "${taskTitle}" (Giao cho: ${worker ? worker.name : 'Chưa rõ'})`,
        user: user ? user.name : 'Nhân viên'
      };
      project.history.push(hist);

      this.save(db);
      
      try {
        await this.sbInsertSubtask(st, projectId);
        await this.sbUpdateProject(projectId, { is_rework: true });
        await this.sbInsertHistory(hist, projectId);
      } catch (err) {
        // Rollback
        const dbRollback = this.load();
        const prjRollback = dbRollback.projects.find(p => p.id === projectId);
        if (prjRollback) {
          prjRollback.subtasks = prjRollback.subtasks.filter(t => t.id !== subtaskId);
          const hasOtherRework = prjRollback.subtasks.some(t => t.type === 'rework' && t.status === 'pending');
          if (!hasOtherRework) prjRollback.isRework = false;
          prjRollback.history = prjRollback.history.filter(h => h.timestamp !== hist.timestamp);
          this.save(dbRollback);
        }
        throw err;
      }
      return st;
    }
    return null;
  },

  // Resolve subtask (normal or rework or small scope)
  async completeSubtask(projectId, subtaskId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);

    if (project) {
      const task = project.subtasks.find(st => st.id === subtaskId);
      if (task) {
        const originalStatus = task.status;
        const originalCompletedAt = task.completedAt;
        const originalItems = task.items ? JSON.parse(JSON.stringify(task.items)) : null;
        const originalIsRework = project.isRework;

        task.status = 'completed';
        task.completedAt = new Date().toISOString();
        task.items = [{ progress: 100, pendingNotes: '', expectedCompletionDate: '' }];

        const hist = {
          timestamp: new Date().toISOString(),
          action: `Hoàn thành nhiệm vụ: "${task.title}"`,
          user: user ? user.name : 'Nhân viên'
        };
        project.history.push(hist);

        const hasPendingRework = project.subtasks.some(st => st.type === 'rework' && st.status === 'pending');
        if (!hasPendingRework) {
          project.isRework = false;
        }

        this.save(db);
        
        try {
          await this.sbUpdateSubtask(subtaskId, { status: task.status, completed_at: task.completedAt, items: task.items });
          await this.sbUpdateProject(projectId, { is_rework: project.isRework });
          await this.sbInsertHistory(hist, projectId);
        } catch (err) {
          // Rollback
          const dbRollback = this.load();
          const prjRollback = dbRollback.projects.find(p => p.id === projectId);
          if (prjRollback) {
            const taskRollback = prjRollback.subtasks.find(st => st.id === subtaskId);
            if (taskRollback) {
              taskRollback.status = originalStatus;
              taskRollback.completedAt = originalCompletedAt;
              taskRollback.items = originalItems;
            }
            prjRollback.isRework = originalIsRework;
            prjRollback.history = prjRollback.history.filter(h => h.timestamp !== hist.timestamp);
            this.save(dbRollback);
          }
          throw err;
        }
        return project;
      }
    }
    return null;
  },

  // Delete subtask (Xóa nhiệm vụ)
  async deleteSubtask(projectId, subtaskId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);

    if (project) {
      const taskIndex = project.subtasks.findIndex(st => st.id === subtaskId);
      if (taskIndex > -1) {
        const task = project.subtasks[taskIndex];
        project.subtasks.splice(taskIndex, 1);

        // Check if there are any pending rework tasks left
        const hasPendingRework = project.subtasks.some(st => st.type === 'rework' && st.status === 'pending');
        if (!hasPendingRework) {
          project.isRework = false;
        }

        const hist = {
          timestamp: new Date().toISOString(),
          action: `Xóa nhiệm vụ: "${task.title}"`,
          user: user ? user.name : 'Sếp'
        };
        project.history.push(hist);

        const originalIsRework = project.isRework;
        this.save(db);

        try {
          await this.sbDeleteSubtask(subtaskId);
        } catch (err) {
          // Server still has the task: put it back locally so the screen matches.
          const dbRollback = this.load();
          const prjRollback = dbRollback.projects.find(p => p.id === projectId);
          if (prjRollback && !prjRollback.subtasks.some(st => st.id === subtaskId)) {
            prjRollback.subtasks.splice(Math.min(taskIndex, prjRollback.subtasks.length), 0, task);
            prjRollback.isRework = originalIsRework;
            prjRollback.history = (prjRollback.history || []).filter(h => h.timestamp !== hist.timestamp);
            this.save(dbRollback);
          }
          throw this.saveError(err, 'Chưa xoá được nhiệm vụ trên máy chủ');
        }
        this.sbUpdateProject(projectId, { is_rework: project.isRework })
          .catch(error => console.warn('Rework flag sync failed:', error));
        this.logHistory(hist, projectId);
        return project;
      }
    }
    return null;
  },

  // Wrap a failed write in a message the user can act on.
  saveError(err, prefix) {
    const detail = err && err.message ? err.message : String(err || '');
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return new Error(`${prefix}${offline ? ' (thiết bị đang mất mạng)' : detail ? `: ${detail}` : ''}. Vui lòng thử lại.`);
  },

  // History is secondary: a failed history write must not undo the real change.
  logHistory(hist, projectId) {
    this.sbInsertHistory(hist, projectId).catch(error => console.warn('History sync failed:', error));
  },

  // Add a task locally, wait for the server, and remove it again if the server refused.
  async addSubtask(projectId, task, hist) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    if (!project) throw new Error('Không tìm thấy công trình.');
    project.subtasks = project.subtasks || [];
    project.subtasks.push(task);
    if (hist) {
      project.history = project.history || [];
      project.history.push(hist);
    }
    this.save(db);
    try {
      await this.sbInsertSubtask(task, projectId);
    } catch (err) {
      const dbRollback = this.load();
      const prjRollback = dbRollback.projects.find(p => p.id === projectId);
      if (prjRollback) {
        prjRollback.subtasks = (prjRollback.subtasks || []).filter(st => st.id !== task.id);
        if (hist) prjRollback.history = (prjRollback.history || []).filter(h => h.timestamp !== hist.timestamp);
        this.save(dbRollback);
      }
      throw this.saveError(err, 'Chưa lưu được nhiệm vụ lên máy chủ');
    }
    if (hist) this.logHistory(hist, projectId);
    return task;
  },

  // Change task fields locally, wait for the server, and restore the old values on failure.
  // `localFields` uses app names (assignedTo); `dbFields` uses column names (assigned_to).
  async updateSubtask(projectId, taskId, localFields, dbFields, hist) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const task = project?.subtasks?.find(st => st.id === taskId);
    if (!task) throw new Error('Không tìm thấy nhiệm vụ.');
    const previous = {};
    Object.keys(localFields).forEach(key => { previous[key] = task[key]; });
    Object.assign(task, localFields);
    if (hist) {
      project.history = project.history || [];
      project.history.push(hist);
    }
    this.save(db);
    try {
      await this.sbUpdateSubtask(taskId, dbFields);
    } catch (err) {
      const dbRollback = this.load();
      const prjRollback = dbRollback.projects.find(p => p.id === projectId);
      const taskRollback = prjRollback?.subtasks?.find(st => st.id === taskId);
      if (taskRollback) Object.assign(taskRollback, previous);
      if (prjRollback && hist) prjRollback.history = (prjRollback.history || []).filter(h => h.timestamp !== hist.timestamp);
      if (prjRollback) this.save(dbRollback);
      throw this.saveError(err, 'Chưa lưu được thay đổi nhiệm vụ lên máy chủ');
    }
    if (hist) this.logHistory(hist, projectId);
    return task;
  },

  // Add Small Scope Hạng mục Phát sinh Nhỏ
  async addSmallScope(projectId, description, extendDays = 2, assignedWorkerId, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    const worker = db.users.find(u => u.id === assignedWorkerId);

    if (project) {
      const originalIsSmallScope = project.isSmallScope;
      const originalDeadline = project.deadline;

      project.isSmallScope = true;

      // Extend deadline
      const dl = new Date(project.deadline);
      dl.setDate(dl.getDate() + parseInt(extendDays));
      project.deadline = dl.toISOString().split('T')[0];

      // Add to project scope as a new room/item
      if (!project.scope) project.scope = [];
      const scopeExists = project.scope.some(s => s.room.trim().toLowerCase() === description.trim().toLowerCase());
      if (!scopeExists) {
        project.scope.push({ room: description.trim(), item: 'Cả phòng' });
      }

      // Add subtask for this room
      const subtaskId = 'sub_' + Math.random().toString(36).substr(2, 9);
      const st = {
        id: subtaskId,
        title: `[${description.trim()} - Cả phòng]: Thi công phát sinh nhỏ`,
        assignedTo: assignedWorkerId || '',
        status: 'pending',
        type: 'small_scope'
      };
      project.subtasks.push(st);

      const hist = {
        timestamp: new Date().toISOString(),
        action: `Thêm hạng mục phát sinh (Phòng mới): "${description.trim()}" (+${extendDays} ngày deadline)`,
        user: user ? user.name : 'Nhân viên'
      };
      project.history.push(hist);

      this.save(db);
      
      try {
        await this.sbInsertSubtask(st, projectId);
        await this.sbUpdateProject(projectId, { is_small_scope: true, deadline: project.deadline });
        await this.sbInsertHistory(hist, projectId);
      } catch (err) {
        // Rollback
        const dbRollback = this.load();
        const prjRollback = dbRollback.projects.find(p => p.id === projectId);
        if (prjRollback) {
          prjRollback.isSmallScope = originalIsSmallScope;
          prjRollback.deadline = originalDeadline;
          prjRollback.subtasks = prjRollback.subtasks.filter(t => t.id !== subtaskId);
          prjRollback.history = prjRollback.history.filter(h => h.timestamp !== hist.timestamp);
          this.save(dbRollback);
        }
        throw err;
      }
      return project;
    }
    return null;
  },

  // Add Large Scope (Tạo thẻ phát sinh lớn mới từ Bước 1)
  addLargeScope(parentProjectName, categoryName, deadline, userId) {
    const db = this.load();
    const user = db.users.find(u => u.id === userId);

    const parentProject = db.projects.find(p => p.name === parentProjectName);
    const parentAssignees = parentProject ? [...(parentProject.assignees || [])] : [];

    const newProject = {
      id: 'prj_ps_' + Math.random().toString(36).substr(2, 9),
      name: `[PHÁT SINH] - ${parentProjectName} - ${categoryName}`,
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
      assignees: parentAssignees,
      history: [
        {
          timestamp: new Date().toISOString(),
          action: `Khởi tạo công trình phát sinh lớn từ dự án gốc: ${parentProjectName}`,
          user: user ? user.name : 'Nhân viên'
        }
      ]
    };

    db.projects.push(newProject);
    this.save(db);
    
    this.sbInsertProject(newProject).then(() => {
      this.sbInsertHistory(newProject.history[0], newProject.id);
    }).catch(err => {
      console.error('Supabase write error details:', err);
    });
    return newProject;
  },

  // Submit Daily Log (Báo cáo cuối ngày)
  // submittedById: set when someone files this report on behalf of userId (e.g. Minh Nhật
  // reporting a lead's task from the crew summary). It is kept inside each item because the
  // items JSON is the only free-form field stored in Supabase.
  submitDailyLog(projectId, status, note, photos = [], userId, expectedCompletionDate = '', items = [], approverId = '', submittedById = '', reportDate = '') {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    const submitter = submittedById && submittedById !== userId ? db.users.find(u => u.id === submittedById) : null;
    if (submitter) items = items.map(it => ({ ...it, submittedById: submitter.id, submittedByName: submitter.name }));

    if (project) {
      if (photos.length < 1) {
        throw new Error('Yêu cầu bắt buộc đính kèm tối thiểu 1 ảnh thực tế.');
      }

      const logId = 'log_' + Math.random().toString(36).substr(2, 9);
      const isAssistant = user && user.role === 'assistant_worker';

      // Report day follows Vietnam time (UTC+7), not UTC, so early-morning reports land on the right day.
      // reportDate (YYYY-MM-DD) lets a worker file a missed report for an earlier day.
      const today = /^\d{4}-\d{2}-\d{2}$/.test(reportDate) ? reportDate
        : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const todayRecord = db.attendance ? db.attendance.find(a => a.userId === userId && a.date === today) : null;
      const isWorkshopToday = todayRecord && (todayRecord.isWorkingAtWorkshop === true || todayRecord.isWorkingAtWorkshop === 'true');

      // Reports no longer wait for lead approval. For an assistant, approverId now only records
      // the lead they worked with ("làm cùng"), which makes this a shared report.
      const needsApproval = false;
      const worksWithLead = isAssistant && approverId && approverId !== 'independent';
      const companion = worksWithLead ? db.users.find(u => u.id === approverId) : null;

      const nowIso = new Date().toISOString();
      const newLog = {
        id: logId,
        date: today,
        createdAt: nowIso,
        timestamp: nowIso,
        reporterId: userId,
        reporterName: user ? user.name : 'Thợ thi công',
        reporterRole: user ? user.role : 'worker',
        status: status, // 'on_track' | 'delayed'
        note: note,
        photos: photos,
        expectedCompletionDate: expectedCompletionDate,
        items: items,
        approved: !needsApproval,
        approverId: approverId
      };

      project.dailyLogs.unshift(newLog);

      const hist = {
        timestamp: new Date().toISOString(),
        action: worksWithLead
          ? `Gửi báo cáo chung (làm cùng ${companion ? companion.name : 'thợ chính'}): Trạng thái [${status === 'on_track' ? 'Đúng tiến độ' : 'Bị chậm'}], Dự kiến xong: ${expectedCompletionDate || 'Chưa đặt'}`
          : `Gửi báo cáo${isAssistant ? ' thợ phụ (làm độc lập)' : ''}${submitter ? ` (do ${submitter.name} báo cáo thay)` : ''}: Trạng thái [${status === 'on_track' ? 'Đúng tiến độ' : 'Bị chậm'}], Dự kiến xong: ${expectedCompletionDate || 'Chưa đặt'}`,
        user: submitter ? submitter.name : (user ? user.name : 'Nhân viên')
      };
      project.history.push(hist);

      this.save(db);
      
      this.sbInsertDailyLog(newLog, projectId);
      this.sbInsertHistory(hist, projectId);
      return newLog;
    }
    return null;
  },

  // Who actually filed a report when it was made on someone else's behalf, else null.
  getLogSubmitter(log) {
    const item = (log && Array.isArray(log.items) ? log.items : []).find(it => it && it.submittedById);
    return item && item.submittedById !== log.reporterId ? { id: item.submittedById, name: item.submittedByName || '' } : null;
  },

  // Phê duyệt báo cáo thợ phụ bởi thợ chính
  approveDailyLog(projectId, logId, status, note, expectedCompletionDate, items, photos, leadUserId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const leadUser = db.users.find(u => u.id === leadUserId);

    if (project) {
      const log = project.dailyLogs.find(l => l.id === logId);
      if (log) {
        log.status = status;
        log.note = note;
        log.expectedCompletionDate = expectedCompletionDate;
        log.items = items;
        log.photos = photos;
        log.approved = true;
        log.approvedBy = leadUser ? leadUser.name : 'Thợ chính';
        log.approvedAt = new Date().toISOString();

        // Update subtasks status upon Lead Worker approval
        if (log.items && log.items.length > 0 && project.subtasks) {
          log.items.forEach(it => {
            if (it.taskId) {
              const st = project.subtasks.find(s => s.id === it.taskId);
              if (st) {
                const isDone = it.isCompleted === true || it.progress === 100;
                st.status = isDone ? 'completed' : 'pending';
                st.completedAt = isDone ? (log.createdAt || new Date().toISOString()) : null;
                st.items = [{
                  progress: it.progress || (isDone ? 100 : 50),
                  todayWork: it.todayWork || '',
                  pendingNotes: isDone ? '' : (it.pendingNotes || ''),
                  expectedCompletionDate: isDone ? '' : (it.expectedCompletionDate || '')
                }];
                this.sbUpdateSubtask(st.id, {
                  status: st.status,
                  completed_at: st.completedAt,
                  items: st.items
                });
              }
            }
          });
        }

        const hist = {
          timestamp: new Date().toISOString(),
          action: `Phê duyệt báo cáo của thợ phụ: Trạng thái [${status === 'on_track' ? 'Đúng tiến độ' : 'Bị chậm'}], Dự kiến xong: ${expectedCompletionDate || 'Chưa đặt'}`,
          user: leadUser ? leadUser.name : 'Thợ chính'
        };
        project.history.push(hist);

        this.save(db);
        
        this.sbUpdateDailyLog(logId, {
          status: log.status,
          note: log.note,
          expected_completion_date: log.expectedCompletionDate,
          items: log.items,
          photos: log.photos,
          approved: true,
          approver_id: leadUserId
        });
        this.sbInsertHistory(hist, projectId);
        return log;
      }
    }
    return null;
  },

  // Get attendance records for a specific date
  getAttendance(date) {
    const db = this.load();
    if (!db.attendance) db.attendance = [];

    // Temporarily only check attendance for workers (lead_worker and assistant_worker)
    const targetUsers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');

    return targetUsers.map(user => {
      const record = db.attendance.find(a => a.userId === user.id && a.date === date);
      return {
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        userAvatar: user.avatar,
        date: date,
        time: record ? record.time : '',
        status: record ? record.status : 'no_record', // 'present' | 'absent' | 'no_record'
        note: record ? record.note : '',
        workingProjectId: record ? (record.workingProjectId || '') : '',
        workingProjectName: record ? (record.workingProjectName || '') : '',
        dailyWorkload: record ? (record.dailyWorkload || '') : '',
        isWorkingAtWorkshop: record ? (record.isWorkingAtWorkshop === true || record.isWorkingAtWorkshop === 'true') : false
      };
    });
  },

  // Get today's attendance for a single user
  getUserAttendanceToday(userId) {
    const db = this.load();
    if (!db.attendance) db.attendance = [];
    const today = new Date().toISOString().split('T')[0];
    return db.attendance.find(a => a.userId === userId && a.date === today) || null;
  },

  // Self Check-in
  checkIn(userId, note) {
    const db = this.load();
    if (!db.attendance) db.attendance = [];
    const today = new Date().toISOString().split('T')[0];
    const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    const existing = db.attendance.find(a => a.userId === userId && a.date === today);
    if (existing) {
      existing.time = time;
      existing.status = 'present';
      existing.note = note;
    } else {
      db.attendance.push({
        userId,
        date: today,
        time,
        status: 'present',
        note
      });
    }

    this.save(db);
    
    this.sbUpsertAttendance(userId, today, {
      time,
      status: 'present',
      note
    });
    return today;
  },

  // Manager updates attendance
  updateAttendance(userId, date, status, time, note, workingProjectId = '', workingProjectName = '', dailyWorkload = '', isWorkingAtWorkshop = false) {
    const db = this.load();
    if (!db.attendance) db.attendance = [];

    const existing = db.attendance.find(a => a.userId === userId && a.date === date);
    if (existing) {
      existing.status = status;
      existing.time = time;
      existing.note = note;
      existing.workingProjectId = workingProjectId;
      existing.workingProjectName = workingProjectName;
      existing.dailyWorkload = dailyWorkload;
      existing.isWorkingAtWorkshop = isWorkingAtWorkshop;
    } else {
      db.attendance.push({
        userId,
        date,
        status,
        time,
        note,
        workingProjectId,
        workingProjectName,
        dailyWorkload,
        isWorkingAtWorkshop
      });
    }

    this.save(db);
    
    this.sbUpsertAttendance(userId, date, {
      status,
      time,
      note,
      workingProjectId,
      workingProjectName,
      dailyWorkload,
      isWorkingAtWorkshop
    });
    return true;
  },

  // Get analytics data for Manager
  getAnalytics() {
    const db = this.load();
    const projects = db.projects;

    // 1. Biểu đồ luồng (Pipeline distribution)
    const pipeline = {
      design: 0,    // Giai đoạn 1: Thiết Kế
      workshop: 0,  // Giai đoạn 2: Gia Công Tại Xưởng
      onsite: 0,    // Giai đoạn 3: Lắp Ráp Tại Công Trình
      completed: 0  // Giai đoạn 4: Đã Bàn Giao
    };

    projects.forEach(p => {
      if (p.step === 1) pipeline.design++;
      else if (p.step === 2) pipeline.workshop++;
      else if (p.step === 3) pipeline.onsite++;
      else if (p.step === 4 || p.isCompleted) pipeline.completed++;
    });

    // 2. Tỷ lệ lỗi (Đỏ) & Phát sinh (Cam)
    let totalErrors = 0;
    let totalScopeChanges = 0;
    let delayReasons = {
      'Khách đổi ý/chậm duyệt': 0,
      'Sản xuất/Thi công sai lỗi': 0,
      'Tắc nghẽn hiện trường': 0,
      'Trễ vật tư/phụ kiện': 0
    };

    projects.forEach(p => {
      if (p.isRework) totalErrors++;
      if (p.isSmallScope || p.name.includes('[PHÁT SINH]')) totalScopeChanges++;

      // Analyze delay reasons from frozen projects and delayed logs (So khớp từ khóa tiếng Việt thông minh)
      if (p.isFrozen && p.freezeReason) {
        const reasonLower = p.freezeReason.toLowerCase();
        if (reasonLower.includes('khách') || reasonLower.includes('duyệt') || reasonLower.includes('đổi ý') || reasonLower.includes('ngâm') || reasonLower.includes('chờ')) {
          delayReasons['Khách đổi ý/chậm duyệt']++;
        } else if (reasonLower.includes('hiện trường') || reasonLower.includes('tắc') || reasonLower.includes('mặt bằng') || reasonLower.includes('chưa giao') || reasonLower.includes('vướng')) {
          delayReasons['Tắc nghẽn hiện trường']++;
        } else if (reasonLower.includes('vật tư') || reasonLower.includes('thiếu') || reasonLower.includes('phụ kiện') || reasonLower.includes('chưa về') || reasonLower.includes('gỗ') || reasonLower.includes('ray')) {
          delayReasons['Trễ vật tư/phụ kiện']++;
        }
      }

      // Analyze subtasks for reworks
      p.subtasks.forEach(st => {
        if (st.type === 'rework') {
          delayReasons['Sản xuất/Thi công sai lỗi']++;
        }
      });

      // Count notes
      p.dailyLogs.forEach(l => {
        if (l.approved !== false && l.status === 'delayed' && l.note) {
          const noteText = l.note.toLowerCase();
          if (noteText.includes('vật tư') || noteText.includes('thiếu') || noteText.includes('phụ kiện') || noteText.includes('chưa về') || noteText.includes('ray') || noteText.includes('gỗ') || noteText.includes('bản lề') || noteText.includes('trễ')) {
            delayReasons['Trễ vật tư/phụ kiện']++;
          }
        }
      });
    });

    // 3. Năng suất nhân sự (Động theo dữ liệu thực tế)
    // Designers (KTS)
    const ktsUsers = db.users.filter(u => u.role === 'kts');
    const designers = ktsUsers.map(u => {
      let frozenCount = 0;
      projects.forEach(p => {
        p.history.forEach(h => {
          if (h.action.includes('Đóng băng') && (p.subtasks.some(st => st.assignedTo === u.id) || h.action.includes(u.name))) {
            frozenCount++;
          }
        });
      });
      return {
        name: u.name,
        frozenCount: frozenCount
      };
    });

    // Assembly workers / Teams
    const workerUsers = db.users.filter(u => u.role === 'lead_worker' || u.role === 'assistant_worker');
    const teams = workerUsers.map(u => {
      let completedOnTime = 0;
      let errorCount = 0;
      projects.forEach(p => {
        p.subtasks.forEach(st => {
          if (st.assignedTo === u.id) {
            if (st.status === 'completed') {
              completedOnTime++;
            }
            if (st.type === 'rework') {
              errorCount++;
            }
          }
        });
      });
      return {
        name: u.name,
        completedOnTime: completedOnTime,
        errorCount: errorCount
      };
    });

    return {
      pipeline,
      errorsCount: totalErrors,
      scopeCount: totalScopeChanges,
      delayReasons,
      designers,
      teams
    };
  },

  // Delete project completely (Xóa công trình)
  deleteProject(projectId, userId) {
    const db = this.load();
    const prjIdx = db.projects.findIndex(p => p.id === projectId);
    if (prjIdx > -1) {
      db.projects.splice(prjIdx, 1);
      
      const user = db.users.find(u => u.id === userId);
      db.systemLogs.push({
        timestamp: new Date().toISOString(),
        action: `Xóa hoàn toàn công trình`,
        user: user ? user.name : 'Sếp'
      });

      this.save(db);
      
      this.sbDeleteProject(projectId);
      return true;
    }
    return false;
  },

  // ---- Tên việc: one rule for every place that creates or renames a task.
  // A task is a món (tủ bếp dưới, tủ áo PN1…) or, for workshop work, a job for the whole
  // project ("Cả công trình": Cắt CNC, Dán cạnh…). The công đoạn is tapped in the report.
  WHOLE_PROJECT_ROOM: 'Cả công trình',

  // null = fine; { level: 'block' } = refuse; { level: 'warn' } = ask once, may still save.
  checkTaskName(text, room = '') {
    const value = String(text || '').trim();
    const letters = (value.match(/\p{L}/gu) || []).length;
    if (letters < 3) {
      return { level: 'block', message: 'Tên việc chưa rõ nghĩa (cần ít nhất 3 chữ cái). VD: "Lắp ráp tủ bếp dưới".' };
    }
    if (room === this.WHOLE_PROJECT_ROOM) return null;
    const plain = value.toLocaleLowerCase('vi-VN').replace(/[()+.,;:!-]/g, ' ').replace(/\s+/g, ' ').trim();
    const generic = /^(cắt cnc|cắt ván|cnc|dán cạnh|lắp ráp|ráp|lắp|lắp đặt|ráp hàng|hoàn thiện|lắp ráp hoàn thiện|ráp hoàn thiện|lắp hoàn thiện|đi keo hoàn thiện|sửa|sửa chữa|vệ sinh|bàn giao|đi ráp|đi lắp)( (tại|ở) (xưởng|công trình|văn phòng))?$/;
    if (generic.test(plain)) {
      return { level: 'warn', message: 'Làm món gì? VD: "Lắp ráp tủ bếp dưới". Nếu là việc cho cả công trình thì chọn "Cả công trình".' };
    }
    return null;
  },

  // ---- Dời hạn công trình: always with a reason, recorded in the project history.
  DEADLINE_HISTORY_PREFIX: 'Dời hạn công trình',

  // How many times the deadline was moved with "Dời hạn" (read from the history log).
  countDeadlineChanges(project) {
    return (project && project.history || []).filter(h => String(h.action || '').startsWith(this.DEADLINE_HISTORY_PREFIX)).length;
  },

  // Move the deadline, wait for the server, and restore the old date if it refused.
  async postponeDeadline(projectId, newDeadline, reason, userId) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(newDeadline || ''))) throw new Error('Vui lòng chọn ngày hạn mới.');
    const why = String(reason || '').trim();
    if (!why) throw new Error('Vui lòng ghi lý do dời hạn.');
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    if (!project) throw new Error('Không tìm thấy công trình.');
    const oldDeadline = project.deadline;
    if (oldDeadline === newDeadline) throw new Error('Hạn mới đang trùng với hạn hiện tại.');
    const user = db.users.find(u => u.id === userId);
    const hist = {
      timestamp: new Date().toISOString(),
      action: `${this.DEADLINE_HISTORY_PREFIX}: ${oldDeadline || 'chưa đặt'} → ${newDeadline}. Lý do: ${why}`,
      user: user ? user.name : 'Nhân viên'
    };
    project.deadline = newDeadline;
    project.history = project.history || [];
    project.history.push(hist);
    this.save(db);
    try {
      await this.sbUpdateProject(projectId, { deadline: newDeadline });
    } catch (err) {
      const dbRollback = this.load();
      const prjRollback = dbRollback.projects.find(p => p.id === projectId);
      if (prjRollback) {
        prjRollback.deadline = oldDeadline;
        prjRollback.history = (prjRollback.history || []).filter(h => h.timestamp !== hist.timestamp);
        this.save(dbRollback);
      }
      throw this.saveError(err, 'Chưa lưu được hạn mới lên máy chủ');
    }
    this.logHistory(hist, projectId);
    return project;
  },

  updateProjectInfo(projectId, newName, newDeadline, userId, assignees = null, scope = null) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    if (project) {
      const oldName = project.name;
      const oldDeadline = project.deadline;
      
      project.name = newName;
      project.deadline = newDeadline;

      if (assignees !== null) {
        project.assignees = assignees;
      }
      if (scope !== null) {
        project.scope = scope;
      }

      const user = db.users.find(u => u.id === userId);
      const assigneesText = assignees ? ` | Giao phụ trách: [${assignees.map(id => {
        const assignedUser = db.users.find(u => u.id === id);
        return assignedUser ? assignedUser.name : id;
      }).join(', ')}]` : '';

      const hist = {
        timestamp: new Date().toISOString(),
        action: `Sửa thông tin công trình: Tên "${oldName}" -> "${newName}", Hạn "${oldDeadline}" -> "${newDeadline}"${assigneesText}${scope ? ' | Cập nhật hạng mục thi công' : ''}`,
        user: user ? user.name : 'Sếp'
      };
      project.history.push(hist);

      this.save(db);
      
      this.sbUpdateProject(projectId, {
        name: newName,
        deadline: newDeadline,
        assignees: project.assignees,
        scope: project.scope
      });
      this.sbInsertHistory(hist, projectId);
      return project;
    }
    return null;
  },

  // Add a scope item to a project
  addScopeItem(projectId, room, item, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    if (project) {
      if (!project.scope) project.scope = [];
      project.scope.push({ room: room.trim(), item: item.trim() });
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Thêm hạng mục thi công: [${room}] - ${item}`,
        user: user ? user.name : 'Sếp'
      };
      project.history.push(hist);
      this.save(db);
      
      this.sbUpdateProject(projectId, { scope: project.scope });
      this.sbInsertHistory(hist, projectId);
      return project;
    }
    return null;
  },

  // Edit a scope item in a project (by index)
  editScopeItem(projectId, scopeIndex, newRoom, newItem, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    if (project && project.scope && project.scope[scopeIndex] !== undefined) {
      const old = project.scope[scopeIndex];
      project.scope[scopeIndex] = { room: newRoom.trim(), item: newItem.trim() };
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Sửa hạng mục: [${old.room} - ${old.item}] → [${newRoom} - ${newItem}]`,
        user: user ? user.name : 'Sếp'
      };
      project.history.push(hist);
      this.save(db);
      
      this.sbUpdateProject(projectId, { scope: project.scope });
      this.sbInsertHistory(hist, projectId);
      return project;
    }
    return null;
  },

  // Delete a scope item from a project (by index)
  deleteScopeItem(projectId, scopeIndex, userId) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    if (project && project.scope && project.scope[scopeIndex] !== undefined) {
      const removed = project.scope.splice(scopeIndex, 1)[0];
      const hist = {
        timestamp: new Date().toISOString(),
        action: `Xóa hạng mục thi công: [${removed.room}] - ${removed.item}`,
        user: user ? user.name : 'Sếp'
      };
      project.history.push(hist);
      this.save(db);
      
      this.sbUpdateProject(projectId, { scope: project.scope });
      this.sbInsertHistory(hist, projectId);
      return project;
    }
    return null;
  },

  // Edit daily log (Chỉnh sửa báo cáo nhật ký hàng ngày)
  editDailyLog(projectId, logId, note, status, expectedCompletionDate, photos, items, userId, approverId = undefined) {
    const db = this.load();
    const project = db.projects.find(p => p.id === projectId);
    const user = db.users.find(u => u.id === userId);
    if (project && project.dailyLogs) {
      const log = project.dailyLogs.find(l => l.id === logId);
      if (log) {
        log.note = note;
        log.status = status;
        log.expectedCompletionDate = expectedCompletionDate;
        if (photos !== undefined) log.photos = photos;
        if (items !== undefined) log.items = items;
        if (approverId !== undefined) log.approverId = approverId;
        
        log.isEdited = true;
        log.editedAt = new Date().toISOString();
        log.editedBy = user ? user.name : 'Nhân viên';

        const hist = {
          timestamp: new Date().toISOString(),
          action: `✏️ [ĐÃ SỬA BÁO CÁO] Báo cáo ngày ${log.date} của ${log.reporterName} đã được chỉnh sửa bởi ${user ? user.name : 'Nhân viên'}`,
          user: user ? user.name : 'Nhân viên'
        };
        project.history.push(hist);

        this.save(db);
        
        this.sbUpdateDailyLog(logId, {
          note: log.note,
          status: log.status,
          expected_completion_date: log.expectedCompletionDate,
          photos: log.photos,
          items: log.items,
          approver_id: log.approverId,
          is_edited: true,
          edited_at: log.editedAt,
          edited_by: log.editedBy
        });
        this.sbInsertHistory(hist, projectId);
        return true;
      }
    }
    return false;
  },

  // Delete daily log (Xóa báo cáo nhật ký hàng ngày)
  deleteDailyLog(projectId, logId, userId) {
    const db = this.load();
    const user = db.users.find(u => u.id === userId);
    
    // Workers cannot delete submitted daily report history
    if (user && ['lead_worker', 'assistant_worker'].includes(user.role)) {
      console.warn('Thợ không có quyền xóa báo cáo đã gửi.');
      return false;
    }
    
    const project = db.projects.find(p => p.id === projectId);
    if (project && project.dailyLogs) {
      const idx = project.dailyLogs.findIndex(l => l.id === logId);
      if (idx > -1) {
        const removed = project.dailyLogs[idx];
        project.dailyLogs.splice(idx, 1);
        
        // Re-evaluate and synchronize subtasks to the latest remaining daily log
        if (project.subtasks && project.subtasks.length > 0) {
          project.subtasks.forEach(st => {
            let latestMatchedLog = null;
            let latestMatchedItem = null;

            if (project.dailyLogs && project.dailyLogs.length > 0) {
              for (let lIdx = 0; lIdx < project.dailyLogs.length; lIdx++) {
                const dlog = project.dailyLogs[lIdx];
                if (dlog.approved === false) continue;
                if (dlog.items && dlog.items.length > 0) {
                  const mItem = dlog.items.find(it => it.taskId === st.id);
                  if (mItem) {
                    latestMatchedLog = dlog;
                    latestMatchedItem = mItem;
                    break;
                  }
                }
              }
            }

            if (latestMatchedItem) {
              const isDone = latestMatchedItem.progress === 100 || latestMatchedItem.isCompleted === true;
              st.status = isDone ? 'completed' : 'pending';
              st.completedAt = isDone ? (latestMatchedLog.createdAt || new Date().toISOString()) : null;
              st.items = [{
                progress: latestMatchedItem.progress,
                todayWork: latestMatchedItem.todayWork || '',
                pendingNotes: isDone ? '' : (latestMatchedItem.pendingNotes || ''),
                expectedCompletionDate: isDone ? '' : (latestMatchedItem.expectedCompletionDate || '')
              }];
            } else {
              // Revert subtask to initial clean state if no reports remain
              st.status = 'pending';
              st.completedAt = null;
              st.items = [];
            }

            // Sync updated subtask to Supabase
            this.sbUpdateSubtask(st.id, {
              status: st.status,
              completed_at: st.completedAt,
              items: st.items
            });
          });
        }

        const hist = {
          timestamp: new Date().toISOString(),
          action: `🗑️ [XÓA BÁO CÁO] Đã xóa báo cáo của: ${removed.reporterName} (Ngày: ${removed.date})`,
          user: user ? user.name : 'Sếp'
        };
        project.history.push(hist);

        this.save(db);
        
        this.sbDeleteDailyLog(logId);
        this.sbInsertHistory(hist, projectId);
        return true;
      }
    }
    return false;
  },

  setSelectedLeadWorkerForAssistant(assistantId, leadWorkerId) {
    localStorage.setItem(`selected_lead_worker_${assistantId}`, leadWorkerId);
  },

  getSelectedLeadWorkerForAssistant(assistantId) {
    return localStorage.getItem(`selected_lead_worker_${assistantId}`) || '';
  }
};
