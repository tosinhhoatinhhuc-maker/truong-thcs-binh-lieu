/* ==========================================================================
   Trường TH và THCS Bình Liêu - Main JavaScript
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  initLiveClock();
  initPortalSearch();
  initPortalSlider();
  initVisitorStats();
  renderDynamicPosts();
  initNewsFilterAndModal();
  initTimetable();
  initContactForm();
  initAdminManager();
});

function initMobileMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav-menu');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });
}

function initLiveClock() {
  const clockEl = document.getElementById('liveClock');
  if (!clockEl) return;

  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const update = () => {
    const now = new Date();
    const dayName = days[now.getDay()];
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = `${hh}:${min} • ${dayName}, ${dd}/${mm}/${yyyy}`;
  };

  update();
  setInterval(update, 30000);
}

function initPortalSearch() {
  const form = document.getElementById('portalSearchForm');
  const input = document.getElementById('portalSearchInput');
  if (!form || !input) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    window.location.href = `tin-tuc.html?q=${encodeURIComponent(q)}`;
  });
}

function initNewsFilterAndModal() {
  const filterBtns = document.querySelectorAll('.filter-btn[data-filter]');
  const getNewsCards = () => document.querySelectorAll('#newsGrid .news-card');

  function applyNewsFilter(filter) {
    filterBtns.forEach((b) => b.classList.toggle('active', b.dataset.filter === filter));
    getNewsCards().forEach((card) => {
      const match = filter === 'all' || card.dataset.category === filter;
      card.style.display = match ? 'block' : 'none';
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyNewsFilter(btn.dataset.filter));
  });

  // Apply URL query ?q= or ?tab= on tin-tuc.html if present
  const newsCards = getNewsCards();
  if (newsCards.length > 0 && filterBtns.length > 0) {
    const params = new URLSearchParams(window.location.search);
    const qTab = params.get('tab');
    if (qTab) applyNewsFilter(qTab);
    const query = (params.get('q') || '').trim().toLowerCase();
    if (query) {
      newsCards.forEach((card) => {
        const text = card.textContent.toLowerCase();
        card.style.display = text.includes(query) ? 'block' : 'none';
      });
    }
  }

  const mBtns = document.querySelectorAll('[data-media-tab]');
  if (mBtns.length) {
    const applyMediaTab = (tab) => {
      mBtns.forEach(b => b.classList.toggle('active', b.dataset.mediaTab === tab));
      document.querySelectorAll('#mediaListGrid .media-card').forEach(c => {
        c.style.display = (tab === 'all' || c.dataset.mediaCat === tab) ? '' : 'none';
      });
    };
    mBtns.forEach(b => b.addEventListener('click', () => applyMediaTab(b.dataset.mediaTab)));
    const qMTab = new URLSearchParams(window.location.search).get('tab');
    if (qMTab && ['chuyen-mon', 'doan-doi', 'dang', 'khac'].includes(qMTab)) applyMediaTab(qMTab);
  }

  const modal = document.getElementById('newsModal');
  const closeModalBtn = document.getElementById('closeModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalDate = document.getElementById('modalDate');
  const modalContent = document.getElementById('modalContent');

  if (!modal) return;

  document.querySelectorAll('[data-modal-title]').forEach((btn) => {
    btn.addEventListener('click', () => {
      modalTitle.textContent = btn.dataset.modalTitle;
      modalDate.textContent = `📅 ${btn.dataset.modalDate}`;
      modalContent.textContent = btn.dataset.modalContent;
      modal.classList.add('open');
    });
  });

  closeModalBtn?.addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.classList.remove('open');
  });
}

function parseTimetableCsv(csvText) {
  const rows = [];
  let row = [];
  let val = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { val += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { val += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(val.trim()); val = ''; }
      else if (ch === '\r' && next === '\n') { row.push(val.trim()); rows.push(row); row = []; val = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(val.trim()); rows.push(row); row = []; val = ''; }
      else { val += ch; }
    }
  }
  if (val.length || row.length) { row.push(val.trim()); rows.push(row); }

  let classes = [];
  const morning = [];
  const afternoon = [];
  let session = 'morning';
  let currentDay = '';

  for (const r of rows) {
    if (!r.length || r.every((c) => !c)) continue;
    const first = (r[0] || '').trim();
    const second = (r[1] || '').trim();
    if (/buổi\s*chiều/i.test(first)) { session = 'afternoon'; currentDay = ''; continue; }
    if (/buổi\s*sáng/i.test(first)) { session = 'morning'; currentDay = ''; continue; }
    if (/^ngày$/i.test(first) && /^tiết$/i.test(second)) {
      classes = r.slice(2).filter(Boolean);
      continue;
    }
    if (!classes.length) continue;
    if (/lưu\s*ý/i.test(r.join(' '))) continue;

    if (first && !/^ktck/i.test(first)) {
      currentDay = /^\d+$/.test(first) ? `Thứ ${first}` : first;
    }
    const periodLabel = /^ktck/i.test(first) && second ? `${second} (${first})` : second;
    if (!periodLabel) continue;
    const cells = classes.map((_, idx) => (r[idx + 2] || '').replace(/\n+/g, ' '));
    const entry = { day: currentDay || 'Thứ 2', period: periodLabel, cells };
    if (session === 'afternoon') afternoon.push(entry);
    else morning.push(entry);
  }
  return { classes, morning, afternoon };
}

async function initTimetable() {
  const yearSelect = document.getElementById('yearSelect');
  const weekSelect = document.getElementById('weekSelect');
  const gradeSelect = document.getElementById('gradeSelect');
  const scheduleHead = document.getElementById('scheduleHead');
  const scheduleBody = document.getElementById('scheduleBody');
  const scheduleNote = document.getElementById('scheduleNote');
  const footerNotes = document.getElementById('scheduleFooterNotes');
  const adminActions = document.getElementById('tkbAdminActions');
  const quickDelBtn = document.getElementById('tkbQuickDeleteBtn');
  if (!gradeSelect || !scheduleBody) return;

  const schoolYearSchedules = {
    '2026-2027': {
      week16: {
        optionLabel: 'Tuần 16 (21/12 - 25/12/2026)',
        label: 'TUẦN 16 (2026-2027)',
        note: 'NĂM HỌC 2026 - 2027 • THỜI KHÓA BIỂU TUẦN 16 (21/12/2026 – 25/12/2026) • CẦN RÀ SOÁT TRƯỚC KHI ÁP DỤNG',
        data: window.THCS_WEEK16,
        isServer: false
      },
      week15: {
        optionLabel: 'Tuần 15 (14/12 - 18/12/2026 - Đã lưu)',
        label: 'TUẦN 15 (LƯU TRỮ 2026-2027)',
        note: 'NĂM HỌC 2026 - 2027 • THỜI KHÓA BIỂU TUẦN 15 (14/12/2026 – 18/12/2026) • BẢN LƯU TRỮ',
        data: window.THCS_WEEK16,
        isServer: false
      }
    }
  };
  const maxYr = Math.max(2050, new Date().getFullYear() + 25);
  if (yearSelect) {
    const curVal = yearSelect.value || '2026-2027';
    yearSelect.innerHTML = '';
    for (let y = 2020; y <= maxYr; y++) {
      const k = `${y}-${y + 1}`;
      if (!schoolYearSchedules[k]) schoolYearSchedules[k] = {};
      yearSelect.add(new Option(`${y} - ${y + 1}`, k, k === curVal, k === curVal));
    }
  }

  // Tải các tuần TKB đã đẩy từ máy lên Server (/api/timetable)
  try {
    const res = await fetch('/api/timetable', { cache: 'no-store' });
    if (res.ok) {
      const serverTkb = await res.json();
      Object.keys(serverTkb).forEach((yr) => {
        if (!schoolYearSchedules[yr]) schoolYearSchedules[yr] = {};
        if (yearSelect && !Array.from(yearSelect.options).some((o) => o.value === yr)) {
          yearSelect.add(new Option(yr, yr));
        }
        Object.keys(serverTkb[yr]).forEach((wk) => {
          const item = serverTkb[yr][wk];
          const parsed = item.csvText ? parseTimetableCsv(item.csvText) : null;
          schoolYearSchedules[yr][wk] = {
            optionLabel: `${item.weekLabel || wk} (Đã tải lên)`,
            label: (item.weekLabel || wk).toUpperCase(),
            note: `NĂM HỌC ${yr} • ${item.weekLabel || wk} • Cập nhật: ${item.updatedAt || ''}`,
            data: parsed && parsed.classes.length ? parsed : null,
            fileUrl: item.fileUrl || '',
            isServer: true
          };
        });
      });
    }
  } catch {}

  // Hiện nút Sửa / Xóa TKB nếu đang đăng nhập Admin
  try {
    const meRes = await fetch('/api/me', { cache: 'no-store' });
    if (meRes.ok) {
      const me = await meRes.json();
      if (me.role === 'admin' && adminActions) adminActions.style.display = 'flex';
    }
  } catch {}

  function syncWeekOptions() {
    if (!yearSelect || !weekSelect) return;
    const yearData = schoolYearSchedules[yearSelect.value] || {};
    const keys = Object.keys(yearData);
    if (!keys.length) {
      weekSelect.innerHTML = '<option value="">Chưa có tuần học</option>';
      return;
    }
    weekSelect.innerHTML = keys
      .map((k, idx) => `<option value="${k}"${idx === 0 ? ' selected' : ''}>${yearData[k].optionLabel}</option>`)
      .join('');
  }

  let currentTkbLevel = 'all';

  function syncGradeOptions(activeWeek) {
    const prevVal = gradeSelect.value;
    const data = activeWeek?.data;
    const srvLevel = activeWeek?.level || '';
    const hasCsvClasses = data && Array.isArray(data.classes) && data.classes.length;
    const parts = [];

    if (currentTkbLevel === 'all' || currentTkbLevel === 'thcs') {
      if (hasCsvClasses && srvLevel !== 'tieu-hoc' && srvLevel !== 'thpt') {
        parts.push(`<optgroup label="Cấp THCS" id="optGroupThcs"><option value="thcs-all">Toàn cấp THCS (Tất cả ${data.classes.length} lớp)</option>${data.classes.map((c) => `<option value="${c}">Lớp ${c}</option>`).join('')}</optgroup>`);
      } else {
        parts.push(`<optgroup label="Cấp THCS" id="optGroupThcs"><option value="thcs-all">Toàn cấp THCS (14 lớp)</option><option value="6A">Lớp 6A</option><option value="7A">Lớp 7A</option><option value="8A">Lớp 8A</option><option value="9A">Lớp 9A</option></optgroup>`);
      }
    }
    if (currentTkbLevel === 'all' || currentTkbLevel === 'tieu-hoc') {
      if (hasCsvClasses && srvLevel === 'tieu-hoc') {
        parts.push(`<optgroup label="Cấp Tiểu học (Lớp 1–5)" id="optGroupTh"><option value="thcs-all">Toàn cấp Tiểu học (${data.classes.length} lớp)</option>${data.classes.map((c) => `<option value="${c}">Lớp ${c}</option>`).join('')}</optgroup>`);
      } else {
        parts.push(`<optgroup label="Cấp Tiểu học (Lớp 1–5)" id="optGroupTh"><option value="th-1">Khối Tiểu học - Lớp 1A</option><option value="th-5">Khối Tiểu học - Lớp 5A</option></optgroup>`);
      }
    }
    if (currentTkbLevel === 'all' || currentTkbLevel === 'thpt') {
      if (hasCsvClasses && srvLevel === 'thpt') {
        parts.push(`<optgroup label="Cấp THPT / PTTH (Lớp 10–12)" id="optGroupThpt"><option value="thcs-all">Toàn cấp THPT (${data.classes.length} lớp)</option>${data.classes.map((c) => `<option value="${c}">Lớp ${c}</option>`).join('')}</optgroup>`);
      } else {
        parts.push(`<optgroup label="Cấp THPT / PTTH (Lớp 10–12)" id="optGroupThpt"><option value="thpt-none">Chưa có dữ liệu THPT / PTTH</option></optgroup>`);
      }
    }

    gradeSelect.innerHTML = parts.join('');
    if (Array.from(gradeSelect.options).some((o) => o.value === prevVal)) {
      gradeSelect.value = prevVal;
    } else if (gradeSelect.options.length) {
      gradeSelect.value = gradeSelect.options[0].value;
    }
  }

  const elementaryTables = {
    'th-1': {
      morning: [
        ['Tiết 1', 'Chào cờ', 'Tiếng Việt', 'Toán', 'Tiếng Việt', 'Toán'],
        ['Tiết 2', 'Tiếng Việt', 'Tiếng Việt', 'Tiếng Việt', 'Toán', 'Tiếng Việt'],
        ['Tiết 3', 'Toán', 'Đạo đức', 'Âm nhạc', 'Tự nhiên & XH', 'Mĩ thuật'],
        ['Tiết 4', 'Hoạt động TN', 'Giáo dục TC', 'Tiếng Anh', 'Tiếng Việt', 'Sinh hoạt lớp']
      ],
      afternoon: [
        ['Tiết 1', 'Ôn Tiếng Việt', 'Ôn Toán', 'Đọc thư viện', 'Ôn Tiếng Việt', 'Kỹ năng sống'],
        ['Tiết 2', 'Ôn Toán', 'Luyện viết', 'Thủ công', 'Ôn Toán', 'Hoạt động tập thể']
      ]
    },
    'th-5': {
      morning: [
        ['Tiết 1', 'Chào cờ', 'Toán', 'Tiếng Việt', 'Toán', 'Khoa học'],
        ['Tiết 2', 'Tiếng Việt', 'Tiếng Việt', 'Toán', 'Lịch sử & ĐL', 'Tiếng Việt'],
        ['Tiết 3', 'Toán', 'Tin học', 'Tiếng Anh', 'Tiếng Việt', 'Toán'],
        ['Tiết 4', 'Tiếng Anh', 'Khoa học', 'Âm nhạc', 'Công nghệ', 'Sinh hoạt lớp']
      ],
      afternoon: [
        ['Tiết 1', 'Bồi dưỡng Toán', 'Bồi dưỡng TV', 'Giáo dục TC', 'Mĩ thuật', 'Đạo đức'],
        ['Tiết 2', 'Luyện Tiếng Anh', 'Hoạt động TN', 'Tin học', 'Ôn tập', 'Hoạt động Đội']
      ]
    }
  };

  function getActiveWeek() {
    const yrKey = yearSelect ? yearSelect.value : '2026-2027';
    const yearData = schoolYearSchedules[yrKey] || {};
    const wkKey = weekSelect ? weekSelect.value : 'week16';
    return yearData[wkKey] || null;
  }

  function renderEmptyYear() {
    const yr = yearSelect ? yearSelect.value : '';
    if (scheduleNote) scheduleNote.textContent = `NĂM HỌC ${yr} • CHƯA CÓ DỮ LIỆU THỜI KHÓA BIỂU`;
    if (scheduleHead) {
      scheduleHead.innerHTML = '<tr><th>Tiết</th><th>Thứ 2</th><th>Thứ 3</th><th>Thứ 4</th><th>Thứ 5</th><th>Thứ 6</th></tr>';
    }
    if (footerNotes) footerNotes.style.display = 'none';
    scheduleBody.innerHTML = `<tr><td colspan="6" style="padding: 28px; color: var(--text-muted);">Chưa có dữ liệu thời khóa biểu cho <strong>Năm học ${yr}</strong>. Dữ liệu các năm học trước vẫn được lưu trữ đầy đủ.</td></tr>`;
  }

  function renderUploadedTkbFile(activeWeek) {
    scheduleBody.closest('table')?.classList.remove('all-classes');
    if (scheduleNote) scheduleNote.textContent = activeWeek.note;
    if (scheduleHead) scheduleHead.innerHTML = '<tr><th>Thời khóa biểu dạng tệp / ảnh</th></tr>';
    if (footerNotes) footerNotes.style.display = 'none';
    const isImg = /\.(jpg|jpeg|png|gif|webp)$/i.test(activeWeek.fileUrl || '');
    const ext = (activeWeek.fileUrl || '').split('.').pop().toUpperCase() || 'TỆP';
    scheduleBody.innerHTML = isImg
      ? `<tr><td style="padding:16px;"><img src="${activeWeek.fileUrl}" alt="Thời khóa biểu" style="max-width:100%;border-radius:8px;"></td></tr>`
      : `<tr><td style="padding:24px;text-align:center;">
          <p style="margin-bottom:12px;color:var(--text-main);">Thời khóa biểu tuần này được tải lên dưới dạng tệp <strong>${ext}</strong>:</p>
          <a href="${activeWeek.fileUrl}" target="_blank" download class="btn btn-primary">📄 Mở xem / Tải Thời khóa biểu (${ext})</a>
        </td></tr>`;
  }

  function renderSingleThcsClass(className) {
    const activeWeek = getActiveWeek();
    if (!activeWeek) {
      renderEmptyYear();
      return;
    }
    if (!activeWeek.data && activeWeek.fileUrl) {
      renderUploadedTkbFile(activeWeek);
      return;
    }
    const w16 = activeWeek.data;
    if (!w16) { renderEmptyYear(); return; }
    const classIdx = w16.classes.indexOf(className);
    if (classIdx === -1) return;

    if (scheduleNote) scheduleNote.textContent = activeWeek.note;
    if (scheduleHead) {
      scheduleHead.innerHTML = '<tr><th>Tiết</th><th>Thứ 2</th><th>Thứ 3</th><th>Thứ 4</th><th>Thứ 5</th><th>Thứ 6</th></tr>';
    }
    if (footerNotes) footerNotes.style.display = 'block';

    const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6'];
    const buildSessionRows = (sessionData) => {
      const periods = [];
      sessionData.forEach((row) => {
        if (!periods.includes(row.period)) periods.push(row.period);
      });
      return periods
        .map((p) => {
          const cols = days.map((d) => {
            const match = sessionData.find((r) => r.day === d && r.period === p);
            const val = match ? match.cells[classIdx] : '';
            return `<td>${val || '-'}</td>`;
          });
          return `<tr><td class="period-col">${p.startsWith('KTCK') ? p : 'Tiết ' + p}</td>${cols.join('')}</tr>`;
        })
        .join('');
    };

    scheduleBody.innerHTML = `
      <tr class="session-divider"><td colspan="6">☀️ BUỔI SÁNG — LỚP ${className} (${activeWeek.label})</td></tr>
      ${buildSessionRows(w16.morning)}
      <tr class="session-divider"><td colspan="6">🌤️ BUỔI CHIỀU — LỚP ${className} (${activeWeek.label})</td></tr>
      ${buildSessionRows(w16.afternoon)}
    `;
  }

  function renderAllThcsClasses() {
    scheduleBody.closest('table')?.classList.add('all-classes');
    const activeWeek = getActiveWeek();
    if (!activeWeek) {
      renderEmptyYear();
      return;
    }
    if (!activeWeek.data && activeWeek.fileUrl) {
      renderUploadedTkbFile(activeWeek);
      return;
    }
    if (!activeWeek.data) {
      renderEmptyYear();
      return;
    }
    const w16 = activeWeek.data;
    if (scheduleNote) scheduleNote.textContent = activeWeek.note;
    if (scheduleHead) {
      scheduleHead.innerHTML = `<tr><th>Ngày</th><th>Tiết</th>${w16.classes.map((c) => `<th>${c}</th>`).join('')}</tr>`;
    }
    if (footerNotes) footerNotes.style.display = 'block';

    const buildRows = (rows) =>
      rows
        .map(
          (r) =>
            `<tr><td class="period-col">${r.day}</td><td class="period-col">${r.period}</td>${r.cells
              .map((cell) => `<td>${cell || '-'}</td>`)
              .join('')}</tr>`
        )
        .join('');

    scheduleBody.innerHTML = `
      <tr class="session-divider"><td colspan="16">☀️ BUỔI SÁNG — TOÀN CẤP THCS (${activeWeek.label})</td></tr>
      ${buildRows(w16.morning)}
      <tr class="session-divider"><td colspan="16">🌤️ BUỔI CHIỀU — TOÀN CẤP THCS (${activeWeek.label})</td></tr>
      ${buildRows(w16.afternoon)}
    `;
  }

  function renderSchedule(key) {
    if (key === 'thpt-none') {
      scheduleBody.closest('table')?.classList.remove('all-classes');
      if (scheduleHead) scheduleHead.innerHTML = '<tr><th>Thông báo</th></tr>';
      scheduleBody.innerHTML = '<tr><td style="padding:28px;color:var(--text-muted);">Chưa có Thời khóa biểu <strong>Cấp THPT / PTTH</strong>. Quản trị viên có thể vào tab <strong>📅 Thời khóa biểu</strong> trong trang Quản trị để tải lên.</td></tr>';
      if (footerNotes) footerNotes.style.display = 'none';
      return;
    }
    scheduleBody.closest('table')?.classList.toggle('all-classes', key === 'thcs-all');
    const activeWeek = getActiveWeek();
    if (quickDelBtn) quickDelBtn.style.display = activeWeek?.isServer ? 'inline-flex' : 'none';
    if (activeWeek && !activeWeek.data && activeWeek.fileUrl && !elementaryTables[key]) {
      renderUploadedTkbFile(activeWeek);
      return;
    }
    if (key === 'thcs-all') {
      renderAllThcsClasses();
      return;
    }
    if (activeWeek?.data?.classes?.includes(key)) {
      renderSingleThcsClass(key);
      return;
    }
    const data = elementaryTables[key];
    if (!data) return;
    if (scheduleHead) {
      scheduleHead.innerHTML = '<tr><th>Tiết</th><th>Thứ 2</th><th>Thứ 3</th><th>Thứ 4</th><th>Thứ 5</th><th>Thứ 6</th></tr>';
    }
    if (footerNotes) footerNotes.style.display = 'none';

    const buildRows = (rows) =>
      rows
        .map(
          (cols) =>
            `<tr><td class="period-col">${cols[0]}</td>${cols
              .slice(1)
              .map((cell) => `<td>${cell}</td>`)
              .join('')}</tr>`
        )
        .join('');

    scheduleBody.innerHTML = `
      <tr class="session-divider"><td colspan="6">☀️ BUỔI SÁNG</td></tr>
      ${buildRows(data.morning)}
      <tr class="session-divider"><td colspan="6">🌤️ BUỔI CHIỀU</td></tr>
      ${buildRows(data.afternoon)}
    `;
  }

  quickDelBtn?.addEventListener('click', async () => {
    const yr = yearSelect?.value;
    const wk = weekSelect?.value;
    if (!yr || !wk || !confirm(`Xóa Thời khóa biểu ${wk} (${yr})?`)) return;
    await fetch('/api/timetable', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schoolYear: yr, weekKey: wk })
    });
    window.location.reload();
  });

  yearSelect?.addEventListener('change', () => {
    syncWeekOptions();
    syncGradeOptions(getActiveWeek());
    renderSchedule(gradeSelect.value);
  });
  weekSelect?.addEventListener('change', () => {
    syncGradeOptions(getActiveWeek());
    renderSchedule(gradeSelect.value);
  });
  gradeSelect.addEventListener('change', (e) => renderSchedule(e.target.value));
  syncWeekOptions();
  syncGradeOptions(getActiveWeek());
  // Chia cấp Tiểu học / THCS / THPT (PTTH) trên Thời khóa biểu
  const levelBtns = document.querySelectorAll('[data-tkb-level]');
  function applyTkbLevel(lvl) {
    currentTkbLevel = lvl || 'all';
    levelBtns.forEach(b => b.classList.toggle('active', b.dataset.tkbLevel === currentTkbLevel));
    syncGradeOptions(getActiveWeek());
    renderSchedule(gradeSelect.value);
  }
  levelBtns.forEach(b => b.addEventListener('click', () => applyTkbLevel(b.dataset.tkbLevel)));
  const qCap = new URLSearchParams(window.location.search).get('cap');
  if (qCap && ['tieu-hoc', 'thcs', 'thpt'].includes(qCap)) {
    applyTkbLevel(qCap);
  } else {
    renderSchedule(gradeSelect.value);
  }
}

function initContactForm() {
  const form = document.getElementById('contactForm');
  const successBox = document.getElementById('formSuccess');
  if (!form || !successBox) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    successBox.style.display = 'block';
    form.reset();
  });
}


/* ==========================================================================
   Quản trị & Đăng bài cục bộ (localStorage)
   ========================================================================== */
const STORAGE_KEY = 'binh_lieu_custom_posts';

function getStoredPosts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveStoredPosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function renderDynamicPosts() {
  let posts = [];
  try {
    const res = await fetch('/api/posts', { cache: 'no-store' });
    if (res.ok) posts = await res.json();
  } catch {}

  const page = window.location.pathname.split('/').pop() || 'index.html';
  const pageTargetMap = {
    '': 'trang-chu',
    'index.html': 'trang-chu',
    'gioi-thieu.html': 'gioi-thieu',
    'tin-tuc.html': 'tin-tuc',
    'van-ban.html': 'van-ban',
    'albums.html': 'albums',
    'videos.html': 'videos',
    'tai-nguyen.html': 'tai-nguyen',
    'lich-lam-viec.html': 'lich-lam-viec',
    'lien-he.html': 'lien-he'
  };
  const targetLabelMap = {
    'trang-chu': 'Trang chủ',
    'gioi-thieu': 'Giới thiệu',
    'tin-tuc': 'Tin tức',
    'van-ban': 'Văn bản',
    'albums': 'Albums',
    'videos': 'Videos',
    'tai-nguyen': 'Tài nguyên',
    'lich-lam-viec': 'Lịch làm việc',
    'lien-he': 'Liên hệ'
  };
  const targetHrefMap = {
    'trang-chu': 'index.html',
    'gioi-thieu': 'gioi-thieu.html',
    'tin-tuc': 'tin-tuc.html',
    'van-ban': 'van-ban.html',
    'albums': 'albums.html',
    'videos': 'videos.html',
    'tai-nguyen': 'tai-nguyen.html',
    'lich-lam-viec': 'lich-lam-viec.html',
    'lien-he': 'lien-he.html'
  };
  const currentTarget = pageTargetMap[page];
  if (!currentTarget) return;

  if (currentTarget === 'trang-chu') {
    // Helper: trích xuất URL ảnh đầu tiên trong htmlContent
    const extractFirstImg = (html) => {
      const tmp = document.createElement('div');
      tmp.innerHTML = html || '';
      const img = tmp.querySelector('img');
      return img ? img.getAttribute('src') : '';
    };
    const stripHtml = (h) => {
      const tmp = document.createElement('div');
      tmp.innerHTML = h || '';
      return (tmp.textContent || tmp.innerText || '').trim();
    };

    // Modal xem chi tiết bài viết ngay trên Trang chủ (hiện đầy đủ ảnh, video, file đính kèm)
    let homeModal = document.getElementById('homePostModal');
    if (!homeModal) {
      homeModal = document.createElement('div');
      homeModal.id = 'homePostModal';
      homeModal.className = 'modal-backdrop';
      homeModal.innerHTML = `
        <div class="modal-box">
          <button class="modal-close" id="closeHomePostModal" aria-label="Đóng">×</button>
          <div id="hpDate" style="font-size:0.84rem;color:var(--text-muted);margin-bottom:6px;"></div>
          <h2 id="hpTitle" style="color:var(--primary-dark);margin-bottom:12px;"></h2>
          <div id="hpBody" class="server-post-body" style="color:var(--text-main);line-height:1.7;"></div>
          <div id="hpAttach" style="margin-top:12px;"></div>
        </div>`;
      document.body.appendChild(homeModal);
      document.getElementById('closeHomePostModal').onclick = () => homeModal.classList.remove('open');
      homeModal.addEventListener('click', (e) => { if (e.target === homeModal) homeModal.classList.remove('open'); });
    }

    const openPostModal = (p) => {
      document.getElementById('hpDate').textContent = `📅 ${p.date} • ${p.author || 'Quản trị viên'}`;
      document.getElementById('hpTitle').textContent = p.title;
      document.getElementById('hpBody').innerHTML = p.htmlContent || p.content || '';
      const att = (Array.isArray(p.attachments) && p.attachments.length)
        ? p.attachments.map(a => `<a href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:5px 10px;border-radius:5px;font-size:0.84rem;font-weight:600;margin-right:8px;">📎 Tải tệp: ${a.name}</a>`).join('')
        : '';
      document.getElementById('hpAttach').innerHTML = att;
      homeModal.classList.add('open');
    };

    // 0. Cập nhật "⭐ Tin nổi bật" bằng bài mới nhất đăng vào mục Trang chủ (kèm ảnh nếu có) và đẩy các bài cũ xuống lưới bên dưới
    const homeFeaturedList = posts.filter((p) => p.target === 'trang-chu');
    const homeFeatured = homeFeaturedList[0];
    const featuredEl = document.querySelector('.featured-article');
    if (homeFeatured && featuredEl) {
      const imgUrl = homeFeatured.imageUrl || extractFirstImg(homeFeatured.htmlContent);
      const plain = stripHtml(homeFeatured.htmlContent || homeFeatured.content || '');
      const excerpt = plain.length > 160 ? plain.slice(0, 160) + '...' : (plain || 'Bấm Xem tiếp để xem chi tiết và hình ảnh.');
      const coverEl = featuredEl.querySelector('.featured-cover');
      if (coverEl && imgUrl) {
        const imgTag = coverEl.querySelector('img');
        if (imgTag) { imgTag.src = imgUrl; imgTag.alt = homeFeatured.title; }
      }
      const h2 = featuredEl.querySelector('.featured-info h2');
      const pEl = featuredEl.querySelector('.featured-info p');
      const linkEl = featuredEl.querySelector('.featured-info .read-more');
      if (h2) h2.textContent = homeFeatured.title;
      if (pEl) pEl.textContent = excerpt;
      if (linkEl) {
        linkEl.href = 'tin-tuc.html';
        linkEl.onclick = (e) => { e.preventDefault(); openPostModal(homeFeatured); };
      }
      const subGrid = featuredEl.closest('.panel-body')?.querySelector('.sub-featured-grid');
      if (subGrid && homeFeaturedList.length > 1) {
        const olderFeatured = homeFeaturedList.slice(1);
        olderFeatured.slice().reverse().forEach((p) => {
          const card = document.createElement('a');
          card.href = '#';
          card.className = 'sub-featured-card';
          const h4 = document.createElement('h4');
          h4.textContent = p.title || '';
          const sp = document.createElement('span');
          sp.textContent = '⭐ ' + (p.date || '');
          card.appendChild(h4);
          card.appendChild(sp);
          card.onclick = (e) => { e.preventDefault(); openPostModal(p); };
          subGrid.prepend(card);
        });
      }
    }

    // 1. Cập nhật mục "Văn bản mới" ở cột phải: bỏ chữ [Mới], văn bản mới ở trên, cũ hơn ở dưới cùng, có thanh kéo xuống để tìm
    const docPanel = Array.from(document.querySelectorAll('.portal-right .panel')).find((pnl) =>
      pnl.querySelector('.panel-header')?.textContent.includes('Văn bản mới')
    );
    if (docPanel) {
      const docList = docPanel.querySelector('.notice-list');
      const newDocs = posts.filter((p) => p.target === 'van-ban');
      if (docList) {
        newDocs.slice().reverse().forEach((d) => {
          const li = document.createElement('li');
          li.innerHTML = `<a href="van-ban.html">${d.title}</a><div class="notice-meta">Ban hành: ${d.date} • ${d.docIssuer || 'Cấp Trường'}</div>`;
          docList.prepend(li);
        });
        docList.style.maxHeight = '230px';
        docList.style.overflowY = 'auto';
        docList.style.paddingRight = '6px';
      }
    }

    // 2. "Cập nhật 24h": Đặt DƯỚI "⭐ Tin nổi bật", lấy tin thời sự giáo dục Bộ GD&ĐT và Sở GD&ĐT (theo tỉnh/thành & xã/phường của trường) theo thời gian thực
    const showEduNews = !(window.__cachedSettings && window.__cachedSettings.enableExternalEduNews === false);
    let eduData = null;
    if (showEduNews) {
      try {
        const eduRes = await fetch('/api/edu-news', { cache: 'no-store' });
        if (eduRes.ok) eduData = await eduRes.json();
      } catch {}
    }

    const center = document.querySelector('.portal-center');
    if (center && showEduNews) {
      const renderExternalCard = (titleLabel, items, fallbackUrl) => {
        const listHtml = (items || []).map((it) => `
          <li style="padding: 5px 0; border-bottom: 1px dashed var(--border-light);">
            <a href="${it.link}" target="_blank" rel="noopener noreferrer" style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">
              <span style="font-weight:600;color:var(--primary-dark);font-size:0.86rem;">• ${it.title}</span>
              <span style="font-size:0.72rem;color:var(--text-muted);white-space:nowrap;">${it.date || ''}</span>
            </a>
          </li>`).join('');
        const shouldScroll = (items || []).length > 2;
        const innerHtml = shouldScroll ? (listHtml + listHtml) : listHtml;
        return `
          <div class="compact-update-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;position:relative;z-index:2;background:var(--bg-muted);">
              <span style="background:var(--primary);color:#fff;font-size:0.74rem;font-weight:700;padding:3px 8px;border-radius:4px;line-height:1.3;">
                ${titleLabel}
              </span>
              <a href="${fallbackUrl}" target="_blank" rel="noopener noreferrer" style="font-size:0.75rem;color:var(--primary);font-weight:600;white-space:nowrap;flex-shrink:0;">Xem thêm →</a>
            </div>
            <div class="${shouldScroll ? 'group-mini-wrap' : ''}" style="margin-top:4px;${shouldScroll ? '' : 'max-height:68px;overflow:hidden;'}">
              <ul class="${shouldGroupOrNot(shouldScroll)}" style="list-style:none;">
                ${innerHtml}
              </ul>
            </div>
          </div>`;
      };
      function shouldGroupOrNot(flag) { return flag ? 'group-mini-list' : ''; }

      const cards = [];
      if (eduData) {
        cards.push(renderExternalCard('🏛️ Bộ GD&ĐT (Thời gian thực)', eduData.ministryNews, 'https://moet.gov.vn'));
        const locName = eduData.locality ? `${eduData.province} (${eduData.locality})` : eduData.province;
        cards.push(renderExternalCard(`🏢 Sở GD&ĐT ${locName}`, eduData.localNews, `https://news.google.com/search?q=gi%C3%A1o+d%E1%BB%A5c+${encodeURIComponent(eduData.province)}&hl=vi&gl=VN`));
      }

      const panel = document.createElement('div');
      panel.className = 'panel';
      panel.innerHTML = `
        <div class="panel-header">📌 Cập nhật 24h — Thời sự Giáo dục (Bộ &amp; Sở ${eduData ? eduData.province : ''})</div>
        <div class="panel-body">
          <div class="center-ticker-list">
            ${cards.join('')}
          </div>
        </div>
      `;

      // Đặt NGAY DƯỚI "⭐ Tin nổi bật"
      const featuredPanel = featuredEl ? featuredEl.closest('.panel') : null;
      if (featuredPanel && featuredPanel.nextSibling) {
        center.insertBefore(panel, featuredPanel.nextSibling);
      } else {
        center.appendChild(panel);
      }
      if (window.__cachedSettings && window.applyPanelHeaderSettings) window.applyPanelHeaderSettings(window.__cachedSettings);
    }
    return;
  }

  const matched = posts.filter((p) => p.target === currentTarget);
  if (!matched.length) return;

  if (currentTarget === 'tin-tuc') {
    const newsGrid = document.getElementById('newsGrid');
    if (!newsGrid) return;
    const catLabels = { 'su-kien': 'SỰ KIỆN', 'chuyen-mon': 'CHUYÊN MÔN', 'ngoai-khoa': 'NGOẠI KHÓA', 'thanh-tich': 'THÀNH TÍCH', 'thong-bao': 'THÔNG BÁO' };
    matched.forEach((p) => {
      const cat = p.newsCategory || 'su-kien';
      const card = document.createElement('article');
      card.className = 'card news-card';
      card.dataset.category = cat;
      card.dataset.serverPostId = p.id;
      card.innerHTML = `
        <span style="font-size: 0.8rem; color: var(--primary-dark); font-weight: 700;">${catLabels[cat] || 'MỚI ĐĂNG'} • ${p.date}</span>
        <h3 style="margin-top: 6px;">${p.title}</h3>
        <div class="server-post-body" style="margin-bottom: 10px; font-size: 0.92rem; color: var(--text-muted);">${p.htmlContent || p.content || ''}</div>
        <div style="font-size: 0.8rem; color: var(--text-muted);">Đăng bởi: ${p.author || 'Quản trị viên'}</div>
      `;
      newsGrid.prepend(card);
    });
    const activeNewsBtn = document.querySelector('.filter-btn[data-filter].active');
    if (activeNewsBtn) activeNewsBtn.click();
    return;
  }

  if (currentTarget === 'van-ban' || currentTarget === 'lich-lam-viec') {
    const docBody = document.querySelector('table.data-table tbody');
    if (!docBody) return;
    matched.forEach((p) => {
      const tr = document.createElement('tr');
      tr.dataset.serverPostId = p.id;
      const attachHtml = (Array.isArray(p.attachments) && p.attachments.length)
        ? `<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">${p.attachments.map(a => `<a href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:4px 10px;border-radius:5px;font-size:0.84rem;font-weight:600;">📎 Tải tệp: ${a.name}</a>`).join('')}</div>`
        : '';
      if (currentTarget === 'lich-lam-viec') {
        const morning = (p.morningText || p.htmlContent || p.content || '').replace(/\n/g, '<br>');
        const afternoon = (p.afternoonText || '').replace(/\n/g, '<br>');
        tr.innerHTML = `
          <td><strong class="doc-title-cell">${p.title}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${p.date}</div></td>
          <td><div class="server-post-body server-post-morning">${morning}</div>${attachHtml}</td>
          <td><div class="server-post-afternoon">${afternoon || '<span style="color:var(--text-muted);">—</span>'}</div></td>
        `;
      } else {
        tr.innerHTML = `
          <td><strong>${p.docCode || 'MỚI'}</strong></td>
          <td>${p.date}</td>
          <td><strong class="doc-title-cell">${p.title}</strong><div class="server-post-body">${p.htmlContent || p.content || ''}</div>${attachHtml}</td>
          <td>${p.docIssuer || (window.__cachedSettings && window.__cachedSettings.schoolName) || 'Nhà trường'}</td>
        `;
      }
      docBody.prepend(tr);
    });
    return;
  }

  if (currentTarget === 'albums' || currentTarget === 'videos') {
    const grid = document.getElementById('mediaListGrid') || document.querySelector('main .container.grid-3');
    if (!grid) return;
    matched.forEach((p) => {
      if (p.subTab) return;
      const card = document.createElement('article');
      card.className = 'media-card';
      card.dataset.mediaCat = p.mediaCategory || 'khac';
      card.dataset.serverPostId = p.id;
      const firstImgMatch = (p.htmlContent || '').match(/<img[^>]+src=["']([^"']+)["']/i);
      const thumbHtml = (currentTarget === 'albums' && firstImgMatch)
        ? `<div class="media-thumb" style="padding:0;overflow:hidden;"><img src="${firstImgMatch[1]}" alt="${p.title}" style="width:100%;height:100%;object-fit:cover;"></div>`
        : `<div class="media-thumb">${currentTarget === 'videos' ? '▶️' : '📸'}</div>`;
      card.innerHTML = `
        ${thumbHtml}
        <div class="media-body">
          <h3>${p.title}</h3>
          <div class="server-post-body" style="margin-top:6px;">${p.htmlContent || p.content || ''}</div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">${p.date} • ${p.author || ''}</div>
        </div>
      `;
      card.querySelectorAll('.server-post-body img').forEach((im) => {
        im.style.maxWidth = '100%';
        im.style.borderRadius = '6px';
        im.style.cursor = 'pointer';
        im.onclick = () => window.open(im.src, '_blank');
      });
      grid.prepend(card);
    });
    const mBtns = document.querySelectorAll('[data-media-tab]');
    const applyMediaTab = (tab) => {
      mBtns.forEach(b => b.classList.toggle('active', b.dataset.mediaTab === tab));
      grid.querySelectorAll('.media-card').forEach(c => {
        c.style.display = (tab === 'all' || c.dataset.mediaCat === tab) ? '' : 'none';
      });
    };
    mBtns.forEach(b => b.addEventListener('click', () => applyMediaTab(b.dataset.mediaTab)));
    const qMTab = new URLSearchParams(window.location.search).get('tab');
    if (qMTab && ['chuyen-mon', 'doan-doi', 'dang', 'khac'].includes(qMTab)) applyMediaTab(qMTab);
    return;
  }

  if (currentTarget === 'tai-nguyen') {
    const taiLieuGrid = document.getElementById('taiLieuGrid');
    const baiGiangGrid = document.getElementById('baiGiangGrid');
    const groupLabels = { 'on-tap': 'Tài liệu ôn tập', 'skkn': 'Tài liệu SKKN', 'ai': 'Tài liệu AI', 'bai-giang': 'Bài giảng E-Learning' };
    matched.forEach((p) => {
      const attachHtml = (Array.isArray(p.attachments) && p.attachments.length)
        ? `<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">${p.attachments.map(a => `<a href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:4px 10px;border-radius:5px;font-size:0.84rem;font-weight:600;">📎 Tải tệp: ${a.name}</a>`).join('')}</div>`
        : '';
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.serverPostId = p.id;
      const badgeText = p.resGroup === 'bai-giang'
        ? `Bài giảng E-Learning${p.resGrade ? ' • ' + p.resGrade : ''}`
        : (groupLabels[p.resGroup] || 'Tài liệu');
      card.innerHTML = `
        <span style="display:inline-block;background:var(--primary);color:#fff;font-size:0.74rem;font-weight:700;padding:2px 8px;border-radius:4px;margin-bottom:6px;">${badgeText}</span>
        <h3 style="color: var(--primary-dark); margin-bottom: 6px;">${p.title}</h3>
        <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 8px;">📅 ${p.date} • ${p.author || 'Giáo viên'}</div>
        <div class="server-post-body">${p.htmlContent || p.content || ''}</div>
        ${attachHtml}
      `;
      if (p.resGroup === 'bai-giang' && baiGiangGrid) {
        card.dataset.resGrade = p.resGrade || 'all';
        baiGiangGrid.prepend(card);
      } else if (taiLieuGrid) {
        card.dataset.resGroup = p.resGroup || 'on-tap';
        taiLieuGrid.prepend(card);
      }
    });
    return;
  }

  // Giới thiệu, Lịch làm việc, Liên hệ
  const regularMatched = matched.filter(p => !p.subTab);
  if (!regularMatched.length) return;
  const mainContainer = document.querySelector('main .container');
  if (!mainContainer) return;
  const wrap = document.createElement('div');
  wrap.style.marginBottom = '22px';
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.gap = '16px';
  regularMatched.forEach((p) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.serverPostId = p.id;
    const attachHtml = (Array.isArray(p.attachments) && p.attachments.length)
      ? `<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">${p.attachments.map(a => `<a href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:4px 10px;border-radius:5px;font-size:0.84rem;font-weight:600;">📎 Tải tệp: ${a.name}</a>`).join('')}</div>`
      : '';
    card.innerHTML = `
      <h3 style="color: var(--primary-dark); margin-bottom: 6px;">${p.title}</h3>
      <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 10px;">📅 ${p.date} • Đăng bởi: ${p.author || 'Quản trị viên'}</div>
      <div class="server-post-body">${p.htmlContent || p.content || ''}</div>
      ${attachHtml}
    `;
    wrap.appendChild(card);
  });
  const fBarMain = mainContainer.querySelector('.filter-bar');
  if (fBarMain && fBarMain.nextSibling) mainContainer.insertBefore(wrap, fBarMain.nextSibling);
  else mainContainer.prepend(wrap);
}

function initAdminManager() {
  const form = document.getElementById('adminPostForm');
  const listEl = document.getElementById('adminPostList');
  const clearBtn = document.getElementById('clearPostsBtn');
  const successBox = document.getElementById('adminSuccess');
  if (!form || !listEl) return;

  const renderList = () => {
    const posts = getStoredPosts();
    if (!posts.length) {
      listEl.innerHTML = '<p style="color: var(--text-muted); font-size: 0.9rem;">Chưa có bài viết nào được đăng từ trình duyệt.</p>';
      return;
    }
    listEl.innerHTML = posts
      .map(
        (p) => `
      <div style="padding:10px 12px;border:1px solid var(--border-light);border-radius:8px;background:var(--bg-muted);">
        <strong style="color:var(--primary-dark);">${p.title}</strong>
        <div style="font-size:0.8rem;color:var(--text-muted);">Mục: ${p.target} • ${p.date}${p.fileName ? ' • 📎 ' + p.fileName : ''}</div>
      </div>`
      )
      .join('');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const imgFile = document.getElementById('postImage').files[0];
    const docFile = document.getElementById('postFile').files[0];
    const imageData = await readFileAsDataUrl(imgFile);
    const fileData = await readFileAsDataUrl(docFile);

    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

    const posts = getStoredPosts();
    posts.unshift({
      target: document.getElementById('postTarget').value,
      category: document.getElementById('postCategory').value,
      title: document.getElementById('postTitle').value.trim(),
      content: document.getElementById('postContent').value.trim(),
      imageData,
      fileName: docFile ? docFile.name : null,
      fileData,
      date: dateStr
    });
    saveStoredPosts(posts);
    form.reset();
    successBox.style.display = 'block';
    renderList();
  });

  clearBtn?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    renderList();
  });

  renderList();
}


function initPortalSlider() {
  const track = document.getElementById('sliderTrack');
  const dotsWrap = document.getElementById('sliderDots');
  const prevBtn = document.getElementById('sliderPrev');
  const nextBtn = document.getElementById('sliderNext');
  if (!track || !dotsWrap) return;

  const slides = track.querySelectorAll('.slide-item');
  if (!slides.length) return;

  dotsWrap.innerHTML = '';
  if (window.__portalSliderTimer) clearInterval(window.__portalSliderTimer);
  let current = 0;

  slides.forEach((_, idx) => {
    const dot = document.createElement('button');
    dot.className = 'slider-dot' + (idx === 0 ? ' active' : '');
    dot.setAttribute('aria-label', `Ảnh ${idx + 1}`);
    dot.addEventListener('click', () => { goTo(idx); resetAuto(); });
    dotsWrap.appendChild(dot);
  });

  const dots = dotsWrap.querySelectorAll('.slider-dot');

  function goTo(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function startAuto() {
    window.__portalSliderTimer = setInterval(() => goTo(current + 1), 4500);
  }

  function resetAuto() {
    clearInterval(window.__portalSliderTimer);
    startAuto();
  }

  if (prevBtn) prevBtn.onclick = () => { goTo(current - 1); resetAuto(); };
  if (nextBtn) nextBtn.onclick = () => { goTo(current + 1); resetAuto(); };

  goTo(0);
  startAuto();
}


function initVisitorStats() {
  const totalEl = document.getElementById('statTotal');
  const todayEl = document.getElementById('statToday');
  const onlineEl = document.getElementById('statOnline');
  if (!totalEl || !todayEl) return;

  const baseTotal = 128954;
  const baseToday = 246;
  const visits = parseInt(localStorage.getItem('binh_lieu_visits') || '0', 10) + 1;
  localStorage.setItem('binh_lieu_visits', String(visits));

  const formatNum = (n) => n.toLocaleString('vi-VN');
  totalEl.textContent = formatNum(baseTotal + visits);
  todayEl.textContent = formatNum(baseToday + visits);
  if (onlineEl) {
    onlineEl.textContent = String(15 + (visits % 8));
  }
}


/* Tự động áp dụng cấu hình từ /api/settings (Bản 3 CMS Pro) */
(async function applyLiveCmsSettings() {
  try {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    if (!res.ok) return;
    const s = await res.json();
    if (s.primaryColor) {
      document.documentElement.style.setProperty('--primary', s.primaryColor);
      document.documentElement.style.setProperty('--primary-dark', s.primaryColor);
    }
    if (s.fontFamily) {
      document.body.style.fontFamily = s.fontFamily;
      document.documentElement.style.fontFamily = s.fontFamily;
    }
    if (s.textColor) {
      document.documentElement.style.setProperty('--text-main', s.textColor);
      document.documentElement.style.setProperty('--text-muted', s.textColor);
      document.body.style.color = s.textColor;
    }
    if (s.schoolNameColor) {
      document.documentElement.style.setProperty('--name-color', s.schoolNameColor);
    }
    if (s.sloganColor) {
      document.documentElement.style.setProperty('--slogan-color', s.sloganColor);
    }
    if (s.bgBodyColor) {
      document.documentElement.style.setProperty('--bg-body', s.bgBodyColor);
      document.body.style.backgroundColor = s.bgBodyColor;
    }
    if (s.bgCardColor) {
      document.documentElement.style.setProperty('--bg-white', s.bgCardColor);
    }
    if (s.hoverBgColor) {
      document.documentElement.style.setProperty('--hover-bg', s.hoverBgColor);
    }
    if (s.hoverTextColor) {
      document.documentElement.style.setProperty('--hover-color', s.hoverTextColor);
    }
    const hpb = s.hoverPanelBorder || 'glow';
    if (hpb === 'none') {
      document.documentElement.style.setProperty('--panel-hover-border', 'var(--border-light)');
      document.documentElement.style.setProperty('--panel-hover-ring', '0 4px 14px rgba(0, 0, 0, 0.06)');
    } else if (hpb === 'solid-1') {
      document.documentElement.style.setProperty('--panel-hover-border', 'var(--hover-color, #d97706)');
      document.documentElement.style.setProperty('--panel-hover-ring', '0 0 0 1px var(--hover-color, #d97706), 0 4px 14px rgba(0, 0, 0, 0.08)');
    } else if (hpb === 'solid-3') {
      document.documentElement.style.setProperty('--panel-hover-border', 'var(--hover-color, #d97706)');
      document.documentElement.style.setProperty('--panel-hover-ring', '0 0 0 3px var(--hover-color, #d97706), 0 6px 18px rgba(0, 0, 0, 0.12)');
    } else {
      document.documentElement.style.setProperty('--panel-hover-border', 'var(--hover-color, #d97706)');
      document.documentElement.style.setProperty('--panel-hover-ring', '0 0 0 2px var(--hover-color, #d97706), 0 6px 18px rgba(0, 0, 0, 0.1)');
    }
    const bannerEl = document.querySelector('.school-banner');
    if (bannerEl) {
      bannerEl.classList.remove('layout-style-1', 'layout-style-2', 'layout-style-3', 'layout-style-4', 'order-normal', 'order-reverse', 'order-logo-top-left', 'order-logo-top-right', 'order-logo-top-center', 'order-all-center');
      const layout = s.bannerLayout || 'style-1';
      bannerEl.classList.add('layout-' + layout);
      const photoWrapEl = bannerEl.querySelector('.banner-photo-wrap');
      if (photoWrapEl) {
        photoWrapEl.classList.remove('divider-curve-right', 'divider-curve-left', 'divider-diagonal', 'divider-vertical-split', 'divider-circle-inset', 'divider-both-grid', 'divider-wave-soft', 'divider-hex-split');
        photoWrapEl.classList.add('divider-' + (s.bannerDivider || 'curve-right'));
        const divCol = s.bannerDividerColor || '#ffffff';
        const divSty = s.bannerDividerStyle || 'solid';
        const arcPath = photoWrapEl.querySelector('.banner-arc-svg > path');
        if (arcPath) {
          const solidD = 'M 17 0 Q 218 64 252 152 L 243 152 Q 207 67 13 0 Z';
          const lineD = 'M 15 0 Q 213 65 248 152';
          if (divSty === 'dashed') {
            arcPath.setAttribute('d', lineD);
            arcPath.setAttribute('stroke', divCol);
            arcPath.setAttribute('stroke-dasharray', '10 6');
            arcPath.setAttribute('stroke-width', '5');
            arcPath.setAttribute('fill', 'none');
          } else if (divSty === 'dotted') {
            arcPath.setAttribute('d', lineD);
            arcPath.setAttribute('stroke', divCol);
            arcPath.setAttribute('stroke-dasharray', '2 7');
            arcPath.setAttribute('stroke-linecap', 'round');
            arcPath.setAttribute('stroke-width', '5');
            arcPath.setAttribute('fill', 'none');
          } else {
            arcPath.setAttribute('d', solidD);
            arcPath.setAttribute('fill', divSty === 'none' ? 'transparent' : divCol);
            arcPath.removeAttribute('stroke');
            arcPath.removeAttribute('stroke-dasharray');
            arcPath.removeAttribute('stroke-width');
            arcPath.removeAttribute('stroke-linecap');
          }
        }
        photoWrapEl.style.setProperty('--div-border-color', divCol);
        photoWrapEl.style.setProperty('--div-border-style', divSty === 'none' ? 'none' : (divSty === 'glow' ? 'solid' : divSty));
        photoWrapEl.classList.toggle('divider-glow', divSty === 'glow');
        photoWrapEl.classList.toggle('divider-no-border', divSty === 'none');
      }
      if (layout === 'style-4' && s.fullBannerUrl) {
        let fullImg = bannerEl.querySelector('.full-banner-img');
        if (!fullImg) {
          fullImg = document.createElement('img');
          fullImg.className = 'full-banner-img';
          fullImg.alt = s.schoolName || 'Banner nhà trường';
          bannerEl.prepend(fullImg);
        }
        fullImg.src = s.fullBannerUrl;
        const fb = s.fullBannerConfig || {};
        bannerEl.classList.add('order-' + (fb.order || 'normal'));
        const h = Number(fb.height) || 160;
        bannerEl.style.minHeight = h + 'px';
        fullImg.style.height = '100%';
        fullImg.style.objectFit = fb.fit === '100% 100%' ? 'fill' : (fb.fit || 'cover');
        fullImg.style.objectPosition = fb.pos || 'center center';
        const inner = bannerEl.querySelector('.banner-inner');
        const logoLink = bannerEl.querySelector('.banner-logo-link');
        const centerBox = bannerEl.querySelector('.banner-center');
        const photoWrap = bannerEl.querySelector('.banner-photo-wrap');
        if (inner) inner.style.minHeight = h + 'px';
        if (logoLink) {
          logoLink.style.display = fb.showLogo ? 'flex' : 'none';
          const lImg = logoLink.querySelector('img');
          if (lImg && fb.logoSize) { lImg.style.width = fb.logoSize + 'px'; lImg.style.height = fb.logoSize + 'px'; }
        }
        if (centerBox) {
          centerBox.style.display = fb.showText ? 'block' : 'none';
          centerBox.style.textAlign = fb.textAlign || 'center';
          const sn = centerBox.querySelector('.school-name');
          const sl = centerBox.querySelector('.banner-slogan');
          if (sn && fb.titleSize) sn.style.fontSize = fb.titleSize + 'px';
          if (sl && fb.sloganSize) sl.style.fontSize = fb.sloganSize + 'px';
        }
        if (photoWrap) {
          const pm = fb.photoMode || 'none';
          photoWrap.style.display = pm === 'none' ? 'none' : 'flex';
          if (fb.photoW) { photoWrap.style.width = fb.photoW + 'px'; photoWrap.style.flex = '0 0 ' + fb.photoW + 'px'; }
          if (fb.photoH) photoWrap.style.height = fb.photoH + 'px';
          const stP = photoWrap.querySelector('.banner-static-photo');
          const dyP = photoWrap.querySelector('.banner-dynamic-photos');
          if (pm === 'both') {
            photoWrap.classList.add('both-mode');
            if (stP) { stP.style.display = 'block'; stP.style.width = ''; }
            if (dyP) { dyP.style.display = 'block'; dyP.style.width = ''; }
          } else {
            photoWrap.classList.remove('both-mode');
            if (stP) { stP.style.display = pm === 'static' ? 'block' : 'none'; if (pm === 'static') stP.style.width = '100%'; }
            if (dyP) { dyP.style.display = pm === 'dynamic' ? 'block' : 'none'; if (pm === 'dynamic') dyP.style.width = '100%'; }
          }
        }
        if (fb.freeMode && fb.freePositions && inner) {
          inner.style.position = 'relative';
          const fp = fb.freePositions;
          if (logoLink && fp.logo) { logoLink.style.position = 'absolute'; logoLink.style.left = fp.logo.x + 'px'; logoLink.style.top = fp.logo.y + 'px'; logoLink.style.zIndex = '5'; }
          if (centerBox && fp.text) { centerBox.style.position = 'absolute'; centerBox.style.left = fp.text.x + 'px'; centerBox.style.top = fp.text.y + 'px'; centerBox.style.zIndex = '4'; }
          if (photoWrap && fp.photo) { photoWrap.style.position = 'absolute'; photoWrap.style.left = fp.photo.x + 'px'; photoWrap.style.top = fp.photo.y + 'px'; photoWrap.style.zIndex = '3'; }
        }
      }
      // Áp dụng vị trí & kích thước kéo thả tự do cho mọi kiểu banner (1, 2, 3, 4)
      const fbFree = s.fullBannerConfig || {};
      if (fbFree.freeMode) {
        const innerAny = bannerEl.querySelector('.banner-inner');
        const logoAny = bannerEl.querySelector('.banner-logo-link');
        const textAny = bannerEl.querySelector('.banner-center');
        const photoAny = bannerEl.querySelector('.banner-photo-wrap');
        if (innerAny) innerAny.style.position = 'relative';
        if (fbFree.freePositions) {
          const fp = fbFree.freePositions;
          if (logoAny && fp.logo) { logoAny.style.position = 'absolute'; logoAny.style.left = fp.logo.x + 'px'; logoAny.style.top = fp.logo.y + 'px'; logoAny.style.zIndex = '5'; }
          if (textAny && fp.text) { textAny.style.position = 'absolute'; textAny.style.left = fp.text.x + 'px'; textAny.style.top = fp.text.y + 'px'; textAny.style.zIndex = '4'; }
          if (photoAny && fp.photo) { photoAny.style.position = 'absolute'; photoAny.style.left = fp.photo.x + 'px'; photoAny.style.top = fp.photo.y + 'px'; photoAny.style.zIndex = '3'; }
        }
        if (logoAny && fbFree.logoSize) {
          const lImg = logoAny.querySelector('img');
          if (lImg) { lImg.style.width = fbFree.logoSize + 'px'; lImg.style.height = fbFree.logoSize + 'px'; }
        }
        if (textAny) {
          if (fbFree.textW) textAny.style.width = fbFree.textW + 'px';
          const sn = textAny.querySelector('.school-name');
          if (sn && fbFree.titleSize) sn.style.fontSize = fbFree.titleSize + 'px';
        }
        if (photoAny && (fbFree.photoW || fbFree.photoH)) {
          if (fbFree.photoW) { photoAny.style.width = fbFree.photoW + 'px'; photoAny.style.flex = 'none'; }
          if (fbFree.photoH) photoAny.style.height = fbFree.photoH + 'px';
        }
      }
      if (fbFree.hideLogo && bannerEl.querySelector('.banner-logo-link')) bannerEl.querySelector('.banner-logo-link').style.display = 'none';
      if (fbFree.hideText && bannerEl.querySelector('.banner-center')) bannerEl.querySelector('.banner-center').style.display = 'none';
      if (fbFree.hidePhoto && bannerEl.querySelector('.banner-photo-wrap')) bannerEl.querySelector('.banner-photo-wrap').style.display = 'none';
      const innerCustom = bannerEl.querySelector('.banner-inner');
      if (innerCustom) {
        innerCustom.querySelectorAll('.banner-custom-item').forEach(n => n.remove());
        if (Array.isArray(fbFree.customItems) && fbFree.customItems.length) {
          innerCustom.style.position = 'relative';
          fbFree.customItems.forEach((ci) => {
            const box = document.createElement('div');
            box.className = 'banner-custom-item';
            box.dataset.cid = ci.id;
            box.dataset.ctype = ci.type;
            box.style.cssText = `position:absolute;left:${ci.x || 20}px;top:${ci.y || 20}px;z-index:8;${ci.w ? 'width:' + ci.w + 'px;' : ''}${ci.h ? 'height:' + ci.h + 'px;' : ''}`;
            if (ci.type === 'img') {
              const im = document.createElement('img');
              im.src = ci.content;
              im.alt = 'Ảnh thêm trên banner';
              im.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;border-radius:6px;';
              box.appendChild(im);
            } else {
              box.style.color = ci.color || '#ffffff';
              box.style.fontSize = (ci.fontSize || 18) + 'px';
              box.style.fontWeight = '700';
              box.style.textShadow = '0 2px 6px rgba(0,0,0,0.45)';
              const sp = document.createElement('span');
              sp.className = 'banner-custom-text';
              sp.textContent = ci.content;
              box.appendChild(sp);
            }
            innerCustom.appendChild(box);
          });
        }
      }
    }
    const nameEl = document.querySelector('.banner-center .school-name');
    if (nameEl) {
      if (s.schoolName) nameEl.textContent = s.schoolName;
      if (s.schoolNameColor) nameEl.style.color = s.schoolNameColor;
      nameEl.style.fontFamily = s.schoolNameFont || '';
      nameEl.classList.remove('text-effect-3d', 'text-effect-3d-gold', 'text-effect-outline', 'text-effect-shadow', 'text-effect-neon');
      if (s.schoolNameEffect) nameEl.classList.add('text-effect-' + s.schoolNameEffect);
      const customSz = Number(s.schoolNameSize) || 0;
      if (customSz > 0) {
        nameEl.style.fontSize = customSz + 'px';
        nameEl.style.whiteSpace = '';
      } else if (s.schoolNameAutoFit !== false) {
        nameEl.style.fontSize = '';
        nameEl.style.whiteSpace = 'nowrap';
        const boxW = (nameEl.parentElement && nameEl.parentElement.clientWidth) ? nameEl.parentElement.clientWidth - 16 : 0;
        if (boxW > 120 && nameEl.scrollWidth > boxW) {
          let fs = parseFloat(getComputedStyle(nameEl).fontSize) || 32;
          while (fs > 17 && nameEl.scrollWidth > boxW) {
            fs -= 1;
            nameEl.style.fontSize = fs + 'px';
          }
          if (nameEl.scrollWidth > boxW) nameEl.style.whiteSpace = '';
        }
      } else {
        nameEl.style.fontSize = '';
        nameEl.style.whiteSpace = '';
      }
    }
    if (s.schoolName) {
      document.title = document.title.replace(/Trường TH và THCS Bình Liêu/gi, s.schoolName);
    }
    const sloganEl = document.querySelector('.banner-slogan');
    if (sloganEl) {
      const c1 = s.sloganColor || '#b45309';
      const c2 = s.slogan2Color || c1;
      const f1 = s.sloganFont || '';
      const f2 = s.slogan2Font || f1;
      if (s.slogan1 || s.slogan2) {
        sloganEl.innerHTML = `<span style="color:${c1};${f1 ? 'font-family:' + f1 + ';' : ''}">${s.slogan1 || ''}</span><br><span style="color:${c2};${f2 ? 'font-family:' + f2 + ';' : ''}">${s.slogan2 || ''}</span>`;
      }
      sloganEl.style.fontFamily = '';
      const sSz = Number(s.sloganSize) || 0;
      sloganEl.style.fontSize = sSz > 0 ? (sSz + 'px') : '';
      sloganEl.classList.remove('text-effect-3d', 'text-effect-outline', 'text-effect-shadow', 'text-effect-italic');
      if (s.sloganEffect) sloganEl.classList.add('text-effect-' + s.sloganEffect);
    }
    const addrEl = document.querySelector('.banner-address');
    if (addrEl && (s.address || s.phone)) {
      addrEl.innerHTML = `📍 ${s.address || ''} &nbsp;•&nbsp; 📞 ĐT: ${s.phone || ''}`;
    }
    document.querySelectorAll('.top-marquee-item').forEach((item) => {
      const spans = item.querySelectorAll('span');
      if (spans[0] && s.schoolName) spans[0].textContent = `🏫 ${s.schoolName} — ${s.slogan1 || ''} • ${s.slogan2 || ''}`;
      if (spans[1] && s.address) spans[1].textContent = `📍 ${s.address}`;
      if (spans[2] && s.phone) spans[2].textContent = `📞 Hotline: ${s.phone}`;
      if (spans[3] && s.email) spans[3].textContent = `✉️ ${s.email}`;
    });
    document.querySelectorAll('.site-footer .footer-title').forEach((el) => {
      if (s.schoolName && /Trường TH và THCS Bình Liêu/i.test(el.textContent)) {
        el.textContent = el.textContent.replace(/Trường TH và THCS Bình Liêu/gi, s.schoolName);
      }
    });
    document.querySelectorAll('.site-footer p, .footer-bottom').forEach((p) => {
      if (p.textContent.startsWith('Điện thoại:') && s.phone) p.textContent = `Điện thoại: ${s.phone}`;
      if (p.textContent.startsWith('Địa chỉ:') && s.address) p.textContent = `Địa chỉ: ${s.address}`;
      if (s.schoolName && /Trường TH và THCS Bình Liêu/i.test(p.textContent)) {
        p.textContent = p.textContent.replace(/Trường TH và THCS Bình Liêu/gi, s.schoolName);
      }
    });
    const logoEl = document.querySelector('.school-logo-img');
    if (logoEl && s.logoUrl) logoEl.src = s.logoUrl;
    const staticEl = document.querySelector('.banner-static-photo img');
    if (staticEl && s.bannerStaticUrl) staticEl.src = s.bannerStaticUrl;
    const dynWrap = document.querySelector('.banner-dynamic-photos');
    if (dynWrap && Array.isArray(s.bannerDynamicUrls) && s.bannerDynamicUrls.length) {
      dynWrap.innerHTML = s.bannerDynamicUrls.map((u, i) => `<img src="${u}" alt="Hoạt động ${i + 1}" class="${i === 0 ? 'active' : ''}">`).join('');
    }
    startBannerDynamicSlider();
    const heroTrack = document.getElementById('sliderTrack');
    if (heroTrack && Array.isArray(s.heroSlides) && s.heroSlides.length) {
      const fixSchoolTxt = (str) => (s.schoolName && str) ? str.replace(/Trường TH và THCS Bình Liêu/gi, s.schoolName) : (str || '');
      heroTrack.innerHTML = s.heroSlides.map(sl => `
        <div class="slide-item">
          <img src="${sl.img}" alt="${fixSchoolTxt(sl.title).replace(/"/g, '&quot;')}">
          <div class="slide-caption">
            <h3>${fixSchoolTxt(sl.title)}</h3>
            <p>${fixSchoolTxt(sl.desc)}</p>
          </div>
        </div>
      `).join('');
      initPortalSlider();
    }
    const welcomeEl = document.querySelector('.welcome-marquee');
    if (welcomeEl) {
      if (s.welcomeText) {
        welcomeEl.textContent = (s.schoolName && /Trường TH và THCS Bình Liêu/i.test(s.welcomeText))
          ? s.welcomeText.replace(/Trường TH và THCS Bình Liêu/gi, s.schoolName.toUpperCase())
          : s.welcomeText;
      } else if (s.schoolName) {
        welcomeEl.textContent = `CHÀO MỪNG BẠN ĐẾN VỚI CỔNG THÔNG TIN ĐIỆN TỬ ${s.schoolName.toUpperCase()}`;
      }
      if (s.welcomeColor) welcomeEl.style.color = s.welcomeColor;
      welcomeEl.style.fontFamily = s.welcomeFont || '';
    }
    if (s.navItems && Array.isArray(s.navItems) && s.navItems.length) {
      const navMenu = document.querySelector('.nav-menu');
      if (navMenu) {
        const curPage = window.location.pathname.split('/').pop() || 'index.html';
        const dropdownByHref = {};
        navMenu.querySelectorAll('.nav-item').forEach((ni) => {
          const a = ni.querySelector('a.nav-link');
          const dd = ni.querySelector('.dropdown-menu');
          if (a && dd) dropdownByHref[a.getAttribute('href')] = dd.outerHTML;
        });
        navMenu.innerHTML = s.navItems.map((it) => {
          let ddHtml = dropdownByHref[it.href] || '';
          if (Array.isArray(it.children) && it.children.length > 0) {
            ddHtml = `<div class="dropdown-menu">${it.children.map(ch => `<a href="${ch.href}">${ch.label}</a>`).join('')}</div>`;
          }
          const isFb = /facebook/i.test(it.label) || /facebook\.com/i.test(it.href);
          const isAct = it.href === curPage || (curPage === '' && it.href === 'index.html');
          const styleStr = `${it.font ? 'font-family:' + it.font + ';' : ''}${it.textColor ? 'color:' + it.textColor + ';' : ''}${it.useCustomBg && it.bgColor ? 'background:' + it.bgColor + ';' : ''}`;
          const arrow = ddHtml && !it.label.includes('▾') ? ' ▾' : '';
          const targetAttr = /^https?:\/\//i.test(it.href) ? ' target="_blank" rel="noopener"' : '';
          return `<div class="nav-item"><a href="${it.href}" class="nav-link${isAct ? ' active' : ''}${isFb ? ' nav-facebook-link' : ''}"${targetAttr} style="${styleStr}">${it.label}${arrow}</a>${ddHtml}</div>`;
        }).join('');
      }
    }
    const showAdmissions = s.enableAdmissions === true;
    const navMenuEl = document.querySelector('.nav-menu');
    if (showAdmissions && navMenuEl && !navMenuEl.querySelector('a[href="tuyen-sinh.html"]')) {
      const curPg = window.location.pathname.split('/').pop() || 'index.html';
      const ni = document.createElement('div');
      ni.className = 'nav-item';
      ni.innerHTML = `<a href="tuyen-sinh.html" class="nav-link${curPg === 'tuyen-sinh.html' ? ' active' : ''}">Tuyển sinh</a>`;
      navMenuEl.appendChild(ni);
    }
    document.querySelectorAll('a[href="tuyen-sinh.html"]').forEach((a) => {
      const box = a.closest('.nav-item, .quick-menu-item, li') || a;
      box.style.display = showAdmissions ? '' : 'none';
    });
    if (s.customSubTabs || s.subTabOverrides) {
      document.querySelectorAll('.nav-menu .nav-item').forEach((ni) => {
        const mainA = ni.querySelector('a.nav-link');
        if (!mainA) return;
        const pageHref = (mainA.getAttribute('href') || '').split('?')[0];
        const dd = ni.querySelector('.dropdown-menu');
        const ovMap = (s.subTabOverrides && s.subTabOverrides[pageHref]) || {};
        if (dd) {
          dd.querySelectorAll('a').forEach((a) => {
            const tabKey = new URLSearchParams((a.getAttribute('href') || '').split('?')[1] || '').get('tab') || '';
            if (tabKey && ovMap[tabKey]) {
              if (ovMap[tabKey].deleted) a.remove();
              else if (ovMap[tabKey].label) a.textContent = ovMap[tabKey].label;
            }
          });
        }
        const extraSubs = (s.customSubTabs && s.customSubTabs[pageHref]) || [];
        if (extraSubs.length) {
          let targetDd = dd;
          if (!targetDd) {
            targetDd = document.createElement('div');
            targetDd.className = 'dropdown-menu';
            ni.appendChild(targetDd);
            if (!mainA.textContent.includes('▾')) mainA.textContent += ' ▾';
          }
          extraSubs.forEach((ct) => {
            if (!targetDd.querySelector(`a[href="${pageHref}?tab=${ct.id}"]`)) {
              const a = document.createElement('a');
              a.href = `${pageHref}?tab=${ct.id}`;
              a.textContent = ct.label;
              targetDd.appendChild(a);
            }
          });
        }
      });
    }
    window.__cachedSettings = s;
    window.applyPanelHeaderSettings = function (cfgSettings) {
      if (cfgSettings.panelHeaderTextColor) {
        document.querySelectorAll('.panel-header').forEach((ph) => { ph.style.color = cfgSettings.panelHeaderTextColor; });
      }
      if (cfgSettings.panelTitles) {
        const pt = cfgSettings.panelTitles;
        const mapRules = [
          [/TRA CỨU NHANH/i, pt.quick],
          [/Tin mới nhất/i, pt.news],
          [/THỐNG KÊ TRUY CẬP/i, pt.stats],
          [/Tin nổi bật/i, pt.featured],
          [/Cập nhật 24h/i, pt.h24],
          [/Hoạt động nhà trường/i, pt.activities],
          [/THÔNG TIN THÔNG BÁO/i, pt.notice],
          [/Văn bản mới/i, pt.docs],
          [/Videos & Albums/i, pt.media],
          [/BẢN ĐỒ VỊ TRÍ/i, pt.map]
        ];
        document.querySelectorAll('.panel-header').forEach((ph) => {
          const txt = ph.textContent || '';
          for (const [rx, cfg] of mapRules) {
            if (cfg && rx.test(txt)) {
              if (typeof cfg === 'string') {
                ph.textContent = cfg;
              } else {
                if (cfg.text) ph.textContent = cfg.text;
                if (cfg.font) ph.style.fontFamily = cfg.font;
                if (cfg.useCustomColor && cfg.textColor) ph.style.color = cfg.textColor;
                if (cfg.useCustomBg && cfg.bgColor) ph.style.background = cfg.bgColor;
                const panel = ph.closest('.panel');
                if (panel) {
                  panel.style.display = cfg.hidden ? 'none' : '';
                  const pBody = panel.querySelector('.panel-body') || panel;
                  if (cfg.bodyFont) panel.style.fontFamily = cfg.bodyFont;
                  if (cfg.useBodyBg && cfg.bodyBg) {
                    panel.style.background = cfg.bodyBg;
                    if (pBody !== panel) pBody.style.background = cfg.bodyBg;
                  }
                  if (cfg.useBorder && cfg.borderColor) panel.style.borderColor = cfg.borderColor;
                  if (cfg.useBodyColor && cfg.bodyColor) {
                    pBody.style.color = cfg.bodyColor;
                    pBody.querySelectorAll('a, p, span, div, h3, h4, li').forEach((el) => {
                      if (!el.classList.contains('btn')) el.style.color = cfg.bodyColor;
                    });
                  }
                }
              }
              break;
            }
          }
        });
      }
      if (Array.isArray(cfgSettings.customHomeBoxes) && cfgSettings.customHomeBoxes.length) {
        document.querySelectorAll('.custom-home-box').forEach(x => x.remove());
        cfgSettings.customHomeBoxes.forEach((b) => {
          const colEl = document.querySelector('.portal-' + (b.col || 'right'));
          if (!colEl) return;
          const p = document.createElement('div');
          p.className = 'panel custom-home-box';
          if (b.font) p.style.fontFamily = b.font;
          if (b.bodyBg) p.style.background = b.bodyBg;
          p.innerHTML = `
            <div class="panel-header" style="background:${b.headerBg || '#5b9e22'};color:${b.titleColor || '#ffffff'};${b.font ? 'font-family:' + b.font + ';' : ''}">${b.title}</div>
            <div class="panel-body" style="color:${b.textColor || '#0f172a'};font-size:0.9rem;">${(b.body || '').replace(/\n/g, '<br>')}</div>
          `;
          colEl.appendChild(p);
        });
      }
    };
    window.applyPanelHeaderSettings(s);
    if (s.extraStyles) {
      const ex = s.extraStyles;
      const topBar = document.querySelector('.top-marquee-bar');
      if (topBar) {
        if (ex.topBarFont) topBar.style.fontFamily = ex.topBarFont;
        if (ex.topBarUseBg && ex.topBarBg) topBar.style.background = ex.topBarBg;
        if (ex.topBarUseTc && ex.topBarTc) {
          topBar.style.color = ex.topBarTc;
          topBar.querySelectorAll('.top-marquee-item, .top-marquee-item span').forEach((el) => { el.style.color = ex.topBarTc; });
        }
      }
      document.querySelectorAll('.slide-caption').forEach((sc) => {
        if (ex.sliderFont) sc.style.fontFamily = ex.sliderFont;
        const h = sc.querySelector('h3');
        const p = sc.querySelector('p');
        if (h && ex.sliderUseTc && ex.sliderTc) h.style.color = ex.sliderTc;
        if (p && ex.sliderUseDc && ex.sliderDc) p.style.color = ex.sliderDc;
      });
      const footer = document.querySelector('.site-footer');
      if (footer) {
        if (ex.footerFont) footer.style.fontFamily = ex.footerFont;
        if (ex.footerUseBg && ex.footerBg) footer.style.background = ex.footerBg;
        if (ex.footerUseTc && ex.footerTc) {
          footer.style.color = ex.footerTc;
          footer.querySelectorAll('p, a, div, li').forEach((el) => { el.style.color = ex.footerTc; });
        }
      }
      const datePill = document.querySelector('.datetime-pill');
      if (datePill) {
        if (ex.dateFont) datePill.style.fontFamily = ex.dateFont;
        if (ex.dateUseBg && ex.dateBg) datePill.style.background = ex.dateBg;
        if (ex.dateUseTc && ex.dateTc) datePill.style.color = ex.dateTc;
      }
    }
    if (s.homeButtons) {
      Object.values(s.homeButtons).forEach((cfg) => {
        if (!cfg || !cfg.href) return;
        document.querySelectorAll(`.panel a.btn[href="${cfg.href}"]`).forEach((btn) => {
          if (cfg.text) btn.textContent = cfg.text;
          if (cfg.font) btn.style.fontFamily = cfg.font;
          if (cfg.useCustomColor && cfg.textColor) btn.style.color = cfg.textColor;
          if (cfg.useCustomBg && cfg.bgColor) {
            btn.style.background = cfg.bgColor;
            btn.style.borderColor = cfg.bgColor;
          }
        });
      });
    }
    if (s.email) {
      document.querySelectorAll('.top-marquee-item').forEach((item) => {
        const spans = item.querySelectorAll('span');
        if (spans.length >= 4) spans[3].textContent = '✉️ ' + s.email;
      });
    }
    document.querySelectorAll('.contact-item').forEach((ci) => {
      const lbl = ci.querySelector('strong')?.textContent.trim();
      const p = ci.querySelector('p');
      if (!p || !lbl) return;
      if (lbl === 'Địa chỉ' && s.address) p.textContent = s.address;
      if (lbl === 'Số điện thoại' && s.phone) p.textContent = s.phone;
      if (lbl === 'Email' && s.email) p.textContent = s.email;
    });
    if (s.facebookUrl) {
      const fbUrl = /^https?:\/\//i.test(s.facebookUrl) ? s.facebookUrl : 'https://' + s.facebookUrl;
      document.querySelectorAll('.nav-facebook-link').forEach((el) => {
        el.href = fbUrl;
      });
    }
    const mapFrame = document.getElementById('schoolMapFrame');
    if (mapFrame && (s.address || s.schoolName)) {
      const q = encodeURIComponent(`${s.schoolName || ''}, ${s.address || ''}`.trim());
      mapFrame.src = `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
      const mapLink = document.getElementById('schoolMapLink');
      if (mapLink) mapLink.href = `https://maps.google.com/?q=${q}`;
      const mapLbl = document.getElementById('schoolMapAddrLabel');
      if (mapLbl && s.address) mapLbl.textContent = s.address;
    }
  } catch {}
})();


/* ==========================================================================
   Quản trị trực tiếp trên từng mục (Sửa / Xóa cho Admin đang đăng nhập)
   ========================================================================== */
(async function initInlineAdminBlocks() {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  if (page === '' || page === 'index.html' || page === 'admin.html' || page === 'login.html') {
    // Không hiện nút Sửa/Xóa ở Trang chủ, chỉ áp dụng các khối đã lưu (nếu có)
  }

  let blocks = {};
  try {
    const r = await fetch('/api/blocks');
    if (r.ok) blocks = await r.json();
  } catch {}

  let me = null;
  try {
    const m = await fetch('/api/me');
    if (m.ok) me = await m.json();
  } catch {}

  // Công cụ kéo thả & chỉnh kích thước trực tiếp trên Banner (cho Admin tại Trang chủ)
  if (me && me.role === 'admin' && (page === '' || page === 'index.html')) {
    const bEl = document.querySelector('.school-banner');
    const innerEl = bEl?.querySelector('.banner-inner');
    if (bEl && innerEl) {
      bEl.style.position = 'relative';
      const dragBtn = document.createElement('button');
      dragBtn.type = 'button';
      dragBtn.textContent = '🖱️ Kéo thả & Cỡ Banner';
      dragBtn.style.cssText = 'position:absolute;bottom:6px;right:8px;z-index:30;background:rgba(15,23,42,0.82);color:#fff;border:1px solid #fff;padding:4px 10px;border-radius:6px;font-size:0.78rem;cursor:pointer;font-weight:600;';
      bEl.appendChild(dragBtn);

      dragBtn.onclick = () => {
        if (document.getElementById('bannerDragBar')) return;
        dragBtn.style.display = 'none';
        const logoEl = innerEl.querySelector('.banner-logo-link');
        const textEl = innerEl.querySelector('.banner-center');
        const photoEl = innerEl.querySelector('.banner-photo-wrap');
        const items = [
          { el: logoEl, key: 'logo', label: 'Logo' },
          { el: textEl, key: 'text', label: 'Chữ' },
          { el: photoEl, key: 'photo', label: 'Ảnh' }
        ].filter(x => x.el && x.el.style.display !== 'none');

        const innerRect = innerEl.getBoundingClientRect();
        innerEl.style.position = 'relative';
        innerEl.style.minHeight = Math.max(innerEl.offsetHeight, 160) + 'px';

        function attachDragResize(el, key, allowDelete) {
          el.style.cursor = 'move';
          el.style.outline = '2px dashed #f59e0b';
          el.style.userSelect = 'none';
          el.style.zIndex = key === 'custom' ? '12' : '10';
          el.onclick = (ev) => ev.preventDefault();

          if (allowDelete && !el.querySelector('.banner-del-handle')) {
            const del = document.createElement('span');
            del.className = 'banner-del-handle';
            del.title = 'Xóa đối tượng này';
            del.textContent = '×';
            del.style.cssText = 'position:absolute;right:-7px;top:-7px;width:18px;height:18px;background:#dc2626;color:#fff;font-weight:900;font-size:13px;line-height:18px;text-align:center;border-radius:50%;cursor:pointer;z-index:26;box-shadow:0 2px 5px rgba(0,0,0,0.35);';
            del.onclick = (ev) => { ev.stopPropagation(); el.remove(); };
            el.appendChild(del);
          }

          if (!el.querySelector('.banner-resize-handle')) {
            const hdl = document.createElement('span');
            hdl.className = 'banner-resize-handle';
            hdl.title = 'Kéo góc này để phóng to / thu nhỏ / kéo rộng';
            hdl.textContent = '↘';
            hdl.style.cssText = 'position:absolute;right:2px;bottom:2px;width:20px;height:20px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:13px;line-height:20px;text-align:center;border-radius:4px;cursor:nwse-resize;z-index:25;box-shadow:0 2px 6px rgba(0,0,0,0.35);user-select:none;';
            el.appendChild(hdl);
            hdl.onmousedown = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              const startX = ev.clientX, startY = ev.clientY;
              const startW = el.offsetWidth, startH = el.offsetHeight;
              const lImg = el.querySelector('img');
              const sn = el.querySelector('.school-name') || el.querySelector('.banner-custom-text');
              const startImgW = lImg ? (lImg.offsetWidth || 90) : 90;
              const startFs = sn ? (parseInt(getComputedStyle(el).fontSize, 10) || parseInt(getComputedStyle(sn).fontSize, 10) || 22) : 22;
              const onResize = (mv) => {
                const dx = mv.clientX - startX;
                const dy = mv.clientY - startY;
                if (key === 'logo' && lImg) {
                  const nw = Math.max(40, Math.min(240, startImgW + Math.round((dx + dy) / 2)));
                  lImg.style.width = nw + 'px';
                  lImg.style.height = nw + 'px';
                } else if (key === 'text') {
                  const nw = Math.max(180, Math.min(1000, startW + dx));
                  el.style.width = nw + 'px';
                  const sName = el.querySelector('.school-name');
                  if (sName && Math.abs(dy) > 2) {
                    sName.style.fontSize = Math.max(14, Math.min(54, startFs + Math.round(dy / 4))) + 'px';
                  }
                } else if (key === 'photo') {
                  const nw = Math.max(120, Math.min(800, startW + dx));
                  const nh = Math.max(70, Math.min(360, startH + dy));
                  el.style.width = nw + 'px';
                  el.style.flex = 'none';
                  el.style.height = nh + 'px';
                } else if (key === 'custom') {
                  if (el.dataset.ctype === 'img') {
                    el.style.width = Math.max(40, Math.min(600, startW + dx)) + 'px';
                    el.style.height = Math.max(30, Math.min(300, startH + dy)) + 'px';
                  } else {
                    el.style.width = Math.max(80, Math.min(800, startW + dx)) + 'px';
                    el.style.fontSize = Math.max(12, Math.min(48, startFs + Math.round(dy / 4))) + 'px';
                  }
                }
              };
              const onUpR = () => { document.removeEventListener('mousemove', onResize); document.removeEventListener('mouseup', onUpR); };
              document.addEventListener('mousemove', onResize);
              document.addEventListener('mouseup', onUpR);
            };
          }

          el.onmousedown = (ev) => {
            if (ev.target.closest('.banner-resize-handle') || ev.target.closest('.banner-del-handle')) return;
            ev.preventDefault();
            const startX = ev.clientX, startY = ev.clientY;
            const origL = parseInt(el.style.left || '0', 10);
            const origT = parseInt(el.style.top || '0', 10);
            const onMove = (mv) => {
              el.style.left = (origL + mv.clientX - startX) + 'px';
              el.style.top = (origT + mv.clientY - startY) + 'px';
            };
            const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
          };
        }

        // Chuyển sang tọa độ tự do hiện tại trước khi kéo
        items.forEach(({ el, key }) => {
          const r = el.getBoundingClientRect();
          const maxVisW = Math.max(160, Math.round(innerRect.right - r.left - 4));
          el.dataset._origPos = JSON.stringify({
            left: r.left - innerRect.left,
            top: r.top - innerRect.top,
            w: key === 'photo' ? Math.min(Math.round(r.width), maxVisW) : null,
            h: key === 'photo' ? Math.round(r.height) : null
          });
        });
        items.forEach(({ el, key }) => {
          const p = JSON.parse(el.dataset._origPos);
          el.style.position = 'absolute';
          el.style.left = Math.round(p.left) + 'px';
          el.style.top = Math.round(p.top) + 'px';
          if (key === 'photo' && p.w) {
            el.style.width = p.w + 'px';
            el.style.flex = 'none';
            if (p.h) el.style.height = p.h + 'px';
          }
          attachDragResize(el, key, false);
        });
        innerEl.querySelectorAll('.banner-custom-item').forEach((cel) => attachDragResize(cel, 'custom', true));

        const curCfg0 = (window.__cachedSettings || {}).fullBannerConfig || {};
        const bar = document.createElement('div');
        bar.id = 'bannerDragBar';
        bar.style.cssText = 'background:#0f172a;color:#fff;padding:8px 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center;font-size:0.8rem;z-index:50;position:relative;';
        bar.innerHTML = `
          <span>🖱️ <strong>Kéo thả:</strong> Kéo góc cam <strong>(↘)</strong> để rộng/thu nhỏ</span>
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:#1e293b;padding:3px 7px;border-radius:4px;"><input type="checkbox" data-vis="logo" ${!curCfg0.hideLogo ? 'checked' : ''}> Hiện Logo</label>
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:#1e293b;padding:3px 7px;border-radius:4px;"><input type="checkbox" data-vis="text" ${!curCfg0.hideText ? 'checked' : ''}> Hiện Chữ</label>
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:#1e293b;padding:3px 7px;border-radius:4px;"><input type="checkbox" data-vis="photo" ${!curCfg0.hidePhoto ? 'checked' : ''}> Hiện Ảnh</label>
          <button type="button" data-act="add-text" style="background:#0284c7;color:#fff;padding:3px 8px;border-radius:4px;border:none;cursor:pointer;font-weight:600;">+ Thêm chữ</button>
          <button type="button" data-act="add-img" style="background:#7c3aed;color:#fff;padding:3px 8px;border-radius:4px;border:none;cursor:pointer;font-weight:600;">+ Thêm ảnh</button>
          <button type="button" data-act="l-" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Logo -</button>
          <button type="button" data-act="l+" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Logo +</button>
          <button type="button" data-act="t-" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Chữ -</button>
          <button type="button" data-act="t+" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Chữ +</button>
          <button type="button" data-act="p-" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Ảnh -</button>
          <button type="button" data-act="p+" style="padding:3px 7px;border-radius:4px;border:none;cursor:pointer;">Ảnh +</button>
          <button type="button" data-act="save" style="background:#16a34a;color:#fff;padding:4px 12px;border-radius:4px;border:none;cursor:pointer;font-weight:700;">💾 Lưu vị trí</button>
          <button type="button" data-act="reset" style="background:#dc2626;color:#fff;padding:4px 10px;border-radius:4px;border:none;cursor:pointer;">↩️ Trả lại mặc định ban đầu</button>
        `;
        bEl.parentNode.insertBefore(bar, bEl.nextSibling);

        bar.onchange = (ev) => {
          const vis = ev.target.dataset?.vis;
          if (!vis) return;
          const mapEl = vis === 'logo' ? logoEl : (vis === 'text' ? textEl : photoEl);
          if (mapEl) mapEl.style.display = ev.target.checked ? (vis === 'text' ? 'block' : 'flex') : 'none';
        };

        bar.onclick = async (ev) => {
          const act = ev.target.dataset?.act;
          if (!act) return;
          const lImg = logoEl?.querySelector('img');
          const sn = textEl?.querySelector('.school-name');
          if (act === 'add-text') {
            const txt = prompt('Nhập nội dung chữ muốn thêm lên Banner:');
            if (!txt || !txt.trim()) return;
            const col = prompt('Nhập mã màu chữ (vd: #ffffff hoặc #fde047):', '#fde047') || '#fde047';
            const box = document.createElement('div');
            box.className = 'banner-custom-item';
            box.dataset.cid = 'ct_' + Date.now();
            box.dataset.ctype = 'text';
            box.style.cssText = `position:absolute;left:220px;top:14px;color:${col};font-size:18px;font-weight:700;text-shadow:0 2px 6px rgba(0,0,0,0.45);`;
            const sp = document.createElement('span');
            sp.className = 'banner-custom-text';
            sp.textContent = txt.trim();
            box.appendChild(sp);
            innerEl.appendChild(box);
            attachDragResize(box, 'custom', true);
          } else if (act === 'add-img') {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = 'image/*';
            inp.onchange = async () => {
              const f = inp.files[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = async () => {
                const upRes = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileName: f.name, dataUrl: reader.result }) });
                const upData = await upRes.json();
                if (!upData?.url) return;
                const box = document.createElement('div');
                box.className = 'banner-custom-item';
                box.dataset.cid = 'ci_' + Date.now();
                box.dataset.ctype = 'img';
                box.style.cssText = 'position:absolute;left:260px;top:16px;width:120px;height:90px;';
                const im = document.createElement('img');
                im.src = upData.url;
                im.alt = 'Ảnh thêm trên banner';
                im.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;border-radius:6px;';
                box.appendChild(im);
                innerEl.appendChild(box);
                attachDragResize(box, 'custom', true);
              };
              reader.readAsDataURL(f);
            };
            inp.click();
          } else if (act === 'l+' || act === 'l-') {
            if (lImg) { const w = (lImg.offsetWidth || 90) + (act === 'l+' ? 10 : -10); lImg.style.width = Math.max(40, w) + 'px'; lImg.style.height = Math.max(40, w) + 'px'; }
          } else if (act === 't+' || act === 't-') {
            if (sn) { const fs = parseInt(getComputedStyle(sn).fontSize, 10) + (act === 't+' ? 2 : -2); sn.style.fontSize = Math.max(14, fs) + 'px'; }
          } else if (act === 'p+' || act === 'p-') {
            if (photoEl) { const w = (photoEl.offsetWidth || 300) + (act === 'p+' ? 20 : -20); const h = (photoEl.offsetHeight || 136) + (act === 'p+' ? 10 : -10); photoEl.style.width = Math.max(120, w) + 'px'; photoEl.style.flex = 'none'; photoEl.style.height = Math.max(70, h) + 'px'; }
          } else if (act === 'save' || act === 'reset') {
            const curS = window.__cachedSettings || {};
            const fbCfg = Object.assign({}, curS.fullBannerConfig || {});
            if (act === 'reset') {
              fbCfg.freeMode = false;
              fbCfg.freePositions = null;
              fbCfg.customItems = [];
              fbCfg.hideLogo = false;
              fbCfg.hideText = false;
              fbCfg.hidePhoto = false;
              fbCfg.textW = null;
              fbCfg.logoSize = 90;
              fbCfg.titleSize = 28;
              fbCfg.sloganSize = 15;
              fbCfg.photoW = 300;
              fbCfg.photoH = 136;
            } else {
              fbCfg.freeMode = true;
              fbCfg.hideLogo = !bar.querySelector('[data-vis="logo"]')?.checked;
              fbCfg.hideText = !bar.querySelector('[data-vis="text"]')?.checked;
              fbCfg.hidePhoto = !bar.querySelector('[data-vis="photo"]')?.checked;
              fbCfg.freePositions = {
                logo: logoEl ? { x: parseInt(logoEl.style.left || '0', 10), y: parseInt(logoEl.style.top || '0', 10) } : null,
                text: textEl ? { x: parseInt(textEl.style.left || '0', 10), y: parseInt(textEl.style.top || '0', 10) } : null,
                photo: photoEl ? { x: parseInt(photoEl.style.left || '0', 10), y: parseInt(photoEl.style.top || '0', 10) } : null
              };
              fbCfg.customItems = Array.from(innerEl.querySelectorAll('.banner-custom-item')).map((ci) => ({
                id: ci.dataset.cid,
                type: ci.dataset.ctype,
                content: ci.dataset.ctype === 'img' ? (ci.querySelector('img')?.getAttribute('src') || '') : (ci.querySelector('.banner-custom-text')?.textContent || ''),
                x: parseInt(ci.style.left || '0', 10),
                y: parseInt(ci.style.top || '0', 10),
                w: ci.offsetWidth || null,
                h: ci.dataset.ctype === 'img' ? (ci.offsetHeight || 90) : null,
                color: ci.style.color || '#fde047',
                fontSize: parseInt(ci.style.fontSize || '18', 10) || 18
              }));
              if (lImg) fbCfg.logoSize = lImg.offsetWidth || 90;
              if (textEl) fbCfg.textW = textEl.offsetWidth || null;
              if (sn) fbCfg.titleSize = parseInt(getComputedStyle(sn).fontSize, 10) || 28;
              if (photoEl) { fbCfg.photoW = photoEl.offsetWidth || 300; fbCfg.photoH = photoEl.offsetHeight || 136; }
            }
            await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullBannerConfig: fbCfg }) });
            window.location.reload();
          }
        };
      };
    }
  }

  // Gán blockId ổn định cho các khối nội dung tĩnh (.card, .media-card)
  const staticCards = Array.from(document.querySelectorAll('main .card:not([data-server-post]):not([data-no-inline]), main .media-card:not([data-server-post]):not([data-no-inline])'));
  staticCards.forEach((card, idx) => {
    const blockId = `${page}::block-${idx}`;
    card.dataset.blockId = blockId;
    const saved = blocks[blockId];
    if (saved) {
      if (saved.deleted) {
        card.style.display = 'none';
        return;
      }
      const h = card.querySelector('h3, h2');
      if (h && saved.title) h.textContent = saved.title;
      const bodyWrap = card.querySelector('.inline-body-wrap') || card.querySelector('.media-body') || card;
      if (saved.html !== undefined) {
        const ps = card.querySelectorAll(':scope > p, .media-body > p');
        if (ps.length) {
          ps.forEach((p, i) => { if (i > 0) p.remove(); });
          ps[0].outerHTML = `<div class="inline-body-wrap">${saved.html}</div>`;
        }
      }
      if (saved.imageUrl !== undefined) {
        const thumb = card.querySelector('.media-thumb');
        const existingImg = card.querySelector('img');
        if (saved.imageUrl) {
          if (thumb) {
            thumb.style.padding = '0';
            thumb.style.overflow = 'hidden';
            thumb.innerHTML = `<img src="${saved.imageUrl}" alt="${saved.title || ''}" style="width:100%;height:100%;object-fit:cover;">`;
          } else if (existingImg) {
            existingImg.src = saved.imageUrl;
          } else {
            const newImg = document.createElement('img');
            newImg.src = saved.imageUrl;
            newImg.alt = saved.title || '';
            newImg.style.cssText = 'width:100%;height:185px;object-fit:cover;border-radius:6px;margin-bottom:12px;';
            card.prepend(newImg);
          }
        } else if (existingImg) {
          existingImg.remove();
        }
      }
      if (Array.isArray(saved.attachments) && saved.attachments.length) {
        const attBox = document.createElement('div');
        attBox.style.cssText = 'margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;';
        attBox.innerHTML = saved.attachments.map(a => `<a class="inline-attach-link" data-att-name="${a.name}" href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:3px 9px;border-radius:5px;font-size:0.82rem;font-weight:600;">📎 Tải tệp: ${a.name}</a>`).join('');
        bodyWrap.appendChild(attBox);
      }
    }
  });

  if (!me || me.role !== 'admin' || page === '' || page === 'index.html' || page === 'admin.html' || page === 'login.html' || page === 'tuyen-sinh.html') return;

  // Tạo Modal sửa nhanh cho Admin
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.id = 'inlineEditModal';
  modal.innerHTML = `
    <div class="modal-box">
      <button class="modal-close" id="closeInlineModal" aria-label="Đóng">×</button>
      <h3 style="color:var(--primary-dark);margin-bottom:12px;">✏️ Chỉnh sửa nội dung</h3>
      <div class="form-group">
        <label>Tiêu đề</label>
        <input type="text" id="inlineEditTitle" class="form-input" spellcheck="true" lang="vi">
      </div>
      <div class="form-group">
        <label id="inlineEditBodyLabel">Nội dung</label>
        <textarea id="inlineEditBody" class="form-textarea" spellcheck="true" lang="vi" style="min-height:120px;"></textarea>
      </div>
      <div class="form-group" id="inlineEditAfternoonWrap" style="display:none;">
        <label>🌤️ Buổi chiều</label>
        <textarea id="inlineEditAfternoon" class="form-textarea" spellcheck="true" lang="vi" style="min-height:100px;"></textarea>
      </div>
      <div id="inlineSpellResult" style="display:none;margin-bottom:10px;padding:8px 10px;border-radius:6px;font-size:0.84rem;"></div>
      <div class="form-group" id="inlineEditImgWrap">
        <label>🖼️ Hình ảnh minh họa / Ảnh bìa</label>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
          <img id="inlineEditImgPreview" src="assets/logo.png" alt="" style="width:72px;height:52px;object-fit:cover;border-radius:4px;border:1px solid var(--border);display:none;">
          <input type="text" id="inlineEditImgUrl" class="form-input" placeholder="Đường dẫn ảnh (uploads/... hoặc https://...)" style="flex:1;min-width:180px;">
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="file" id="inlineEditImgFile" accept="image/*" style="font-size:0.84rem;max-width:220px;">
          <button type="button" id="inlineEditImgClear" style="background:#dc2626;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:0.8rem;">🗑️ Xóa ảnh</button>
          <span id="inlineEditImgStatus" style="font-size:0.8rem;color:var(--text-muted);"></span>
        </div>
      </div>
      <div class="form-group" id="inlineEditAttachWrap">
        <label>📎 Đính kèm tệp văn bản (PDF, Word, Excel, PowerPoint...)</label>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
          <input type="file" id="inlineEditAttachFile" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar" style="font-size:0.84rem;max-width:240px;">
          <span id="inlineEditAttachStatus" style="font-size:0.8rem;color:var(--text-muted);"></span>
        </div>
        <div id="inlineEditAttachList" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" id="saveInlineEditBtn" class="btn btn-primary">Lưu thay đổi</button>
        <button type="button" id="inlineSpellBtn" class="btn" style="background:#fef3c7;border:1px solid #d97706;color:#92400e;padding:7px 12px;font-size:0.84rem;">🔍 Kiểm tra chính tả</button>
        <button type="button" id="inlineFixSpellBtn" class="btn" style="background:#dcfce7;border:1px solid #16a34a;color:#166534;padding:7px 12px;font-size:0.84rem;">✨ Sửa lỗi phổ biến</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  let activeEditTarget = null;
  document.getElementById('closeInlineModal').onclick = () => modal.classList.remove('open');
  const inlineTypos = [
    [/\bcập nhập\b/gi, 'cập nhật'], [/\bsát nhập\b/gi, 'sáp nhập'], [/\bnghành\b/gi, 'ngành'],
    [/\bsửa chửa\b/gi, 'sửa chữa'], [/\bxắp xếp\b/gi, 'sắp xếp'], [/\bchính sác\b/gi, 'chính xác'],
    [/\blưu dữ\b/gi, 'lưu giữ'], [/\bsuất sắc\b/gi, 'xuất sắc'], [/\bkỉ niệm\b/gi, 'kỷ niệm'],
    [/\bsử lý\b/gi, 'xử lý'], [/\bchao đổi\b/gi, 'trao đổi'], [/\bbỗ sung\b/gi, 'bổ sung'],
    [/\bchuyên mộn\b/gi, 'chuyên môn'], [/\bthời khá biểu\b/gi, 'thời khóa biểu'], [/\bhoạt đông\b/gi, 'hoạt động'],
    [/\bgiành cho\b/gi, 'dành cho'], [/\bđăng kí\b/gi, 'đăng ký'], [/\bqui định\b/gi, 'quy định']
  ];
  document.getElementById('inlineSpellBtn').onclick = () => {
    const txt = [document.getElementById('inlineEditTitle').value, document.getElementById('inlineEditBody').value, document.getElementById('inlineEditAfternoon').value].join('\n');
    const errs = [];
    inlineTypos.forEach(([re, rep]) => { const m = txt.match(re); if (m) errs.push(`"${m[0]}" → "${rep}"`); });
    const dup = txt.match(/\b([a-zA-ZÀ-ỹ]{2,})\s+\1\b/gi);
    if (dup) dup.forEach(d => errs.push(`Lặp từ "${d}"`));
    if (/\s+[,.!?:;]/.test(txt)) errs.push('Dấu cách thừa trước dấu câu');
    const box = document.getElementById('inlineSpellResult');
    box.style.display = 'block';
    box.style.background = errs.length ? '#fef2f2' : '#f0fdf4';
    box.style.border = errs.length ? '1px solid #dc2626' : '1px solid #16a34a';
    box.style.color = errs.length ? '#991b1b' : '#166534';
    box.innerHTML = errs.length ? `⚠️ Lỗi chính tả: ${errs.join('; ')}` : '✅ Không thấy lỗi chính tả phổ biến!';
  };
  document.getElementById('inlineFixSpellBtn').onclick = () => {
    ['inlineEditTitle', 'inlineEditBody', 'inlineEditAfternoon'].forEach((id) => {
      const el = document.getElementById(id);
      let v = el.value;
      inlineTypos.forEach(([re, rep]) => { v = v.replace(re, rep); });
      v = v.replace(/\b([a-zA-ZÀ-ỹ]{2,})\s+\1\b/gi, '$1').replace(/ +([,.!?:;])/g, '$1').replace(/ {2,}/g, ' ');
      el.value = v;
    });
    document.getElementById('inlineSpellBtn').click();
  };

  const imgUrlInput = document.getElementById('inlineEditImgUrl');
  const imgPreview = document.getElementById('inlineEditImgPreview');
  const syncImgPreview = (u) => {
    if (u) { imgPreview.src = u; imgPreview.style.display = 'block'; }
    else { imgPreview.style.display = 'none'; }
  };
  imgUrlInput.addEventListener('input', () => syncImgPreview(imgUrlInput.value.trim()));
  document.getElementById('inlineEditImgClear').onclick = () => {
    imgUrlInput.value = '';
    syncImgPreview('');
  };
  document.getElementById('inlineEditImgFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const st = document.getElementById('inlineEditImgStatus');
    st.textContent = '⏳ Đang tải ảnh...';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, dataUrl: reader.result })
        });
        if (res.ok) {
          const data = await res.json();
          imgUrlInput.value = data.url;
          syncImgPreview(data.url);
          st.textContent = '✅ Đã tải ảnh mới!';
        } else {
          st.textContent = '❌ Lỗi tải ảnh';
        }
      } catch { st.textContent = '❌ Lỗi kết nối'; }
    };
    reader.readAsDataURL(file);
  });

  let inlineAttachments = [];
  const renderInlineAttachList = () => {
    const box = document.getElementById('inlineEditAttachList');
    box.innerHTML = inlineAttachments.map((a, idx) => `
      <span style="display:inline-flex;align-items:center;gap:6px;background:#f0fdf4;border:1px solid var(--primary);padding:3px 8px;border-radius:4px;font-size:0.8rem;">
        📎 ${a.name}
        <button type="button" data-rm-att="${idx}" style="background:none;border:none;color:#dc2626;cursor:pointer;font-weight:700;">×</button>
      </span>
    `).join('');
    box.querySelectorAll('[data-rm-att]').forEach(btn => {
      btn.onclick = () => { inlineAttachments.splice(Number(btn.dataset.rmAtt), 1); renderInlineAttachList(); };
    });
  };
  document.getElementById('inlineEditAttachFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const st = document.getElementById('inlineEditAttachStatus');
    st.textContent = '⏳ Đang tải tệp...';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, dataUrl: reader.result })
        });
        if (res.ok) {
          const data = await res.json();
          inlineAttachments.push({ name: file.name, url: data.url });
          renderInlineAttachList();
          st.textContent = '✅ Đã đính kèm!';
        } else {
          st.textContent = '❌ Lỗi tải tệp';
        }
      } catch { st.textContent = '❌ Lỗi kết nối'; }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('saveInlineEditBtn').onclick = async () => {
    if (!activeEditTarget) return;
    const newTitle = document.getElementById('inlineEditTitle').value.trim();
    const newBody = document.getElementById('inlineEditBody').value.trim();
    const newAfternoon = document.getElementById('inlineEditAfternoon').value.trim();
    const newImgUrl = imgUrlInput.value.trim();
    const showImgField = document.getElementById('inlineEditImgWrap').style.display !== 'none';
    const isScheduleRow = document.getElementById('inlineEditAfternoonWrap').style.display !== 'none';
    let html = newBody.replace(/\n/g, '<br>');
    if (showImgField && activeEditTarget.postId && newImgUrl) {
      html = `<div style="margin-bottom:8px;"><img src="${newImgUrl}" alt="${newTitle}" style="max-width:100%;border-radius:6px;"></div>` + html;
    }
    const afternoonHtml = newAfternoon.replace(/\n/g, '<br>');

    if (activeEditTarget.isNew) {
      const selGrade = document.getElementById('resGradeSelect')?.value || '';
      const payload = {
        target: activeEditTarget.target || 'tin-tuc',
        newsCategory: activeEditTarget.newsCategory || '',
        subTab: activeEditTarget.subTab || '',
        resGroup: activeEditTarget.resGroup || '',
        resGrade: (activeEditTarget.resGroup === 'bai-giang' && selGrade && selGrade !== 'all') ? selGrade : '',
        title: newTitle || 'Nội dung mới',
        htmlContent: html,
        morningText: isScheduleRow ? newBody : '',
        afternoonText: isScheduleRow ? newAfternoon : '',
        attachments: inlineAttachments
      };
      if (showImgField && newImgUrl) {
        payload.htmlContent = `<div style="margin-bottom:8px;"><img src="${newImgUrl}" alt="${payload.title}" style="max-width:100%;border-radius:6px;"></div>` + payload.htmlContent;
      }
      await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else if (activeEditTarget.postId) {
      const payload = isScheduleRow
        ? { title: newTitle, htmlContent: html, morningText: newBody, afternoonText: newAfternoon, attachments: inlineAttachments }
        : { title: newTitle, htmlContent: html, attachments: inlineAttachments };
      await fetch('/api/posts/' + activeEditTarget.postId, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else if (activeEditTarget.blockId) {
      const payload = isScheduleRow
        ? { blockId: activeEditTarget.blockId, title: newTitle, html, afternoonHtml, attachments: inlineAttachments, deleted: false }
        : { blockId: activeEditTarget.blockId, title: newTitle, html, imageUrl: showImgField ? newImgUrl : undefined, attachments: inlineAttachments, deleted: false };
      await fetch('/api/blocks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    window.location.reload();
  };

  function attachAdminBar(el, info) {
    el.style.position = 'relative';
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:8px;right:8px;display:flex;gap:6px;z-index:20;';
    bar.innerHTML = `
      <button type="button" style="background:#0284c7;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;">✏️ Sửa</button>
      <button type="button" style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;">🗑️ Xóa</button>
    `;
    const [editBtn, delBtn] = bar.querySelectorAll('button');

    editBtn.onclick = () => {
      activeEditTarget = info;
      document.getElementById('inlineEditBodyLabel').textContent = 'Nội dung';
      document.getElementById('inlineEditAfternoonWrap').style.display = 'none';
      document.getElementById('inlineEditImgWrap').style.display = 'block';
      document.getElementById('inlineEditImgStatus').textContent = '';
      document.getElementById('inlineEditImgFile').value = '';
      const h = el.querySelector('h3, h2');
      document.getElementById('inlineEditTitle').value = h ? h.textContent.trim() : '';
      const ps = Array.from(el.querySelectorAll('p, .inline-body-wrap, .server-post-body')).map(n => n.innerText.trim()).filter(Boolean);
      document.getElementById('inlineEditBody').value = ps.join('\n\n');
      const curImg = el.querySelector('img');
      const curSrc = curImg ? curImg.getAttribute('src') : '';
      imgUrlInput.value = curSrc || '';
      syncImgPreview(curSrc || '');
      inlineAttachments = Array.from(el.querySelectorAll('.inline-attach-link')).map(a => ({ name: a.dataset.attName || a.textContent.replace('📎 Tải tệp: ', '').trim(), url: a.getAttribute('href') }));
      document.getElementById('inlineEditAttachFile').value = '';
      document.getElementById('inlineEditAttachStatus').textContent = '';
      renderInlineAttachList();
      modal.classList.add('open');
    };

    delBtn.onclick = async () => {
      if (!confirm('Bạn chắc chắn muốn xóa mục này?')) return;
      if (info.postId) {
        await fetch('/api/posts/' + info.postId, { method: 'DELETE' });
      } else if (info.blockId) {
        await fetch('/api/blocks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ blockId: info.blockId, deleted: true })
        });
      }
      window.location.reload();
    };

    el.appendChild(bar);
  }

  staticCards.forEach((card) => {
    if (blocks[card.dataset.blockId]?.deleted) return;
    attachAdminBar(card, { blockId: card.dataset.blockId });
  });

  // Hàm mở nhanh hộp Thêm nội dung mới tại chỗ (không cần quay về admin.html)
  const pageTargetByFile = {
    'gioi-thieu.html': 'gioi-thieu',
    'tin-tuc.html': 'tin-tuc',
    'van-ban.html': 'van-ban',
    'albums.html': 'albums',
    'videos.html': 'videos',
    'tai-nguyen.html': 'tai-nguyen',
    'lich-lam-viec.html': 'lich-lam-viec',
    'lien-he.html': 'lien-he'
  };
  function openInlineAddModal(opts = {}) {
    activeEditTarget = {
      isNew: true,
      target: opts.target || pageTargetByFile[page] || 'tin-tuc',
      newsCategory: opts.newsCategory || '',
      subTab: opts.subTab || '',
      resGroup: opts.resGroup || ''
    };
    const isWork = page === 'lich-lam-viec.html';
    modal.querySelector('h3').textContent = '➕ Thêm nội dung mới' + (opts.label ? ` (${opts.label})` : '');
    document.getElementById('inlineEditBodyLabel').textContent = isWork ? '☀️ Buổi sáng' : 'Nội dung';
    document.getElementById('inlineEditAfternoonWrap').style.display = isWork ? 'block' : 'none';
    document.getElementById('inlineEditImgWrap').style.display = (isWork || page === 'van-ban.html') ? 'none' : 'block';
    document.getElementById('inlineEditTitle').value = '';
    document.getElementById('inlineEditBody').value = '';
    document.getElementById('inlineEditAfternoon').value = '';
    imgUrlInput.value = '';
    syncImgPreview('');
    inlineAttachments = [];
    renderInlineAttachList();
    modal.classList.add('open');
  }

  function makeAddBtn(label, opts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.style.cssText = 'padding:6px 12px;font-size:0.82rem;background:#16a34a;display:inline-flex;align-items:center;gap:4px;';
    btn.textContent = label;
    btn.onclick = () => openInlineAddModal(opts);
    return btn;
  }

  // Gắn nút "+ Thêm" vào đầu các hộp con nhỏ trên từng trang
  const targetForPage = pageTargetByFile[page];
  if (targetForPage && page !== 'thoi-khoa-bieu.html' && page !== 'tai-nguyen.html') {
    const mainC = document.querySelector('main .container');
    if (mainC) {
      const topBar = document.createElement('div');
      topBar.className = 'inline-page-addbar';
      topBar.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-bottom:12px;';
      topBar.appendChild(makeAddBtn('➕ Thêm nội dung mới vào mục này', { target: targetForPage }));
      const fBar = mainC.querySelector('.filter-bar');
      if (fBar && fBar.nextSibling) mainC.insertBefore(topBar, fBar.nextSibling);
      else mainC.prepend(topBar);
    }
  }
  if (page === 'gioi-thieu.html') {
    const cc = document.getElementById('co-cau-to-chuc');
    if (cc) {
      const wrapBtn = document.createElement('div');
      wrapBtn.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:10px;';
      wrapBtn.appendChild(makeAddBtn('➕ Thêm mục vào Cơ cấu tổ chức', { target: 'gioi-thieu', label: 'Cơ cấu tổ chức' }));
      cc.parentNode.insertBefore(wrapBtn, cc);
    }
  } else if (page === 'tai-nguyen.html') {
    const tl = document.getElementById('secTaiLieu');
    const bg = document.getElementById('secBaiGiang');
    if (tl) tl.querySelector('.schedule-controls')?.appendChild(makeAddBtn('➕ Thêm Tài liệu', { target: 'tai-nguyen', resGroup: 'on-tap', label: 'Tài liệu' }));
    if (bg) bg.querySelector('.schedule-controls')?.appendChild(makeAddBtn('➕ Thêm Bài giảng', { target: 'tai-nguyen', resGroup: 'bai-giang', label: 'Bài giảng E-Learning' }));
  }

  // Cho phép Quản trị thêm/xóa mục con trực tiếp trên thanh .filter-bar
  const filterBarEl = document.querySelector('main .filter-bar');
  if (filterBarEl && targetForPage) {
    (async () => {
      let curSettings = {};
      try { curSettings = await (await fetch('/api/settings')).json(); } catch {}
      const customTabsMap = curSettings.customSubTabs || {};
      const pageTabs = Array.isArray(customTabsMap[page]) ? customTabsMap[page] : [];
      let allPosts = [];
      try { allPosts = await (await fetch('/api/posts')).json(); } catch {}

      const builtInBtns = Array.from(filterBarEl.querySelectorAll('.filter-btn'));
      const subOvMap = curSettings.subTabOverrides || {};
      const pageOv = subOvMap[page] || {};
      const getTabKey = (b) => b.dataset.introTab || b.dataset.filter || b.dataset.docTab || b.dataset.resTab || b.dataset.mediaTab || b.dataset.tkbLevel || '';
      const toggleBuiltInSections = (show) => {
        Array.from(filterBarEl.parentNode.children).forEach((ch) => {
          if (ch === filterBarEl || ch.classList.contains('custom-subtab-section')) return;
          if (!show) {
            if (ch.dataset.prevDisp === undefined) ch.dataset.prevDisp = ch.style.display || '';
            ch.style.display = 'none';
          } else if (ch.dataset.prevDisp !== undefined) {
            ch.style.display = ch.dataset.prevDisp;
            delete ch.dataset.prevDisp;
          }
        });
      };
      builtInBtns.forEach((bb) => {
        const tKey = getTabKey(bb);
        if (tKey && pageOv[tKey]) {
          if (pageOv[tKey].deleted) { bb.style.display = 'none'; return; }
          if (pageOv[tKey].label) bb.textContent = pageOv[tKey].label;
        }
        bb.addEventListener('click', () => {
          document.querySelectorAll('.custom-subtab-section').forEach(s => { s.style.display = 'none'; });
          document.querySelectorAll('.custom-subtab-btn').forEach(cb => cb.classList.remove('active'));
          toggleBuiltInSections(true);
        });
        if (tKey && tKey !== 'all') {
          const wSpan = document.createElement('span');
          wSpan.style.cssText = 'display:inline-flex;align-items:center;gap:2px;';
          bb.parentNode.insertBefore(wSpan, bb);
          wSpan.appendChild(bb);
          const eB = document.createElement('button');
          eB.type = 'button';
          eB.textContent = '✏️';
          eB.title = 'Đổi tên mục con';
          eB.style.cssText = 'background:#0284c7;color:#fff;border:none;border-radius:50%;width:18px;height:18px;font-size:0.64rem;cursor:pointer;line-height:1;';
          eB.onclick = async () => {
            const nl = prompt('Nhập tên mới cho mục con:', bb.textContent.trim());
            if (!nl || !nl.trim()) return;
            if (!subOvMap[page]) subOvMap[page] = {};
            subOvMap[page][tKey] = Object.assign({}, subOvMap[page][tKey], { label: nl.trim() });
            await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subTabOverrides: subOvMap }) });
            window.location.reload();
          };
          const dB = document.createElement('button');
          dB.type = 'button';
          dB.textContent = '×';
          dB.title = 'Ẩn / Xóa mục con';
          dB.style.cssText = 'background:#dc2626;color:#fff;border:none;border-radius:50%;width:18px;height:18px;font-size:0.72rem;cursor:pointer;line-height:1;';
          dB.onclick = async () => {
            if (!confirm(`Ẩn/Xóa mục con "${bb.textContent.trim()}"?`)) return;
            if (!subOvMap[page]) subOvMap[page] = {};
            subOvMap[page][tKey] = Object.assign({}, subOvMap[page][tKey], { deleted: true });
            await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subTabOverrides: subOvMap }) });
            window.location.reload();
          };
          wSpan.appendChild(eB);
          wSpan.appendChild(dB);
        }
      });

      const qSubTab = new URLSearchParams(window.location.search).get('tab');

      pageTabs.forEach((ct) => {
        const wrapSpan = document.createElement('span');
        wrapSpan.style.cssText = 'display:inline-flex;align-items:center;gap:2px;';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-btn custom-subtab-btn';
        btn.textContent = ct.label;
        const editTab = document.createElement('button');
        editTab.type = 'button';
        editTab.textContent = '✏️';
        editTab.title = 'Đổi tên mục con';
        editTab.style.cssText = 'background:#0284c7;color:#fff;border:none;border-radius:50%;width:18px;height:18px;font-size:0.64rem;cursor:pointer;line-height:1;';
        editTab.onclick = async () => {
          const newLbl = prompt('Nhập tên mới cho mục con:', ct.label);
          if (!newLbl || !newLbl.trim()) return;
          ct.label = newLbl.trim();
          await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customSubTabs: customTabsMap }) });
          window.location.reload();
        };
        const delTab = document.createElement('button');
        delTab.type = 'button';
        delTab.textContent = '×';
        delTab.title = 'Xóa mục con này';
        delTab.style.cssText = 'background:#dc2626;color:#fff;border:none;border-radius:50%;width:18px;height:18px;font-size:0.72rem;cursor:pointer;line-height:1;';
        delTab.onclick = async () => {
          if (!confirm(`Xóa mục con "${ct.label}"?`)) return;
          customTabsMap[page] = pageTabs.filter(x => x.id !== ct.id);
          await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customSubTabs: customTabsMap }) });
          window.location.reload();
        };

        // Tạo vùng hiển thị riêng cho mục con này
        const sec = document.createElement('div');
        sec.className = 'card custom-subtab-section';
        sec.style.cssText = 'display:none;margin-bottom:20px;';
        const subPosts = allPosts.filter(p => p.target === targetForPage && p.subTab === ct.id);
        sec.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            <h3 style="margin:0;color:var(--primary-dark);">${ct.label}</h3>
          </div>
          <div class="grid-3 custom-subtab-grid">
            ${subPosts.length ? subPosts.map(p => `<article class="card" data-server-post-id="${p.id}"><h3>${p.title}</h3><div class="server-post-body">${p.htmlContent || ''}</div></article>`).join('') : '<p style="color:var(--text-muted);font-size:0.9rem;">Chưa có nội dung trong mục này. Bấm nút Thêm ở góc phải để đăng bài.</p>'}
          </div>
        `;
        sec.querySelector('div').appendChild(makeAddBtn(`➕ Thêm vào "${ct.label}"`, { target: targetForPage, subTab: ct.id, label: ct.label }));
        filterBarEl.parentNode.insertBefore(sec, filterBarEl.nextSibling);

        btn.onclick = () => {
          filterBarEl.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          toggleBuiltInSections(false);
          document.querySelectorAll('.custom-subtab-section').forEach(s => { s.style.display = 'none'; });
          sec.style.display = 'block';
        };
        wrapSpan.appendChild(btn);
        wrapSpan.appendChild(editTab);
        wrapSpan.appendChild(delTab);
        filterBarEl.appendChild(wrapSpan);
        if (qSubTab && qSubTab === ct.id) btn.click();
      });

      const addTabBtn = document.createElement('button');
      addTabBtn.type = 'button';
      addTabBtn.className = 'filter-btn';
      addTabBtn.style.cssText = 'border:1px dashed var(--primary);color:var(--primary-dark);background:#f0fdf4;font-weight:700;';
      addTabBtn.textContent = '➕ Thêm mục con';
      addTabBtn.onclick = async () => {
        const name = prompt('Nhập tên mục con mới (ví dụ: Thành tích nổi bật, Quy chế, Đề thi HSG...):');
        if (!name || !name.trim()) return;
        const newId = 'sub-' + Date.now();
        customTabsMap[page] = [...pageTabs, { id: newId, label: name.trim() }];
        await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customSubTabs: customTabsMap }) });
        window.location.reload();
      };
      filterBarEl.appendChild(addTabBtn);
    })();
  }

  // Gắn cho các hàng bảng mẫu tĩnh trên van-ban.html & lich-lam-viec.html (khi Admin đăng nhập)
  if (page === 'van-ban.html' || page === 'lich-lam-viec.html') {
    const docTable = document.querySelector('table.data-table');
    const theadRow = docTable?.querySelector('thead tr');
    if (theadRow && !theadRow.querySelector('.admin-action-th')) {
      const th = document.createElement('th');
      th.className = 'admin-action-th';
      th.textContent = 'Thao tác';
      theadRow.appendChild(th);
    }
    const contentColIdx = page === 'lich-lam-viec.html' ? 1 : 2;
    docTable?.querySelectorAll('tbody tr:not([data-server-post-id])').forEach((tr, idx) => {
      const blockId = `${page}::row-${idx}`;
      const saved = blocks[blockId];
      if (saved?.deleted) { tr.style.display = 'none'; return; }
      const cells = tr.querySelectorAll('td');
      if (saved && cells.length > contentColIdx) {
        if (saved.title) cells[0].innerHTML = `<strong>${saved.title}</strong>`;
        if (saved.html) cells[contentColIdx].innerHTML = saved.html;
        if (Array.isArray(saved.attachments) && saved.attachments.length) {
          cells[contentColIdx].innerHTML += `<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">${saved.attachments.map(a => `<a class="inline-attach-link" data-att-name="${a.name}" href="${a.url}" download="${a.name}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#f0fdf4;border:1px solid var(--primary);color:var(--primary-dark);padding:3px 9px;border-radius:5px;font-size:0.82rem;font-weight:600;">📎 Tải tệp: ${a.name}</a>`).join('')}</div>`;
        }
        if (page === 'lich-lam-viec.html' && saved.afternoonHtml && cells[2]) cells[2].innerHTML = saved.afternoonHtml;
      }
      const td = document.createElement('td');
      td.style.whiteSpace = 'nowrap';
      td.innerHTML = `
        <button type="button" style="background:#0284c7;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;margin-right:4px;">✏️ Sửa</button>
        <button type="button" style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;">🗑️ Xóa</button>
      `;
      const [eBtn, dBtn] = td.querySelectorAll('button');
      eBtn.onclick = () => {
        activeEditTarget = { blockId };
        const isWork = page === 'lich-lam-viec.html';
        document.getElementById('inlineEditBodyLabel').textContent = isWork ? '☀️ Buổi sáng' : 'Nội dung';
        document.getElementById('inlineEditAfternoonWrap').style.display = isWork ? 'block' : 'none';
        document.getElementById('inlineEditImgWrap').style.display = 'none';
        document.getElementById('inlineEditTitle').value = cells[0]?.innerText.trim() || '';
        const cloneCell = cells[contentColIdx]?.cloneNode(true);
        cloneCell?.querySelectorAll('.inline-attach-link').forEach(x => x.parentElement?.remove());
        document.getElementById('inlineEditBody').value = cloneCell?.innerText.trim() || '';
        if (isWork) document.getElementById('inlineEditAfternoon').value = cells[2]?.innerText.trim() || '';
        inlineAttachments = Array.from(cells[contentColIdx]?.querySelectorAll('.inline-attach-link') || []).map(a => ({ name: a.dataset.attName || a.textContent.replace('📎 Tải tệp: ', '').trim(), url: a.getAttribute('href') }));
        document.getElementById('inlineEditAttachFile').value = '';
        document.getElementById('inlineEditAttachStatus').textContent = '';
        renderInlineAttachList();
        modal.classList.add('open');
      };
      dBtn.onclick = async () => {
        if (!confirm('Bạn chắc chắn muốn xóa mục này?')) return;
        await fetch('/api/blocks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ blockId, deleted: true })
        });
        window.location.reload();
      };
      tr.appendChild(td);
    });
  }

  // Gắn cho các bài viết động từ Server (sau 250ms để renderDynamicPosts hoàn tất)
  setTimeout(() => {
    document.querySelectorAll('[data-server-post-id]').forEach((el) => {
      if (el.tagName === 'TR') {
        const theadRow = el.closest('table')?.querySelector('thead tr');
        if (theadRow && !theadRow.querySelector('.admin-action-th')) {
          const th = document.createElement('th');
          th.className = 'admin-action-th';
          th.textContent = 'Thao tác';
          theadRow.appendChild(th);
        }
        const td = document.createElement('td');
        td.style.whiteSpace = 'nowrap';
        td.innerHTML = `
          <button type="button" style="background:#0284c7;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;margin-right:4px;">✏️ Sửa</button>
          <button type="button" style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:4px;font-size:0.78rem;cursor:pointer;font-weight:600;">🗑️ Xóa</button>
        `;
        const [eBtn, dBtn] = td.querySelectorAll('button');
        eBtn.onclick = () => {
          activeEditTarget = { postId: el.dataset.serverPostId };
          const isWork = page === 'lich-lam-viec.html';
          document.getElementById('inlineEditBodyLabel').textContent = isWork ? '☀️ Buổi sáng' : 'Nội dung';
          document.getElementById('inlineEditAfternoonWrap').style.display = isWork ? 'block' : 'none';
          document.getElementById('inlineEditImgWrap').style.display = 'none';
          document.getElementById('inlineEditTitle').value = el.querySelector('.doc-title-cell')?.textContent.trim() || '';
          document.getElementById('inlineEditBody').value = (el.querySelector('.server-post-morning') || el.querySelector('.server-post-body'))?.innerText.trim() || '';
          if (isWork) {
            const aft = el.querySelector('.server-post-afternoon')?.innerText.trim() || '';
            document.getElementById('inlineEditAfternoon').value = aft === '—' ? '' : aft;
          }
          inlineAttachments = Array.from(el.querySelectorAll('a[download]')).map(a => ({ name: a.getAttribute('download') || a.textContent.replace('📎 Tải tệp: ', '').trim(), url: a.getAttribute('href') }));
          document.getElementById('inlineEditAttachFile').value = '';
          document.getElementById('inlineEditAttachStatus').textContent = '';
          renderInlineAttachList();
          modal.classList.add('open');
        };
        dBtn.onclick = async () => {
          if (!confirm('Bạn chắc chắn muốn xóa văn bản này?')) return;
          await fetch('/api/posts/' + el.dataset.serverPostId, { method: 'DELETE' });
          window.location.reload();
        };
        el.appendChild(td);
      } else {
        attachAdminBar(el, { postId: el.dataset.serverPostId });
      }
    });
  }, 300);
})();


function startBannerDynamicSlider() {
  const dynWrap = document.querySelector('.banner-dynamic-photos');
  if (!dynWrap) return;
  const imgs = dynWrap.querySelectorAll('img');
  if (!imgs.length) return;
  if (window._bannerDynTimer) clearInterval(window._bannerDynTimer);
  let idx = 0;
  imgs.forEach((img, i) => img.classList.toggle('active', i === 0));
  if (imgs.length > 1) {
    window._bannerDynTimer = setInterval(() => {
      imgs[idx].classList.remove('active');
      idx = (idx + 1) % imgs.length;
      imgs[idx].classList.add('active');
    }, 5500);
  }
}
document.addEventListener('DOMContentLoaded', startBannerDynamicSlider);


/* Bộ lọc Tài nguyên: Tài liệu (Ôn tập, SKKN, AI) & Bài giảng E-Learning (Lớp 1 - Lớp 9) */
document.addEventListener('DOMContentLoaded', () => {
  const secTL = document.getElementById('secTaiLieu');
  const secBG = document.getElementById('secBaiGiang');
  if (!secTL || !secBG) return;

  const tabBtns = document.querySelectorAll('[data-res-tab]');
  const docBtns = document.querySelectorAll('[data-doc-group]');
  const gradeSel = document.getElementById('resGradeSelect');

  function setMainTab(tab) {
    tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.resTab === tab));
    secTL.style.display = tab === 'all' || tab === 'tai-lieu' ? 'block' : 'none';
    secBG.style.display = tab === 'all' || tab === 'bai-giang' ? 'block' : 'none';
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => setMainTab(btn.dataset.resTab)));

  docBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      docBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const grp = btn.dataset.docGroup;
      document.querySelectorAll('#taiLieuGrid .card').forEach((c) => {
        c.style.display = grp === 'all' || c.dataset.resGroup === grp ? 'block' : 'none';
      });
    });
  });

  gradeSel?.addEventListener('change', (e) => {
    const g = e.target.value;
    document.querySelectorAll('#baiGiangGrid .card').forEach((c) => {
      c.style.display = g === 'all' || c.dataset.resGrade === 'all' || c.dataset.resGrade === g ? 'block' : 'none';
    });
  });

  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab === 'tai-lieu' || urlTab === 'bai-giang') setMainTab(urlTab);
});


/* Hiển thị Danh sách Cán bộ, Giáo viên (Cơ cấu tổ chức) ở Giới thiệu */
window.filterStaffGroup = function (grp) {
  document.querySelectorAll('[data-staff-filter]').forEach(b => b.classList.toggle('active', b.dataset.staffFilter === grp));
  document.querySelectorAll('#staffGrid .staff-item-card').forEach(card => {
    if (grp === 'all') { card.style.display = ''; return; }
    const txt = (card.dataset.staffText || '').toLowerCase();
    let match = false;
    if (grp === 'dang') match = /đảng|chi bộ|bí thư/.test(txt);
    else if (grp === 'bgh') match = /giám hiệu|hiệu trưởng|phó hiệu trưởng|bgh/.test(txt);
    else if (grp === 'doan-the') match = /đoàn|công đoàn|liên đội|tổng phụ trách/.test(txt);
    else if (grp === 'to-cm') match = /tổ|khối|chuyên môn|giáo viên|khtn|khxh/.test(txt) || (!/đảng|chi bộ|giám hiệu|hiệu trưởng|đoàn|công đoàn/.test(txt));
    card.style.display = match ? '' : 'none';
  });
};

(async function loadPublicStaffGrid() {
  const grid = document.getElementById('staffGrid');
  if (!grid) return;
  try {
    const res = await fetch('/api/staff', { cache: 'no-store' });
    if (!res.ok) return;
    const list = await res.json();
    if (!list.length) return;
    grid.innerHTML = list.map((s) => `
      <div class="card staff-item-card" data-no-inline="1" data-staff-text="${((s.role || '') + ' ' + (s.unit || '')).replace(/"/g, '&quot;')}" style="text-align:center;padding:20px;">
        <img src="${s.photoUrl || 'assets/logo.png'}" alt="${s.name}" style="width:96px;height:96px;object-fit:cover;border-radius:50%;margin:0 auto 12px;border:3px solid var(--primary);">
        <h3 style="margin-bottom:4px;font-size:1.04rem;">${s.name}</h3>
        <div style="color:var(--primary);font-weight:700;font-size:0.86rem;margin-bottom:6px;">${s.role}${s.unit ? ' • ' + s.unit : ''}</div>
        <p style="font-size:0.86rem;">${s.bio || ''}</p>
      </div>
    `).join('');
  } catch {}
})();

(function initQuickScrollButtons() {
  if (document.getElementById('quickScrollWidget')) return;
  const wrap = document.createElement('div');
  wrap.id = 'quickScrollWidget';
  wrap.style.cssText = 'position:fixed;right:18px;bottom:22px;z-index:999;display:flex;flex-direction:column;gap:8px;';
  wrap.innerHTML = `
    <button type="button" id="btnScrollTop" title="Kéo lên đầu trang" style="width:42px;height:42px;border-radius:50%;border:2px solid #fff;background:var(--primary,#5b9e22);color:#fff;font-size:18px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;">⬆</button>
    <button type="button" id="btnScrollBot" title="Kéo xuống cuối trang" style="width:42px;height:42px;border-radius:50%;border:2px solid #fff;background:var(--primary-dark,#166534);color:#fff;font-size:18px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;">⬇</button>
  `;
  document.body.appendChild(wrap);
  document.getElementById('btnScrollTop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  document.getElementById('btnScrollBot').onclick = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
})();
