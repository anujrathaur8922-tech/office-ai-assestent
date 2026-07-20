/* =====================================================
   OfficeAI — app.js (Full Rewrite)
   Modular, fully functional, CRUD + AI + Charts
   ===================================================== */

'use strict';

/* ════════════════════════════════════
   1. AUTHENTICATION & DATA LAYER
   ════════════════════════════════════ */
let currentUser = null;

const Auth = {
  users() { return JSON.parse(localStorage.getItem('oa2_users')) || []; },
  saveUser(u) { const a = this.users(); a.push(u); localStorage.setItem('oa2_users', JSON.stringify(a)); },
  getSession() { return localStorage.getItem('oa2_session'); },
  setSession(email) { localStorage.setItem('oa2_session', email); },
  clearSession() { localStorage.removeItem('oa2_session'); },
  findUser(email) { return this.users().find(u => u.email === email); }
};

const Store = {
  _k: { tasks: 'oa2_tasks', reminders: 'oa2_reminders', docs: 'oa2_docs', log: 'oa2_log' },
  setPrefix(email) {
    const p = email ? `oa2_${email.replace(/[^a-z0-9]/gi, '')}_` : 'oa2_';
    this._k = { tasks: p+'tasks', reminders: p+'rems', docs: p+'docs', log: p+'log' };
  },
  _get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } },
  _set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },

  tasks()      { return this._get(this._k.tasks); },
  reminders()  { return this._get(this._k.reminders); },
  docs()       { return this._get(this._k.docs); },
  log()        { return this._get(this._k.log); },

  saveTask(t)  { const a = this.tasks(); const i = a.findIndex(x => x.id === t.id); i>=0 ? a[i]=t : a.unshift(t); this._set(this._k.tasks, a); log(`Task: "${t.title}"`); },
  saveRem(r)   { const a = this.reminders(); const i = a.findIndex(x => x.id === r.id); i>=0 ? a[i]=r : a.unshift(r); this._set(this._k.reminders, a); log(`Reminder: "${r.title}"`); },
  saveDoc(d)   { const a = this.docs(); const i = a.findIndex(x => x.id === d.id); i>=0 ? a[i]=d : a.unshift(d); this._set(this._k.docs, a); log(`Doc: "${d.title}"`); },
  delTask(id)  { this._set(this._k.tasks, this.tasks().filter(t => t.id !== id)); log('Task deleted'); },
  delRem(id)   { this._set(this._k.reminders, this.reminders().filter(r => r.id !== id)); log('Reminder deleted'); },
  delDoc(id)   { this._set(this._k.docs, this.docs().filter(d => d.id !== id)); log('Document deleted'); },
  updateTaskStatus(id, s) {
    const a = this.tasks().map(t => t.id === id ? {...t, status: s} : t);
    this._set(this._k.tasks, a);
    log(`Task status → ${s}`);
  },
  clearLog() { this._set(this._k.log, []); },
};

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function today() { return new Date().toISOString().split('T')[0]; }
function log(msg) {
  const arr = Store.log();
  arr.unshift({ msg, time: new Date().toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'}) });
  if (arr.length > 80) arr.pop();
  Store._set(Store._k.log, arr);
}
function fmtDate(d) {
  if (!d) return '—';
  return dayjs(d).format('D MMM YYYY');
}

/* ════════════════════════════════════
   2. NAVIGATION
   ════════════════════════════════════ */
const PAGES = ['dashboard','tasks','reminders','documents','assistant','analytics'];
const PAGE_LABELS = {
  dashboard: 'Dashboard', tasks: 'Tasks', reminders: 'Reminders',
  documents: 'Documents', assistant: 'Assistant', analytics: 'Analytics',
};

function navigate(page) {
  PAGES.forEach(p => {
    document.getElementById('page-' + p).classList.toggle('active', p === page);
    document.querySelector(`[data-page="${p}"]`).classList.toggle('active', p === page);
  });
  document.getElementById('breadcrumb').textContent = PAGE_LABELS[page];
  window._activePage = page;
  if (page === 'dashboard')  renderDashboard();
  if (page === 'tasks')      renderTaskTable();
  if (page === 'reminders')  renderReminders();
  if (page === 'documents')  renderDocTable();
  if (page === 'analytics')  renderAnalytics();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => navigate(btn.dataset.page));
});

/* Sidebar toggle */
const _sidebar = document.getElementById('sidebar');
const _main    = document.getElementById('main');
document.getElementById('sidebarToggle').addEventListener('click', () => {
  _sidebar.classList.toggle('collapsed');
  _main.classList.toggle('collapsed');
  lucide.createIcons();
});

/* ════════════════════════════════════
   3. CLOCK
   ════════════════════════════════════ */
function tickClock() {
  const now = new Date();
  document.getElementById('liveClock').textContent =
    now.toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
}
tickClock();
setInterval(tickClock, 1000);

/* ════════════════════════════════════
   18. BOOT & INITIALIZATION
   ════════════════════════════════════ */
let isSignUp = false;

function initAuth() {
  const session = Auth.getSession();
  if (session) {
    const u = Auth.findUser(session);
    if (u) {
      currentUser = u;
      finishLogin();
      return;
    }
  }
  
  // Show auth screen if not logged in
  document.getElementById('app').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  
  // Shows an inline error on the auth screen
  function showAuthErr(msg) {
    const errEl = document.getElementById('authErrorMsg');
    errEl.innerHTML = `<i data-lucide="alert-circle" style="width:15px;height:15px"></i> ${msg}`;
    errEl.style.display = 'flex';
    lucide.createIcons();
  }
  
  // Toggle bind
  document.getElementById('authToggleBtn').addEventListener('click', () => {
    isSignUp = !isSignUp;
    document.getElementById('authErrorMsg').style.display = 'none';
    document.getElementById('authTitle').textContent = isSignUp ? 'Create Account' : 'Welcome Back';
    document.getElementById('authSub').textContent = isSignUp ? 'Start automating your office tasks' : 'Sign in to your OfficeAI workspace';
    document.getElementById('authSubmit').textContent = isSignUp ? 'Sign Up' : 'Sign In';
    document.getElementById('authToggleText').textContent = isSignUp ? 'Already have an account?' : "Don't have an account?";
    document.getElementById('authToggleBtn').textContent = isSignUp ? 'Sign In' : 'Sign Up';
    document.getElementById('nameField').style.display = isSignUp ? 'flex' : 'none';
    if(isSignUp) document.getElementById('authName').setAttribute('required', 'true');
    else document.getElementById('authName').removeAttribute('required');
  });

  // Clear error on input
  document.getElementById('authForm').addEventListener('input', () => {
    document.getElementById('authErrorMsg').style.display = 'none';
  });

  // Form submit
  document.getElementById('authForm').addEventListener('submit', e => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim().toLowerCase();
    const pass = document.getElementById('authPass').value.trim();
    
    if (isSignUp) {
      const name = document.getElementById('authName').value.trim();
      if (Auth.findUser(email)) return showAuthErr('This email is already registered.');
      
      const newUser = { email, pass, name, created: new Date().toISOString() };
      Auth.saveUser(newUser);
      Auth.setSession(email);
      currentUser = newUser;
      toast('Account created successfully!', 'success');
      finishLogin();
    } else {
      const u = Auth.findUser(email);
      if (!u || u.pass !== pass) return showAuthErr('Invalid email or password.');
      
      Auth.setSession(email);
      currentUser = u;
      toast(`Welcome back, ${u.name}!`, 'success');
      finishLogin();
    }
  });
}

function finishLogin() {
  Store.setPrefix(currentUser.email);
  
  // Update sidebar profile
  document.getElementById('sidebarName').textContent = currentUser.name;
  const initials = currentUser.name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();
  document.getElementById('sidebarAvatar').textContent = initials;
  
  // Update Dashboard Welcome text
  const fn = currentUser.name.split(' ')[0];
  document.getElementById('dashboardTitle').innerHTML = `${timeGreeting()}, ${fn} 👋`;

  // Switch UI
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  
  init();
}

document.getElementById('logoutBtn').addEventListener('click', () => {
  Auth.clearSession();
  currentUser = null;
  document.getElementById('authForm').reset();
  document.getElementById('app').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
});

// Run Init Auth sequence
initAuth();

/* ════════════════════════════════════
   4. TOAST
   ════════════════════════════════════ */
let _toastTimer;
function toast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'show ' + type;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

/* ════════════════════════════════════
   5. MODALS
   ════════════════════════════════════ */
function openModal(id) {
  document.getElementById(id).classList.add('open');
  lucide.createIcons();
}
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Close button handlers
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});
// Click outside to close
document.querySelectorAll('.modal-overlay').forEach(ov => {
  ov.addEventListener('click', e => { if (e.target === ov) closeModal(ov.id); });
});
// ESC key
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(ov => closeModal(ov.id));
  }
});

/* ════════════════════════════════════
   6. STATS / BADGES
   ════════════════════════════════════ */
function calculateCompletion(tasks) {
  if (!tasks || tasks.length === 0) return 0;
  const done = tasks.filter(t => t.status === 'done').length;
  const ip = tasks.filter(t => t.status === 'in-progress').length;
  // Math: (done tasks * 1) + (in-progress tasks * 0.5) / total
  return Math.round(((done + (ip * 0.5)) / tasks.length) * 100);
}

function updateStats() {
  const tasks = Store.tasks();
  const done  = tasks.filter(t => t.status === 'done').length;
  const pct   = calculateCompletion(tasks);
  const rems  = Store.reminders().length;
  const docs  = Store.docs().length;

  document.getElementById('s-total').textContent      = tasks.length;
  document.getElementById('s-done-inline').textContent = done;
  document.getElementById('s-reminders').textContent  = rems;
  document.getElementById('s-docs').textContent       = docs;
  document.getElementById('s-pct').textContent        = pct + '%';

  const badge = document.getElementById('reminderBadge');
  badge.textContent = rems;
  badge.dataset.count = rems;

  // Notification dot
  const pending = tasks.filter(t => t.status !== 'done').length;
  document.getElementById('notifDot').classList.toggle('visible', pending + rems > 0);
}

/* ════════════════════════════════════
   7. DASHBOARD
   ════════════════════════════════════ */
function renderDashboard() {
  updateStats();

  // Today's tasks
  const todayTasks = Store.tasks().filter(t => t.date === today());
  const tList = document.getElementById('dashTasks');
  if (todayTasks.length === 0) {
    tList.innerHTML = '<li class="empty">No tasks for today. <button class="btn-link" onclick="openModal(\'m-task\')">Add one</button></li>';
  } else {
    tList.innerHTML = todayTasks.map(t => `
      <li>
        <span class="it-name">${esc(t.title)}${t.time ? ` <span class="it-meta">@ ${t.time}</span>` : ''}</span>
        <span>${priorityBadge(t.priority)} ${statusBadge(t.status)}</span>
      </li>`).join('');
  }

  // Reminders (first 4)
  const rems = Store.reminders().slice(0, 4);
  const rList = document.getElementById('dashReminders');
  if (rems.length === 0) {
    rList.innerHTML = '<li class="empty">No reminders set. <button class="btn-link" onclick="openModal(\'m-reminder\')">Add one</button></li>';
  } else {
    rList.innerHTML = rems.map(r => `
      <li>
        <span class="it-name">${esc(r.title)}</span>
        <span class="it-meta">${fmtDate(r.date)}${r.time ? ' ' + r.time : ''}</span>
      </li>`).join('');
  }

  lucide.createIcons();
}

/* ════════════════════════════════════
   8. TASKS
   ════════════════════════════════════ */
function getFilteredTasks() {
  const sf = document.getElementById('filterStatus')?.value || '';
  const pf = document.getElementById('filterPriority')?.value || '';
  const qf = (document.getElementById('taskSearch')?.value || '').toLowerCase();
  return Store.tasks().filter(t => {
    if (sf && t.status !== sf) return false;
    if (pf && t.priority !== pf) return false;
    if (qf && !t.title.toLowerCase().includes(qf) && !(t.desc||'').toLowerCase().includes(qf)) return false;
    return true;
  });
}

function renderTaskTable() {
  const tasks = getFilteredTasks();
  const tbody = document.getElementById('taskTBody');
  if (tasks.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);font-size:.82rem">No tasks found.</td></tr>`;
    lucide.createIcons();
    return;
  }
  tbody.innerHTML = tasks.map(t => `
    <tr data-id="${t.id}">
      <td><input type="checkbox" class="row-check" data-id="${t.id}" /></td>
      <td>
        <div class="td-name">${esc(t.title)}</div>
        ${t.desc ? `<div class="td-desc">${esc(t.desc)}</div>` : ''}
      </td>
      <td>
        <div class="td-meta">${fmtDate(t.date)}</div>
        ${t.time ? `<div class="td-time">${t.time}</div>` : ''}
      </td>
      <td>${priorityBadge(t.priority)}</td>
      <td>
        <select class="status-sel" data-id="${t.id}">
          <option value="pending"     ${t.status==='pending'?'selected':''}>Pending</option>
          <option value="in-progress" ${t.status==='in-progress'?'selected':''}>In Progress</option>
          <option value="done"        ${t.status==='done'?'selected':''}>Done</option>
        </select>
      </td>
      <td>
        <div class="tbl-actions">
          <button class="tbl-btn edit" data-edit="${t.id}" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
          <button class="tbl-btn del" data-del="${t.id}" data-type="task" title="Delete">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </td>
    </tr>`).join('');

  lucide.createIcons();

  // Status change
  tbody.querySelectorAll('.status-sel').forEach(sel => {
    sel.addEventListener('change', () => {
      Store.updateTaskStatus(sel.dataset.id, sel.value);
      toast('Status updated', 'success');
      updateStats();
      if (window._activePage === 'dashboard') renderDashboard();
    });
  });

  // Edit
  tbody.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = Store.tasks().find(x => x.id === btn.dataset.edit);
      if (!t) return;
      document.getElementById('editTaskId').value       = t.id;
      document.getElementById('fTaskTitle').value       = t.title;
      document.getElementById('fTaskDesc').value        = t.desc || '';
      document.getElementById('fTaskDate').value        = t.date;
      document.getElementById('fTaskTime').value        = t.time || '';
      document.getElementById('fTaskPriority').value    = t.priority;
      document.getElementById('fTaskStatus').value      = t.status;
      document.getElementById('taskModalTitle').textContent = 'Edit Task';
      openModal('m-task');
    });
  });

  // Delete
  tbody.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete(btn.dataset.del, btn.dataset.type));
  });

  // Select all
  document.getElementById('selectAll').addEventListener('change', function() {
    tbody.querySelectorAll('.row-check').forEach(cb => cb.checked = this.checked);
  });
}

['filterStatus','filterPriority','taskSearch'].forEach(id => {
  document.getElementById(id)?.addEventListener('input', renderTaskTable);
  document.getElementById(id)?.addEventListener('change', renderTaskTable);
});

// Add / Edit task modal
document.getElementById('addTaskBtn').addEventListener('click', () => {
  document.getElementById('editTaskId').value       = '';
  document.getElementById('fTaskTitle').value       = '';
  document.getElementById('fTaskDesc').value        = '';
  document.getElementById('fTaskDate').value        = today();
  document.getElementById('fTaskTime').value        = '';
  document.getElementById('fTaskPriority').value    = 'medium';
  document.getElementById('fTaskStatus').value      = 'pending';
  document.getElementById('taskModalTitle').textContent = 'New Task';
  openModal('m-task');
});

document.getElementById('saveTaskBtn').addEventListener('click', () => {
  const title = document.getElementById('fTaskTitle').value.trim();
  const date  = document.getElementById('fTaskDate').value;
  if (!title) { toast('Title is required', 'error'); return; }
  if (!date)  { toast('Date is required', 'error'); return; }
  const editId = document.getElementById('editTaskId').value;
  Store.saveTask({
    id:       editId || uid(),
    title,
    desc:     document.getElementById('fTaskDesc').value.trim(),
    date,
    time:     document.getElementById('fTaskTime').value,
    priority: document.getElementById('fTaskPriority').value,
    status:   document.getElementById('fTaskStatus').value,
    created:  editId ? undefined : new Date().toISOString(),
  });
  closeModal('m-task');
  renderTaskTable();
  renderDashboard();
  toast(editId ? 'Task updated ✓' : 'Task added ✓', 'success');
});

/* ════════════════════════════════════
   9. REMINDERS
   ════════════════════════════════════ */
function renderReminders() {
  const rems  = Store.reminders();
  const grid  = document.getElementById('reminderCards');
  updateStats();
  if (rems.length === 0) {
    grid.innerHTML = `<div class="rem-empty">No reminders yet. Click <strong>+ New Reminder</strong> to add one.</div>`;
    return;
  }
  grid.innerHTML = rems.map(r => `
    <div class="rem-card" data-id="${r.id}">
      <div class="rem-top">
        <div class="rem-title">${esc(r.title)}</div>
        ${priorityBadge(r.priority)}
      </div>
      <div class="rem-note">${esc(r.note || '')}</div>
      <div class="rem-bottom">
        <span class="rem-date">
          <i data-lucide="calendar"></i>
          ${fmtDate(r.date)}${r.time ? ' · ' + r.time : ''}
        </span>
        <div class="rem-actions">
          <button class="tbl-btn edit rem-edit" data-id="${r.id}" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
          <button class="tbl-btn del rem-del" data-id="${r.id}" title="Delete">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    </div>`).join('');

  lucide.createIcons();

  grid.querySelectorAll('.rem-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = Store.reminders().find(x => x.id === btn.dataset.id);
      if (!r) return;
      document.getElementById('editRemId').value       = r.id;
      document.getElementById('fRemTitle').value       = r.title;
      document.getElementById('fRemNote').value        = r.note || '';
      document.getElementById('fRemDate').value        = r.date;
      document.getElementById('fRemTime').value        = r.time || '';
      document.getElementById('fRemPriority').value    = r.priority;
      document.getElementById('remModalTitle').textContent = 'Edit Reminder';
      openModal('m-reminder');
    });
  });
  grid.querySelectorAll('.rem-del').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete(btn.dataset.id, 'reminder'));
  });
}

document.getElementById('addReminderBtn').addEventListener('click', () => {
  document.getElementById('editRemId').value    = '';
  document.getElementById('fRemTitle').value    = '';
  document.getElementById('fRemNote').value     = '';
  document.getElementById('fRemDate').value     = today();
  document.getElementById('fRemTime').value     = '';
  document.getElementById('fRemPriority').value = 'medium';
  document.getElementById('remModalTitle').textContent = 'New Reminder';
  openModal('m-reminder');
});

document.getElementById('saveReminderBtn').addEventListener('click', () => {
  const title = document.getElementById('fRemTitle').value.trim();
  const date  = document.getElementById('fRemDate').value;
  if (!title) { toast('Title is required', 'error'); return; }
  if (!date)  { toast('Date is required', 'error'); return; }
  const editId = document.getElementById('editRemId').value;
  Store.saveRem({
    id:       editId || uid(),
    title,
    note:     document.getElementById('fRemNote').value.trim(),
    date,
    time:     document.getElementById('fRemTime').value,
    priority: document.getElementById('fRemPriority').value,
    created:  editId ? undefined : new Date().toISOString(),
  });
  closeModal('m-reminder');
  renderReminders();
  toast(editId ? 'Reminder updated ✓' : 'Reminder set ✓', 'success');
});

/* ════════════════════════════════════
   10. DOCUMENTS
   ════════════════════════════════════ */
function renderDocTable() {
  const docs  = Store.docs();
  const tbody = document.getElementById('docTBody');
  updateStats();
  if (docs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text3);font-size:.82rem">No documents logged.</td></tr>`;
    lucide.createIcons();
    return;
  }
  tbody.innerHTML = docs.map(d => `
    <tr data-id="${d.id}">
      <td><div class="td-name">${esc(d.title)}</div>${d.notes ? `<div class="td-desc">${esc(d.notes)}</div>` : ''}</td>
      <td><span class="badge badge-${d.category.toLowerCase()}">${esc(d.category)}</span></td>
      <td>${docStatusBadge(d.status)}</td>
      <td class="td-meta">${fmtDate(d.created)}</td>
      <td>
        <div class="tbl-actions">
          <button class="tbl-btn edit doc-edit" data-id="${d.id}" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
          <button class="tbl-btn del doc-del" data-id="${d.id}" title="Delete">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </td>
    </tr>`).join('');

  lucide.createIcons();

  tbody.querySelectorAll('.doc-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = Store.docs().find(x => x.id === btn.dataset.id);
      if (!d) return;
      document.getElementById('editDocId').value      = d.id;
      document.getElementById('fDocTitle').value      = d.title;
      document.getElementById('fDocCategory').value   = d.category;
      document.getElementById('fDocStatus').value     = d.status;
      document.getElementById('fDocNotes').value      = d.notes || '';
      document.getElementById('docModalTitle').textContent = 'Edit Document';
      openModal('m-doc');
    });
  });
  tbody.querySelectorAll('.doc-del').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete(btn.dataset.id, 'doc'));
  });
}

document.getElementById('addDocBtn').addEventListener('click', () => {
  document.getElementById('editDocId').value    = '';
  document.getElementById('fDocTitle').value    = '';
  document.getElementById('fDocCategory').value = 'Report';
  document.getElementById('fDocStatus').value   = 'Draft';
  document.getElementById('fDocNotes').value    = '';
  document.getElementById('docModalTitle').textContent = 'New Document';
  openModal('m-doc');
});

document.getElementById('saveDocBtn').addEventListener('click', () => {
  const title = document.getElementById('fDocTitle').value.trim();
  if (!title) { toast('Title is required', 'error'); return; }
  const editId = document.getElementById('editDocId').value;
  Store.saveDoc({
    id:       editId || uid(),
    title,
    category: document.getElementById('fDocCategory').value,
    status:   document.getElementById('fDocStatus').value,
    notes:    document.getElementById('fDocNotes').value.trim(),
    created:  editId ? Store.docs().find(x=>x.id===editId)?.created : new Date().toISOString(),
  });
  closeModal('m-doc');
  renderDocTable();
  toast(editId ? 'Document updated ✓' : 'Document added ✓', 'success');
});

/* ════════════════════════════════════
   11. CONFIRM DELETE
   ════════════════════════════════════ */
let _pendingDelete = null;
function confirmDelete(id, type) {
  _pendingDelete = { id, type };
  const labels = { task: 'task', reminder: 'reminder', doc: 'document' };
  document.getElementById('confirmMsg').textContent =
    `Are you sure you want to permanently delete this ${labels[type] || 'item'}? This cannot be undone.`;
  openModal('m-confirm');
}

document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
  if (!_pendingDelete) return;
  const { id, type } = _pendingDelete;
  if (type === 'task')     { Store.delTask(id); renderTaskTable(); }
  if (type === 'reminder') { Store.delRem(id); renderReminders(); }
  if (type === 'doc')      { Store.delDoc(id); renderDocTable(); }
  updateStats();
  closeModal('m-confirm');
  toast('Deleted successfully', 'info');
  _pendingDelete = null;
  if (window._activePage === 'dashboard') renderDashboard();
});

/* ════════════════════════════════════
   12. QUICK ACTION
   ════════════════════════════════════ */
function processQuick(text) {
  text = text.trim();
  if (!text) return;
  const lower = text.toLowerCase();
  let reply;
  let type = 'info';

  if (/add task|schedule|meeting|call|standup/i.test(lower)) {
    const title = text.replace(/add task[:\s]?|schedule[:\s]?/i, '').trim() || text;
    Store.saveTask({ id: uid(), title, desc: '', date: today(), time: '', priority: 'medium', status: 'pending', created: new Date().toISOString() });
    renderDashboard();
    reply = `✓ Task added: <strong>${esc(title)}</strong>`;
    type = 'success';
  } else if (/remind|reminder/i.test(lower)) {
    const title = text.replace(/remind me (to)?|reminder[:\s]?/i, '').trim() || text;
    Store.saveRem({ id: uid(), title, note: '', date: today(), time: '', priority: 'medium', created: new Date().toISOString() });
    updateStats();
    reply = `✓ Reminder: <strong>${esc(title)}</strong>`;
    type = 'success';
  } else if (/document|doc|report|invoice|proposal/i.test(lower)) {
    const title = text.replace(/add (document|doc)[:\s]?/i, '').trim() || text;
    Store.saveDoc({ id: uid(), title, category: 'Other', status: 'Draft', notes: '', created: new Date().toISOString() });
    updateStats();
    reply = `✓ Document: <strong>${esc(title)}</strong>`;
    type = 'success';
  } else if (/how many|count|status|summary/i.test(lower)) {
    const t = Store.tasks(), d = t.filter(x=>x.status==='done').length;
    reply = `Tasks: ${t.length} (${d} done) · Reminders: ${Store.reminders().length} · Docs: ${Store.docs().length}`;
  } else {
    reply = `⚠ Try: "Add task: Meeting" · "Remind me to send invoice" · "Add document: Q1 Report"`;
  }

  const feed = document.getElementById('quickFeed');
  const el = document.createElement('div');
  el.className = 'feed-item';
  el.innerHTML = `<strong>You:</strong> ${esc(text)} <br/>${reply}`;
  feed.prepend(el);
  if (feed.children.length > 5) feed.lastChild?.remove();
  toast(type === 'success' ? 'Done!' : 'Got it', type);
}

document.getElementById('quickSend').addEventListener('click', () => {
  const inp = document.getElementById('quickInput');
  processQuick(inp.value);
  inp.value = '';
});
document.getElementById('quickInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('quickSend').click();
});

// Quick Add button (dashboard header)
document.getElementById('quickAddBtn').addEventListener('click', () => openModal('m-quick'));

/* ════════════════════════════════════
   13. ASSISTANT (AI Chat) — Enhanced
   ════════════════════════════════════ */

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function extractTime(text) {
  // Match "at 3pm", "at 3:30 PM", "at 15:00" etc.
  const m = text.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return '';
  let h = parseInt(m[1]);
  const min = m[2] || '00';
  const ampm = m[3]?.toLowerCase();
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}

function extractPriority(text) {
  const t = text.toLowerCase();
  if (/\b(urgent|critical|important|high priority|high)\b/.test(t)) return 'high';
  if (/\b(low priority|low|minor|not urgent)\b/.test(t)) return 'low';
  return 'medium';
}

function cleanTitle(text, ...patterns) {
  let cleaned = text;
  for (const p of patterns) {
    cleaned = cleaned.replace(p, '');
  }
  // Remove trailing time references like "at 3pm", priority words
  cleaned = cleaned.replace(/\s*(at\s+\d{1,2}(:\d{2})?\s*(am|pm)?)/gi, '');
  cleaned = cleaned.replace(/\s*(high priority|low priority|urgent|important|critical|not urgent|minor)\s*/gi, '');
  return cleaned.trim();
}

function botReply(msg) {
  const raw = msg.trim();
  const m   = raw.toLowerCase();

  // ── Step 1: Gather all data ──
  const tasks = Store.tasks();
  const rems  = Store.reminders();
  const docs  = Store.docs();
  const done  = tasks.filter(x => x.status === 'done').length;
  const ip    = tasks.filter(x => x.status === 'in-progress').length;
  const pend  = tasks.filter(x => x.status === 'pending').length;
  const pct   = calculateCompletion(tasks);
  const todayTasks = tasks.filter(t => t.date === today());
  const todayRems  = rems.filter(r => r.date === today());

  // ── Step 2: INTENT CLASSIFICATION ──
  // Classify what the user actually wants before doing ANYTHING.
  const intent = classifyIntent(m);

  // ── Step 3: Route by intent ──
  switch (intent) {

    case 'GREETING':
      return `${timeGreeting()}! 👋 I'm your OfficeAI assistant.<br/><br/>
I can answer questions about your work, manage tasks, set reminders, and log documents. Just ask me anything naturally!<br/><br/>
Try: <em>"What's on my schedule today?"</em> or <em>"How many tasks do I have?"</em>`;

    case 'CREATE_TASK': {
      const title = cleanTitle(raw, /^(add task|create task|new task)[:\s]*/i);
      if (title.length < 2) return `What task would you like to create?<br/>Just say: <strong>"Add task: [your task title]"</strong>`;
      const time = extractTime(raw);
      const priority = extractPriority(raw);
      Store.saveTask({ id: uid(), title, desc: '', date: today(), time, priority, status: 'pending', created: new Date().toISOString() });
      updateStats(); if (window._activePage === 'dashboard') renderDashboard();
      return `✅ <strong>Task created successfully</strong><br/><br/>
<strong>${esc(title)}</strong><br/>
${time ? `⏰ Time: ${time}<br/>` : ''}📌 Priority: <span style="text-transform:capitalize">${priority}</span><br/>
📅 Date: ${fmtDate(today())}<br/><br/>
You can view and edit it in the <strong>Tasks</strong> tab.`;
    }

    case 'CREATE_REMINDER': {
      const title = cleanTitle(raw, /^(remind me (to)?|set (a )?reminder (for|to)?|new reminder[:\s]*|reminder:[:\s]*)/i);
      if (title.length < 2) return `What should I remind you about?<br/>Say: <strong>"Remind me to [action]"</strong>`;
      const time = extractTime(raw);
      const priority = extractPriority(raw);
      Store.saveRem({ id: uid(), title, note: '', date: today(), time, priority, created: new Date().toISOString() });
      updateStats();
      return `🔔 <strong>Reminder set</strong><br/><br/>
"${esc(title)}"${time ? ` at <strong>${time}</strong>` : ''}<br/>
You can manage it in the <strong>Reminders</strong> tab.`;
    }

    case 'CREATE_DOC': {
      const title = cleanTitle(raw, /^(add doc(ument)?|log doc(ument)?|new doc(ument)?|create doc(ument)?|document:)[:\s]*/i);
      if (title.length < 2) return `What document would you like to log?<br/>Say: <strong>"Add document: [title]"</strong>`;
      Store.saveDoc({ id: uid(), title, category: 'Other', status: 'Draft', notes: '', created: new Date().toISOString() });
      updateStats();
      return `📄 <strong>Document logged</strong><br/><br/>
"${esc(title)}"<br/>Category: Other · Status: Draft<br/>
Edit details in the <strong>Documents</strong> tab.`;
    }

    case 'QUERY_SCHEDULE': {
      if (todayTasks.length === 0 && todayRems.length === 0) {
        return `📅 <strong>Today's Schedule</strong><br/><br/>
Your schedule is clear today — no tasks or reminders.<br/>
Want me to add something? Say <strong>"Add task: [title]"</strong>`;
      }
      let html = `📅 <strong>Today's Schedule — ${fmtDate(today())}</strong><br/><br/>`;
      if (todayTasks.length > 0) {
        html += `<strong>Tasks (${todayTasks.length}):</strong><br/>`;
        todayTasks.forEach(t => {
          const st = t.status === 'done' ? '✅' : t.status === 'in-progress' ? '🔄' : '⬜';
          html += `${st} ${esc(t.title)}${t.time ? ` <em style="color:var(--text3)">@ ${t.time}</em>` : ''}<br/>`;
        });
      }
      if (todayRems.length > 0) {
        html += `${todayTasks.length > 0 ? '<br/>' : ''}<strong>Reminders (${todayRems.length}):</strong><br/>`;
        todayRems.forEach(r => {
          html += `🔔 ${esc(r.title)}${r.time ? ` <em style="color:var(--text3)">@ ${r.time}</em>` : ''}<br/>`;
        });
      }
      return html;
    }

    case 'QUERY_TASKS': {
      if (tasks.length === 0) return `📋 You don't have any tasks yet.<br/>Want to create one? Say <strong>"Add task: [title]"</strong>`;
      let html = `📋 <strong>Task Overview</strong><br/><br/>`;
      html += `Total: <strong>${tasks.length}</strong> · Done: <strong>${done}</strong> · In Progress: <strong>${ip}</strong> · Pending: <strong>${pend}</strong><br/><br/>`;
      tasks.slice(0, 6).forEach(t => {
        const st = t.status === 'done' ? '✅' : t.status === 'in-progress' ? '🔄' : '⬜';
        html += `${st} ${esc(t.title)}<br/>`;
      });
      if (tasks.length > 6) html += `<em style="color:var(--text3)">…and ${tasks.length - 6} more</em>`;
      return html;
    }

    case 'QUERY_REMINDERS': {
      if (rems.length === 0) return `🔔 No reminders set right now.<br/>Say <strong>"Remind me to [action]"</strong> to create one.`;
      let html = `🔔 <strong>Active Reminders (${rems.length})</strong><br/><br/>`;
      rems.forEach(r => {
        html += `• ${esc(r.title)} — <em style="color:var(--text3)">${fmtDate(r.date)}${r.time ? ' @ ' + r.time : ''}</em><br/>`;
      });
      return html;
    }

    case 'QUERY_DOCS': {
      if (docs.length === 0) return `📄 No documents logged yet.<br/>Say <strong>"Add document: [title]"</strong> to log one.`;
      let html = `📄 <strong>Documents (${docs.length})</strong><br/><br/>`;
      docs.forEach(d => {
        html += `• ${esc(d.title)} — <em style="color:var(--text3)">${d.category} · ${d.status}</em><br/>`;
      });
      return html;
    }

    case 'SUMMARY': {
      return `📊 <strong>Office Summary</strong><br/><br/>
<table style="font-size:0.82rem;width:100%">
<tr><td style="padding:3px 10px 3px 0">📋 Tasks</td><td><strong>${tasks.length}</strong> total (${pct}% done)</td></tr>
<tr><td style="padding:3px 10px 3px 0">✅ Completed</td><td><strong>${done}</strong></td></tr>
<tr><td style="padding:3px 10px 3px 0">🔄 In Progress</td><td><strong>${ip}</strong></td></tr>
<tr><td style="padding:3px 10px 3px 0">⬜ Pending</td><td><strong>${pend}</strong></td></tr>
<tr><td style="padding:3px 10px 3px 0">🔔 Reminders</td><td><strong>${rems.length}</strong> active</td></tr>
<tr><td style="padding:3px 10px 3px 0">📄 Documents</td><td><strong>${docs.length}</strong> logged</td></tr>
</table>
<br/>Completion: <strong>${pct}%</strong> ${pct === 100 ? '🎉' : pct >= 75 ? '👍' : pct >= 50 ? '💪' : '📈'}`;
    }

    case 'MARK_DONE': {
      const pendingList = tasks.filter(t => t.status !== 'done');
      if (pendingList.length === 0) return `✅ All tasks are already completed! 🎉`;
      const target = pendingList[0];
      Store.updateTaskStatus(target.id, 'done');
      updateStats(); if (window._activePage === 'dashboard') renderDashboard();
      return `✅ Marked as done: <strong>"${esc(target.title)}"</strong><br/>
${pendingList.length - 1 > 0 ? `${pendingList.length - 1} pending task${pendingList.length - 1 !== 1 ? 's' : ''} remaining.` : 'All tasks are now complete! 🎉'}`;
    }

    case 'HELP':
      return `🤖 <strong>What I Can Do</strong><br/><br/>
<strong>📝 Create Items</strong><br/>
• "Add task: [title]" — Create a task<br/>
• "Remind me to [action]" — Set a reminder<br/>
• "Add document: [title]" — Log a document<br/><br/>
<strong>🔍 Ask Questions</strong><br/>
• "What's my schedule today?"<br/>
• "How many tasks do I have?"<br/>
• "Show my reminders"<br/>
• "Give me a summary"<br/><br/>
<strong>⚡ Actions</strong><br/>
• "Mark task done" — Complete latest task<br/>
• "What time is it?"<br/>
• "How productive am I?"<br/><br/>
<em style="color:var(--text3)">💡 Tip: I only create items when you explicitly say "Add task:", "Remind me to", etc. Everything else is treated as a question.</em>`;

    case 'QUERY_TIME': {
      const now = new Date();
      return `🕐 It's <strong>${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong> on <strong>${fmtDate(today())}</strong>`;
    }

    case 'QUERY_DATE':
      return `📅 Today is <strong>${new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</strong>`;

    case 'PRODUCTIVITY': {
      let emoji = '📈', advice = 'Start completing tasks to build momentum!';
      if (pct >= 80) { emoji = '🚀'; advice = "Outstanding! You're almost done."; }
      else if (pct >= 60) { emoji = '💪'; advice = "Great progress. Keep pushing!"; }
      else if (pct >= 40) { emoji = '📊'; advice = "Halfway there. Stay focused!"; }
      return `${emoji} <strong>Productivity Report</strong><br/><br/>
Completion: <strong>${pct}%</strong><br/>
Done: <strong>${done}/${tasks.length}</strong> tasks<br/><br/>${advice}`;
    }

    case 'THANKS':
      return `You're welcome! 😊 Let me know if you need anything else.`;

    case 'GOODBYE':
      return `Goodbye! 👋 Have a productive day.`;

    case 'ABOUT':
      return `I'm <strong>OfficeAI</strong> 🤖 — your virtual office assistant.<br/><br/>
I help manage tasks, reminders, and documents. All data stays in your browser (localStorage). No servers, no accounts, fully private.`;

    case 'SMART_QUESTION':
      return handleSmartQuestion(m, tasks, rems, docs, pct, done, pend, ip);

    default:
      return `🤔 I'm not sure what you mean. I analyzed your message but couldn't determine the intent.<br/><br/>
<strong>Try asking a question:</strong><br/>
• "What's on my schedule?"<br/>
• "How many tasks are pending?"<br/><br/>
<strong>Or give a command:</strong><br/>
• "Add task: [title]"<br/>
• "Remind me to [action]"<br/><br/>
Type <strong>"help"</strong> for all options.`;
  }
}

/* ── Intent Classifier ── */
function classifyIntent(m) {
  // Greetings
  if (/^(hi|hello|hey|good\s?(morning|afternoon|evening)|yo|sup|howdy)\b/i.test(m)) return 'GREETING';
  
  // Explicit CREATE commands — ONLY these trigger item creation
  if (/^(add task|create task|new task)[:\s]/i.test(m)) return 'CREATE_TASK';
  if (/^(remind me|set\s+(a\s+)?reminder|new reminder)[:\s]/i.test(m)) return 'CREATE_REMINDER';
  if (/^(add doc|log doc|new doc|create doc|add document|document:)[:\s]/i.test(m)) return 'CREATE_DOC';
  
  // Mark done
  if (/mark.*done|complete.*task|finish.*task/i.test(m)) return 'MARK_DONE';

  // Questions about schedule
  if (/today('s)?\s*(schedule|tasks|plan|agenda)|what('s| is).*today|my.*schedule|is there.*(schedule|any.*today|anything.*today)/i.test(m)) return 'QUERY_SCHEDULE';
  if (/tell.*today|today.*tell|what.*do.*today|do i have.*(task|meeting|work)/i.test(m)) return 'QUERY_SCHEDULE';

  // Questions about tasks
  if (/how many task|task count|my tasks|list.*tasks|show.*tasks|pending task|any.*task|tell.*task/i.test(m)) return 'QUERY_TASKS';
  if (/what.*task|are there.*task|do i have.*task|task status/i.test(m)) return 'QUERY_TASKS';

  // Questions about reminders
  if (/how many reminder|my reminder|list.*reminder|show.*reminder|any.*reminder|tell.*reminder/i.test(m)) return 'QUERY_REMINDERS';
  if (/what.*reminder|are there.*reminder|do i have.*reminder/i.test(m)) return 'QUERY_REMINDERS';

  // Questions about documents
  if (/how many doc|my doc|list.*doc|show.*doc|any.*doc|tell.*doc/i.test(m)) return 'QUERY_DOCS';
  if (/what.*document|are there.*document|do i have.*document/i.test(m)) return 'QUERY_DOCS';

  // Summary
  if (/summary|overview|status report|give me a report|how am i doing|overall|stats/i.test(m)) return 'SUMMARY';

  // Help
  if (/^help$|what can you do|your commands|how.*use|your features|capabilities/i.test(m)) return 'HELP';

  // Time / Date
  if (/what time|current time|what's the time|tell.*time/i.test(m)) return 'QUERY_TIME';
  if (/what.*date|today.*date|what day|which day/i.test(m)) return 'QUERY_DATE';

  // Productivity
  if (/productivity|efficient|how productive|progress|performance|how.*doing/i.test(m)) return 'PRODUCTIVITY';

  // Social
  if (/thank|thanks|thx|appreciate/i.test(m)) return 'THANKS';
  if (/^(bye|goodbye|see you|gtg|gotta go|good night)/i.test(m)) return 'GOODBYE';
  if (/who.*you|what.*your name|about yourself|introduce/i.test(m)) return 'ABOUT';

  // Smart question fallback — try to understand general questions
  if (/\?$|^(what|how|when|where|which|is|are|do|does|can|tell|show|give|any|check)/i.test(m)) return 'SMART_QUESTION';

  return 'UNKNOWN';
}

/* ── Smart Question Handler ── 
   Handles general/ambiguous questions by analyzing keywords */
function handleSmartQuestion(m, tasks, rems, docs, pct, done, pend, ip) {
  // Questions about meetings/calls/events
  if (/meeting|call|conference|standup|session/i.test(m)) {
    const found = tasks.filter(t => /meeting|call|conference|standup|session/i.test(t.title));
    if (found.length === 0) return `📋 I don't see any meetings or calls in your tasks.<br/>Want to add one? Say <strong>"Add task: [meeting title]"</strong>`;
    let html = `📋 <strong>Found ${found.length} meeting${found.length > 1 ? 's' : ''}/call${found.length > 1 ? 's' : ''}:</strong><br/><br/>`;
    found.forEach(t => {
      const st = t.status === 'done' ? '✅' : t.status === 'in-progress' ? '🔄' : '⬜';
      html += `${st} ${esc(t.title)}${t.time ? ` @ ${t.time}` : ''} — <em style="color:var(--text3)">${fmtDate(t.date)}</em><br/>`;
    });
    return html;
  }

  // Questions about reports/invoices
  if (/report|invoice|proposal|contract/i.test(m)) {
    const found = docs.filter(d => new RegExp(m.match(/(report|invoice|proposal|contract)/i)?.[0] || '', 'i').test(d.title + ' ' + d.category));
    if (found.length === 0) return `📄 I don't see any matching documents.<br/>You can log one with <strong>"Add document: [title]"</strong>`;
    let html = `📄 <strong>Found ${found.length} document${found.length > 1 ? 's' : ''}:</strong><br/><br/>`;
    found.forEach(d => html += `• ${esc(d.title)} — <em style="color:var(--text3)">${d.category} · ${d.status}</em><br/>`);
    return html;
  }

  // Questions about what's pending / what to do
  if (/pending|remaining|left|to do|todo|what.*do|what.*next|unfinished|incomplete/i.test(m)) {
    const pendTasks = tasks.filter(t => t.status !== 'done');
    if (pendTasks.length === 0) return `✅ Nothing pending! All ${tasks.length} tasks are done. 🎉`;
    let html = `📋 <strong>${pendTasks.length} pending item${pendTasks.length > 1 ? 's' : ''}:</strong><br/><br/>`;
    pendTasks.slice(0, 6).forEach(t => {
      html += `⬜ ${esc(t.title)}${t.time ? ` @ ${t.time}` : ''}<br/>`;
    });
    if (pendTasks.length > 6) html += `<em style="color:var(--text3)">…and ${pendTasks.length - 6} more</em>`;
    return html;
  }

  // Questions about completed work
  if (/completed|done|finished|accomplished/i.test(m)) {
    const doneTasks = tasks.filter(t => t.status === 'done');
    if (doneTasks.length === 0) return `No tasks have been completed yet. You have ${tasks.length} task${tasks.length !== 1 ? 's' : ''} in total.`;
    let html = `✅ <strong>${doneTasks.length} completed task${doneTasks.length > 1 ? 's' : ''}:</strong><br/><br/>`;
    doneTasks.forEach(t => html += `✅ ${esc(t.title)}<br/>`);
    return html;
  }

  // Questions with "how" about work
  if (/how.*(work|office|things|going|everything)/i.test(m)) {
    return `📊 <strong>Quick Status:</strong><br/><br/>
You have <strong>${tasks.length}</strong> tasks (${pct}% done), <strong>${rems.length}</strong> reminders, and <strong>${docs.length}</strong> documents.<br/><br/>
${pct >= 75 ? "Things are going great! 🚀" : pct >= 50 ? "Making good progress! 💪" : "There's work to be done. Let me know how I can help!"}`;
  }

  // General fallback for questions
  return `🤔 Let me think about that…<br/><br/>
I analyzed your question but I'm not sure what you're looking for. Here's what I can tell you about:<br/><br/>
• Your <strong>tasks</strong> (${tasks.length} total, ${pend} pending)<br/>
• Your <strong>reminders</strong> (${rems.length} active)<br/>
• Your <strong>documents</strong> (${docs.length} logged)<br/><br/>
Try being more specific, like: <em>"What tasks are pending?"</em> or <em>"Do I have any meetings?"</em>`;
}

function nowTime() {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function addMsg(text, role) {
  const box = document.getElementById('chatMsgs');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  const initials = currentUser ? currentUser.name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase() : 'U';
  const avatarHtml = role === 'bot'
    ? `<div class="msg-avatar"><i data-lucide="bot"></i></div>`
    : `<div class="msg-avatar">${initials}</div>`;
  div.innerHTML = `${avatarHtml}<div class="msg-content"><div class="msg-bubble">${text}</div><div class="msg-time">${nowTime()}</div></div>`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  lucide.createIcons();
}

function showTyping() {
  const box = document.getElementById('chatMsgs');
  const typing = document.createElement('div');
  typing.id = 'typing';
  typing.className = 'msg bot msg-typing';
  typing.innerHTML = `<div class="msg-avatar"><i data-lucide="bot"></i></div><div class="msg-content"><div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div></div>`;
  box.appendChild(typing);
  box.scrollTop = box.scrollHeight;
  lucide.createIcons();
}

function sendChat() {
  const inp = document.getElementById('chatInput');
  const msg = inp.value.trim();
  if (!msg) return;
  inp.value = '';
  addMsg(esc(msg), 'user');
  showTyping();

  const delay = 400 + Math.random() * 500;
  setTimeout(() => {
    document.getElementById('typing')?.remove();
    addMsg(botReply(msg), 'bot');
  }, delay);
}

document.getElementById('chatSend').addEventListener('click', sendChat);
document.getElementById('chatInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') sendChat();
});

// Suggestion chips
document.querySelectorAll('.sug-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const cmd = chip.dataset.cmd;
    const inp = document.getElementById('chatInput');
    if (cmd.endsWith(' ')) {
      // Partial command — place in input and focus
      inp.value = cmd;
      inp.focus();
    } else {
      // Full command — send directly
      inp.value = cmd;
      sendChat();
    }
  });
});

document.getElementById('clearChatBtn').addEventListener('click', () => {
  const box = document.getElementById('chatMsgs');
  box.innerHTML = '';
  addBotWelcome();
  toast('Chat cleared', 'info');
});

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h === 12) return 'Good noon';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

function addBotWelcome() {
  const fn = currentUser ? currentUser.name.split(' ')[0] : 'there';
  addMsg(`${timeGreeting()}, <strong>${fn}!</strong> 👋<br/><br/>
I'm your OfficeAI assistant. I can help you manage your tasks, set reminders, log documents, and give you productivity insights.<br/><br/>
Try typing a command or use the suggestion buttons below. Type <strong>"help"</strong> for a full list of commands.`, 'bot');
}

/* ════════════════════════════════════
   14. ANALYTICS
   ════════════════════════════════════ */
let _donutChart = null;
let _barChart   = null;

function renderAnalytics() {
  updateStats();
  const tasks = Store.tasks();
  const done  = tasks.filter(t => t.status === 'done').length;
  const ip    = tasks.filter(t => t.status === 'in-progress').length;
  const pend  = tasks.filter(t => t.status === 'pending').length;
  const high  = tasks.filter(t => t.priority === 'high').length;
  const med   = tasks.filter(t => t.priority === 'medium').length;
  const low   = tasks.filter(t => t.priority === 'low').length;
  const pct   = calculateCompletion(tasks);

  // Donut Chart Setup
  const dCtx = document.getElementById('donutChart').getContext('2d');
  if (_donutChart) _donutChart.destroy();
  
  const hasTasks = tasks.length > 0;
  
  _donutChart = new Chart(dCtx, {
    type: 'doughnut',
    data: {
      labels: hasTasks ? ['Done', 'In Progress', 'Pending'] : ['No tasks'],
      datasets: [{
        data: hasTasks ? [done, ip, pend] : [1],
        backgroundColor: hasTasks ? ['#16a34a', '#7c3aed', '#3b5bdb'] : ['#eef0f4'],
        borderColor: '#ffffff',
        borderWidth: 3,
        hoverOffset: hasTasks ? 6 : 0,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#5f6780', font: { family: 'Inter', size: 11 }, padding: 16 }
        },
        tooltip: {
          backgroundColor: '#1a1d26',
          titleColor: '#ffffff',
          bodyColor: '#d0d4dc',
          borderColor: '#e2e5eb',
          borderWidth: 1,
        },
      },
    },
    plugins: [{
      id: 'centerText',
      afterDraw(chart) {
        const { width, height, ctx } = chart;
        ctx.save();
        ctx.font = `700 1.6rem Inter, sans-serif`;
        ctx.fillStyle = '#1a1d26';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pct + '%', width / 2, height / 2 - 10);
        ctx.font = `400 0.7rem Inter, sans-serif`;
        ctx.fillStyle = '#9ca3b8';
        ctx.fillText('completed', width / 2, height / 2 + 14);
        ctx.restore();
      }
    }]
  });

  // Bar Chart
  const bCtx = document.getElementById('barChart').getContext('2d');
  if (_barChart) _barChart.destroy();
  _barChart = new Chart(bCtx, {
    type: 'bar',
    data: {
      labels: ['High', 'Medium', 'Low'],
      datasets: [{
        label: 'Tasks',
        data: [high, med, low],
        backgroundColor: ['rgba(220,38,38,0.15)', 'rgba(234,88,12,0.15)', 'rgba(22,163,74,0.15)'],
        borderColor:     ['#dc2626', '#ea580c', '#16a34a'],
        borderWidth: 2,
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1a1d26',
          titleColor: '#ffffff',
          bodyColor: '#d0d4dc',
          borderColor: '#e2e5eb',
          borderWidth: 1,
        },
      },
      scales: {
        x: { ticks: { color: '#5f6780', font: { family: 'Inter' } }, grid: { color: '#f0f1f4' } },
        y: { ticks: { color: '#5f6780', font: { family: 'Inter' }, stepSize: 1 }, grid: { color: '#f0f1f4' }, beginAtZero: true },
      }
    }
  });

  // Activity Log
  const logArr = Store.log();
  const ul = document.getElementById('activityList');
  if (logArr.length === 0) {
    ul.innerHTML = '<li class="a-empty">No activity recorded yet.</li>';
    return;
  }
  ul.innerHTML = logArr.map(e =>
    `<li><span class="a-text">${esc(e.msg)}</span><span class="a-time">${e.time}</span></li>`
  ).join('');
}

document.getElementById('clearLogBtn').addEventListener('click', () => {
  Store.clearLog();
  renderAnalytics();
  toast('Activity log cleared', 'info');
});

/* ════════════════════════════════════
   15. NOTIFICATION BUTTON
   ════════════════════════════════════ */
document.getElementById('notifBtn').addEventListener('click', () => {
  const tasks   = Store.tasks().filter(t => t.status !== 'done').length;
  const reminders = Store.reminders().length;
  if (tasks + reminders === 0) {
    toast('All caught up! No active items.', 'success');
  } else {
    toast(`${tasks} pending task${tasks!==1?'s':''} · ${reminders} reminder${reminders!==1?'s':''}`, 'info');
  }
});

/* ════════════════════════════════════
   16. GLOBAL SEARCH
   ════════════════════════════════════ */
document.getElementById('globalSearch').addEventListener('input', function() {
  const q = this.value.trim().toLowerCase();
  if (!q || q.length < 2) return;
  const inTasks = Store.tasks().some(t => t.title.toLowerCase().includes(q));
  const inDocs  = Store.docs().some(d => d.title.toLowerCase().includes(q));
  const inRems  = Store.reminders().some(r => r.title.toLowerCase().includes(q));
  if (inTasks)      navigate('tasks');
  else if (inDocs)  navigate('documents');
  else if (inRems)  navigate('reminders');
  else if (q.length > 3) toast(`No results for "${this.value}"`, 'info');
});

/* ════════════════════════════════════
   17. BADGE UTILITIES
   ════════════════════════════════════ */
function priorityBadge(p) {
  const labels = { high: 'High', medium: 'Medium', low: 'Low' };
  return `<span class="badge badge-${p}">${labels[p]||p}</span>`;
}
function statusBadge(s) {
  const labels = { pending: 'Pending', 'in-progress': 'In Progress', done: 'Done' };
  return `<span class="badge badge-${s}">${labels[s]||s}</span>`;
}
function docStatusBadge(s) {
  const map = { Draft:'badge-draft', Review:'badge-review', Final:'badge-final', Archived:'badge-archived' };
  const label = { Draft:'Draft', Review:'Under Review', Final:'Final', Archived:'Archived' };
  return `<span class="badge ${map[s]||''}">${label[s]||s}</span>`;
}
function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ════════════════════════════════════
   18. SEED DATA + INIT
   ════════════════════════════════════ */
function init() {
  window._activePage = 'dashboard';
  navigate('dashboard');
  addBotWelcome();
  lucide.createIcons();
}
