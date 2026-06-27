/* ==========================================
   THE ANUNAS PRESBYTERIAN CHURCH
   Attendance System — main.js
   ========================================== */

// ==========================================
// STATE
// ==========================================
let members    = JSON.parse(localStorage.getItem('churchMembers')    || '[]');
let attendance = JSON.parse(localStorage.getItem('churchAttendance') || '{}');
let log        = JSON.parse(localStorage.getItem('churchLog')        || '[]');

let currentService  = 'Sunday 8AM';
let filterText      = '';
let filterGroup     = '';
let currentPage     = 1;
let pendingDeleteId = null;        // holds the id of member awaiting deletion
const PER_PAGE      = 10;

// ==========================================
// NO DEFAULT SEED — members are added manually
// and saved automatically in localStorage.
// ==========================================

// ==========================================
// STORAGE HELPERS
// ==========================================
function saveMembers()    { localStorage.setItem('churchMembers',    JSON.stringify(members));    }
function saveAttendance() { localStorage.setItem('churchAttendance', JSON.stringify(attendance)); }
function saveLog()        { localStorage.setItem('churchLog',        JSON.stringify(log));        }

// ==========================================
// DATE BADGE
// ==========================================
document.getElementById('todayBadge').textContent =
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

// ==========================================
// ATTENDANCE KEY
// ==========================================
function attKey(memberId) {
  const today = new Date().toISOString().slice(0, 10);
  return `${today}_${currentService}_${memberId}`;
}

function getStatus(memberId) {
  return attendance[attKey(memberId)] || null;
}

function setStatus(memberId, status) {
  const key    = attKey(memberId);
  const member = members.find(m => m.id === memberId);
  const prev   = attendance[key];
  attendance[key] = status;
  saveAttendance();
  pushLog(member.name, status, prev, 'attendance');
  updateStats();
  renderList();
}

// ==========================================
// ACTIVITY LOG
// ==========================================
function pushLog(name, status, prev, type) {
  let msg, dot;

  if (type === 'deleted') {
    msg = `🗑️ ${name} removed from member list`;
    dot = 'deleted';
  } else if (type === 'added') {
    msg = `➕ ${name} added as new member`;
    dot = 'added';
  } else {
    // attendance change
    msg = prev
      ? `${name}: ${prev} → ${status}`
      : `${name} marked as ${status}`;
    dot = status;
  }

  log.unshift({
    msg, dot,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  if (log.length > 60) log.pop();
  saveLog();
  renderLog();
}

function renderLog() {
  const el = document.getElementById('activityLog');
  if (log.length === 0) {
    el.innerHTML = `<div class="empty">
      <div class="empty-icon">📝</div>
      <div class="empty-text">No activity yet.</div></div>`;
    return;
  }
  el.innerHTML = log.slice(0, 15).map(item => `
    <div class="log-item">
      <div class="log-dot ${item.dot || 'added'}"></div>
      <div>
        <div class="log-text">${item.msg}</div>
        <div class="log-time">${item.time}</div>
      </div>
    </div>`).join('');
}

function clearLog() {
  log = [];
  saveLog();
  renderLog();
  showToast('Activity log cleared.');
}

// ==========================================
// STATS
// ==========================================
function updateStats() {
  const today  = new Date().toISOString().slice(0, 10);
  const prefix = `${today}_${currentService}_`;
  let present = 0, late = 0, absent = 0;

  members.forEach(m => {
    const s = attendance[prefix + m.id];
    if      (s === 'present') present++;
    else if (s === 'late')    late++;
    else if (s === 'absent')  absent++;
  });

  const total = members.length;
  document.getElementById('statTotal').textContent   = total;
  document.getElementById('statPresent').textContent = present;
  document.getElementById('statLate').textContent    = late;
  document.getElementById('statAbsent').textContent  = absent;
  document.getElementById('statPresentPct').textContent =
    total ? Math.round((present / total) * 100) + '% attendance' : '0% attendance';
  document.getElementById('statAbsentPct').textContent  =
    total ? Math.round((absent  / total) * 100) + '% absent'     : '0% absent';
}

// ==========================================
// MEMBER LIST — RENDER
// ==========================================
function getFiltered() {
  return members.filter(m => {
    const matchText  = m.name.toLowerCase().includes(filterText.toLowerCase());
    const matchGroup = !filterGroup || m.group === filterGroup;
    return matchText && matchGroup;
  });
}

function renderList() {
  const filtered   = getFiltered();
  const totalPages = Math.ceil(filtered.length / PER_PAGE) || 1;
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PER_PAGE;
  const page  = filtered.slice(start, start + PER_PAGE);
  const el    = document.getElementById('memberList');

  if (page.length === 0) {
    el.innerHTML = `<div class="empty">
      <div class="empty-icon">🔍</div>
      <div class="empty-text">No members found.</div></div>`;
  } else {
    el.innerHTML = page.map(m => {
      const initials   = m.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
      const status     = getStatus(m.id);
      const badgeClass = status ? `badge-${status}` : 'badge-none';

      return `
        <div class="member-row" id="row-${m.id}">
          <div class="member-avatar">${initials}</div>
          <div class="member-info">
            <div class="member-name">${m.name}</div>
            <div class="member-meta">${m.group}</div>
          </div>
          <span class="badge ${badgeClass}">${status || 'Not marked'}</span>
          <div class="member-actions">
            <button class="att-btn ${status === 'present' ? 'present' : ''}"
              title="Mark Present" onclick="setStatus(${m.id}, 'present')">✅</button>
            <button class="att-btn ${status === 'late'    ? 'late'    : ''}"
              title="Mark Late"    onclick="setStatus(${m.id}, 'late')">⏰</button>
            <button class="att-btn ${status === 'absent'  ? 'absent'  : ''}"
              title="Mark Absent"  onclick="setStatus(${m.id}, 'absent')">❌</button>
            <button class="att-btn del-btn"
              title="Remove member" onclick="confirmDelete(${m.id})">🗑️</button>
          </div>
        </div>`;
    }).join('');
  }

  document.getElementById('listInfo').textContent =
    `Showing ${Math.min(start + 1, filtered.length)}–${Math.min(start + PER_PAGE, filtered.length)} of ${filtered.length} members`;

  document.getElementById('pageBtns').innerHTML =
    Array.from({ length: totalPages }, (_, i) =>
      `<button class="page-btn ${i + 1 === currentPage ? 'active' : ''}"
        onclick="goPage(${i + 1})">${i + 1}</button>`
    ).join('');
}

function goPage(p)        { currentPage = p; renderList(); }
function filterMembers(v) { filterText  = v; currentPage = 1; renderList(); }
function filterByGroup(v) { filterGroup = v; currentPage = 1; renderList(); }

// ==========================================
// MARK ALL
// ==========================================
function markAll(status) {
  const filtered = getFiltered();
  filtered.forEach(m => { attendance[attKey(m.id)] = status; });
  saveAttendance();
  log.unshift({
    msg:  `All ${filtered.length} visible members marked as ${status}`,
    dot:  status,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  saveLog();
  renderLog();
  updateStats();
  renderList();
  showToast(`${filtered.length} members marked as ${status}.`);
}

// ==========================================
// ADD MEMBER
// ==========================================
function addMember() {
  const name = document.getElementById('newName').value.trim();
  if (!name) { showToast('Please enter a full name.', true); return; }

  const group = document.getElementById('newGroup').value;
  const phone = document.getElementById('newPhone').value.trim();
  const email = document.getElementById('newEmail').value.trim();
  const id    = Date.now();

  members.push({ id, name, group, phone, email });
  saveMembers();
  pushLog(name, null, null, 'added');
  updateStats();
  renderList();
  closeModal('addMember');
  showToast(`✅ ${name} added successfully!`);

  // Reset form
  ['newName','newPhone','newEmail'].forEach(id => document.getElementById(id).value = '');
}

// ==========================================
// DELETE MEMBER — step 1: confirm dialog
// ==========================================
function confirmDelete(memberId) {
  const member = members.find(m => m.id === memberId);
  if (!member) return;

  pendingDeleteId = memberId;

  // Fill modal content
  document.getElementById('deleteModalName').textContent =
    `Remove "${member.name}" from the member list?`;

  // Wire the confirm button
  const btn = document.getElementById('confirmDeleteBtn');
  btn.onclick = executeDelete;

  openModal('deleteMember');
}

// ==========================================
// DELETE MEMBER — step 2: execute
// ==========================================
function executeDelete() {
  if (!pendingDeleteId) return;
  const member = members.find(m => m.id === pendingDeleteId);
  if (!member) return;

  const name = member.name;
  const id   = pendingDeleteId;

  // Slide the row out before removing from DOM
  const row = document.getElementById(`row-${id}`);
  if (row) {
    row.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
    row.style.opacity    = '0';
    row.style.transform  = 'translateX(24px)';
  }

  setTimeout(() => {
    // 1. Remove from members array
    members = members.filter(m => m.id !== id);
    saveMembers();

    // 2. Remove ALL attendance records for this member (all dates, all services)
    Object.keys(attendance).forEach(key => {
      if (key.endsWith(`_${id}`)) delete attendance[key];
    });
    saveAttendance();

    // 3. Log it
    pushLog(name, null, null, 'deleted');

    // 4. Reset state & refresh UI
    pendingDeleteId = null;
    closeModal('deleteMember');
    updateStats();
    renderList();
    renderChart();
    showToast(`🗑️ "${name}" has been removed.`, true);
  }, 230);
}

// ==========================================
// SERVICE SELECTOR
// ==========================================
function selectService(btn, name) {
  document.querySelectorAll('.service-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentService = name;
  currentPage    = 1;
  updateStats();
  renderList();
  renderChart();
  loadNotes();
  showToast(`Switched to: ${name}`);
}

// ==========================================
// MINI CHART
// ==========================================
function renderChart() {
  const el       = document.getElementById('miniChart');
  const weeks    = ['Wk 1','Wk 2','Wk 3','Wk 4','Wk 5','Today'];
  const present  = members.filter(m => attendance[attKey(m.id)] === 'present').length;
  const todayPct = members.length ? Math.round((present / members.length) * 100) : 0;
  const vals     = [72, 81, 68, 90, 76, todayPct];
  const max      = Math.max(...vals, 1);

  el.innerHTML = weeks.map((w, i) => `
    <div class="bar-col">
      <div class="bar" style="height:${Math.max(6,(vals[i]/max)*52)}px;" title="${vals[i]}%"></div>
      <div class="bar-label">${w}</div>
    </div>`).join('');
}

// ==========================================
// EXPORT CSV
// ==========================================
function exportCSV() {
  const today  = new Date().toISOString().slice(0, 10);
  const prefix = `${today}_${currentService}_`;
  const rows   = [['Name','Group','Status','Service','Date']];

  members.forEach(m => {
    rows.push([
      `"${m.name}"`,
      m.group,
      attendance[prefix + m.id] || 'Not marked',
      `"${currentService}"`,
      today
    ]);
  });

  const csv  = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = `attendance_${currentService.replace(/\s+/g,'_')}_${today}.csv`;
  a.click();
  showToast('Attendance exported as CSV.');
}

// ==========================================
// SERVICE NOTES
// ==========================================
function saveNotes() {
  localStorage.setItem(`notes_${currentService}`,
    document.getElementById('serviceNotes').value);
  showToast('Notes saved.');
}

function loadNotes() {
  document.getElementById('serviceNotes').value =
    localStorage.getItem(`notes_${currentService}`) || '';
}

// ==========================================
// MODAL HELPERS
// ==========================================
function openModal(id)  { document.getElementById('modal-' + id).classList.add('open');    }
function closeModal(id) { document.getElementById('modal-' + id).classList.remove('open'); }

// Click outside to close
document.querySelectorAll('.modal-overlay').forEach(el => {
  el.addEventListener('click', e => { if (e.target === el) el.classList.remove('open'); });
});

// Escape key to close
document.addEventListener('keydown', e => {
  if (e.key === 'Escape')
    document.querySelectorAll('.modal-overlay.open')
      .forEach(el => el.classList.remove('open'));
});

// ==========================================
// SIDEBAR NAV
// ==========================================
function setPage(page) {
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  event.currentTarget.classList.add('active');
  const titles = {
    attendance: 'Church Service Attendance',
    members:    'Member Directory',
    reports:    'Attendance Reports',
    services:   'Service Management'
  };
  document.getElementById('pageTitle').textContent = titles[page] || 'Attendance';
  if (page !== 'attendance') showToast(`${titles[page]} — coming soon!`);
}

// ==========================================
// TOAST
// ==========================================
function showToast(msg, isError = false) {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast' + (isError ? ' is-error' : '');
  t.style.borderLeftColor = isError ? 'var(--red)' : 'var(--gold)';
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity 0.3s';
    t.style.opacity    = '0';
    setTimeout(() => t.remove(), 300);
  }, 3000);
}

// ==========================================
// INIT
// ==========================================
(function init() {
  loadNotes();
  updateStats();
  renderList();
  renderLog();
  renderChart();
})();