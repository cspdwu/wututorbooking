/**
 * js/admin.js
 * หน้าสถิติภาพรวม (StatsModule) และระบบผู้ดูแลระบบครบวงจร (AdminModule)
 * รองรับฟอนต์ Noto Sans Thai, การเพิ่ม/แก้ไขห้อง และการกำหนดเวลาเปิด-ปิดของแต่ละห้อง
 */

if (typeof Chart !== 'undefined') {
  Chart.defaults.font.family = "'Noto Sans Thai', sans-serif";
}

const CHART_PALETTE = [
  '#0d6efd', '#0d9488', '#6366f1', '#0284c7', '#f59e0b',
  '#ec4899', '#10b981', '#8b5cf6', '#f97316', '#14b8a6'
];

const StatsModule = {
  charts: {},

  init() {
    const btn = document.getElementById('btnRefreshPublicStats');
    if (btn) btn.addEventListener('click', () => this.loadPublicStats(true));
  },

  buildKpiCardsHtml(kpi) {
    const cards = [
      {
        label: 'ห้องทั้งหมด',
        value: `${kpi.totalRooms} ห้อง`,
        sub: 'อาคารติวเตอร์ เซ็นเตอร์',
        icon: 'bi-building',
        cls: 'kpi-blue'
      },
      {
        label: 'ห้องว่างวันนี้',
        value: `${kpi.availableRoomsToday} ห้อง`,
        sub: 'ยังมีช่วงเวลาว่างให้จอง',
        icon: 'bi-check-circle-fill',
        cls: 'kpi-emerald'
      },
      {
        label: 'ห้องที่มีการจองวันนี้',
        value: `${kpi.bookedRoomsToday} ห้อง`,
        sub: 'รายการจอง/ใช้งานวันนี้',
        icon: 'bi-calendar-check-fill',
        cls: 'kpi-sky'
      },
      {
        label: 'การจองทั้งหมด',
        value: `${kpi.totalBookings} ครั้ง`,
        sub: `เช็คเอาท์แล้ว ${kpi.checkedOutCount || 0} ครั้ง`,
        icon: 'bi-journal-bookmark-fill',
        cls: 'kpi-indigo'
      },
      {
        label: 'ยกเลิกโดยผู้จอง',
        value: `${kpi.cancelledByUser} ครั้ง`,
        sub: 'ผู้จองกดยกเลิกเอง/Admin',
        icon: 'bi-x-octagon-fill',
        cls: 'kpi-rose'
      },
      {
        label: 'ไม่มาเช็คอิน (Auto)',
        value: `${kpi.autoReleasedCount} ครั้ง`,
        sub: 'คืนห้องอัตโนมัติเกินกำหนด',
        icon: 'bi-hourglass-bottom',
        cls: 'kpi-amber'
      },
      {
        label: 'ห้องที่ใช้งานบ่อยที่สุด',
        value: kpi.mostUsedRoom,
        sub: kpi.mostUsedRoomCount > 0 ? `ใช้งาน ${kpi.mostUsedRoomCount} ครั้ง` : 'ยังไม่มีสถิติ',
        icon: 'bi-trophy-fill',
        cls: 'kpi-teal',
        wide: true
      }
    ];

    return cards.map((c) => `
      <div class="${c.wide ? 'col-12 col-md-6 col-xl-6' : 'col-6 col-md-4 col-xl-3'}">
        <div class="kpi-card ${c.cls} h-100">
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div class="kpi-label">${Utils.escapeHtml(c.label)}</div>
              <div class="kpi-value">${Utils.escapeHtml(c.value)}</div>
              <div class="kpi-sub">${Utils.escapeHtml(c.sub)}</div>
            </div>
            <div class="kpi-icon"><i class="bi ${c.icon}"></i></div>
          </div>
        </div>
      </div>`).join('');
  },

  renderChartSet(prefix, chartsData, store) {
    if (typeof Chart === 'undefined' || !chartsData) return;

    const makeChart = (canvasId, config) => {
      const ctx = document.getElementById(canvasId);
      if (!ctx) return;
      if (store[canvasId]) store[canvasId].destroy();
      store[canvasId] = new Chart(ctx, config);
    };

    const byRoom = chartsData.byRoom || [];
    makeChart(`${prefix}ChartByRoom`, {
      type: 'bar',
      data: {
        labels: byRoom.map((x) => x.label),
        datasets: [{
          label: 'จำนวนครั้งที่ใช้งาน',
          data: byRoom.map((x) => x.count),
          backgroundColor: byRoom.map((x, idx) => x.color || CHART_PALETTE[idx % CHART_PALETTE.length]),
          borderRadius: 8,
          maxBarThickness: 56
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    const byTopic = chartsData.byTopic || [];
    makeChart(`${prefix}ChartByTopic`, {
      type: 'doughnut',
      data: {
        labels: byTopic.map((x) => x.label),
        datasets: [{
          data: byTopic.map((x) => x.count),
          backgroundColor: CHART_PALETTE.slice(0, byTopic.length),
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });

    const bySchool = chartsData.bySchool || [];
    makeChart(`${prefix}ChartBySchool`, {
      type: 'bar',
      data: {
        labels: bySchool.map((x) => x.label),
        datasets: [{
          label: 'จำนวนครั้ง',
          data: bySchool.map((x) => x.count),
          backgroundColor: '#0284c7',
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    const byMonth = chartsData.byMonth || [];
    makeChart(`${prefix}ChartByMonth`, {
      type: 'line',
      data: {
        labels: byMonth.map((x) => x.label),
        datasets: [{
          label: 'จำนวนการจองรายเดือน',
          data: byMonth.map((x) => x.count),
          borderColor: '#0d9488',
          backgroundColor: 'rgba(13, 148, 136, 0.14)',
          fill: true,
          tension: 0.35,
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });
  },

  async loadPublicStats(showToast = false) {
    try {
      Utils.showLoading('กำลังโหลดสถิติการใช้ห้อง...');
      const data = await API.getDashboardStats();
      Utils.hideLoading();

      const kpiGrid = document.getElementById('publicStatsKpiGrid');
      const updatedEl = document.getElementById('publicStatsUpdatedAt');
      if (kpiGrid) kpiGrid.innerHTML = this.buildKpiCardsHtml(data.kpi);
      if (updatedEl) updatedEl.textContent = `อัปเดตล่าสุด: ${data.updatedAt}`;

      this.renderChartSet('public', data.charts, this.charts);
      if (showToast) Utils.toast('success', 'อัปเดตข้อมูลสถิติแล้ว');
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({ icon: 'error', title: 'โหลดสถิติไม่สำเร็จ', text: err.message });
    }
  }
};

const AdminModule = {
  SESSION_KEY: 'wu_tutor_admin_token',
  token: '',
  adminProfile: null,
  activeTab: 'dashboard',
  charts: {},
  adminRooms: [],
  adminBookings: [],
  editRoomModal: null,
  changePwdModal: null,

  init() {
    this.token = sessionStorage.getItem(this.SESSION_KEY) || '';

    const editRoomEl = document.getElementById('adminEditRoomModal');
    if (editRoomEl) this.editRoomModal = new bootstrap.Modal(editRoomEl);

    const pwdEl = document.getElementById('adminChangePasswordModal');
    if (pwdEl) this.changePwdModal = new bootstrap.Modal(pwdEl);

    this.populateRoomHourDropdowns();
    this.bindEvents();
  },

  populateRoomHourDropdowns() {
    const openSel = document.getElementById('editRoomOpenHour');
    const closeSel = document.getElementById('editRoomCloseHour');
    if (!openSel || !closeSel) return;

    let openHtml = '';
    for (let h = 0; h <= 23; h++) {
      const val = `${String(h).padStart(2, '0')}:00`;
      openHtml += `<option value="${val}">${val} น.</option>`;
    }
    openSel.innerHTML = openHtml;

    let closeHtml = '';
    for (let h = 1; h <= 24; h++) {
      const val = `${String(h).padStart(2, '0')}:00`;
      const label = h === 24 ? '00:00 น. (เที่ยงคืน)' : `${val} น.`;
      closeHtml += `<option value="${val}">${label}</option>`;
    }
    closeSel.innerHTML = closeHtml;
  },

  bindEvents() {
    document.getElementById('adminLoginForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    document.getElementById('btnAdminLogout')?.addEventListener('click', () => this.handleLogout());

    document.getElementById('btnAdminOpenChangePassword')?.addEventListener('click', () => {
      document.getElementById('adminChangePasswordForm')?.reset();
      this.changePwdModal?.show();
    });

    document.getElementById('adminChangePasswordForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleChangePassword();
    });

    document.querySelectorAll('#adminNavTabs .admin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchTab(btn.getAttribute('data-admin-tab')));
    });

    document.getElementById('btnAdminRefreshDashboard')?.addEventListener('click', () => this.loadAdminDashboard(true));

    document.getElementById('adminBookingFilterForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.loadAllBookings();
    });

    document.getElementById('btnAdminResetBookingFilter')?.addEventListener('click', () => {
      document.getElementById('adminBookingFilterForm')?.reset();
      this.loadAllBookings();
    });

    document.getElementById('btnAdminOpenAddRoom')?.addEventListener('click', () => this.openAddRoomModal());

    document.getElementById('adminEditRoomForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSaveRoom();
    });

    document.getElementById('adminAddBlackoutForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAddBlackout();
    });

    document.getElementById('adminAuditFilterForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.loadAuditLogs();
    });
  },

  async onEnterAdminView() {
    if (!this.token) {
      this.showLoginView();
      return;
    }

    try {
      Utils.showLoading('กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...');
      const res = await API.adminVerifySession(this.token);
      Utils.hideLoading();
      this.adminProfile = res.admin;
      this.showAdminPanel();
      await this.switchTab(this.activeTab || 'dashboard');
    } catch (err) {
      Utils.hideLoading();
      this.clearSession();
      this.showLoginView();
    }
  },

  showLoginView() {
    document.getElementById('adminLoginBox')?.classList.remove('d-none');
    document.getElementById('adminPanelBox')?.classList.add('d-none');
  },

  showAdminPanel() {
    document.getElementById('adminLoginBox')?.classList.add('d-none');
    document.getElementById('adminPanelBox')?.classList.remove('d-none');
    if (this.adminProfile) {
      const nameEl = document.getElementById('adminProfileName');
      const roleEl = document.getElementById('adminProfileRole');
      if (nameEl) nameEl.textContent = this.adminProfile.fullName;
      if (roleEl) roleEl.textContent = this.adminProfile.role;
    }
  },

  clearSession() {
    this.token = '';
    this.adminProfile = null;
    sessionStorage.removeItem(this.SESSION_KEY);
  },

  handleAuthError(err) {
    if (String(err && err.message || '').includes('UNAUTHORIZED')) {
      this.clearSession();
      this.showLoginView();
      Swal.fire({
        icon: 'warning',
        title: 'เซสชันหมดอายุ',
        text: 'กรุณาเข้าสู่ระบบผู้ดูแลระบบใหม่อีกครั้ง'
      });
      return true;
    }
    return false;
  },

  async handleLogin() {
    const username = document.getElementById('adminUsername').value.trim();
    const password = document.getElementById('adminPassword').value;

    if (!username || !password) {
      Swal.fire({ icon: 'warning', title: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
      return;
    }

    try {
      Utils.showLoading('กำลังเข้าสู่ระบบ...');
      const res = await API.adminLogin(username, password);
      Utils.hideLoading();

      this.token = res.token;
      this.adminProfile = res.admin;
      sessionStorage.setItem(this.SESSION_KEY, this.token);
      document.getElementById('adminPassword').value = '';

      Utils.toast('success', `ยินดีต้อนรับ ${res.admin.fullName}`);
      this.showAdminPanel();
      await this.switchTab('dashboard');
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({ icon: 'error', title: 'เข้าสู่ระบบไม่สำเร็จ', text: err.message });
    }
  },

  async handleLogout() {
    try {
      if (this.token) await API.adminLogout(this.token);
    } catch (e) {
      // ละเว้นข้อผิดพลาดตอนเคลียร์ฝั่งเซิร์ฟเวอร์
    }
    this.clearSession();
    this.showLoginView();
    Utils.toast('info', 'ออกจากระบบผู้ดูแลระบบแล้ว');
  },

  async handleChangePassword() {
    const currentPassword = document.getElementById('adminCurrentPassword').value;
    const newPassword = document.getElementById('adminNewPassword').value;
    const confirmPassword = document.getElementById('adminConfirmPassword').value;

    if (newPassword.length < 8) {
      Swal.fire({ icon: 'warning', title: 'รหัสผ่านสั้นเกินไป', text: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร' });
      return;
    }
    if (newPassword !== confirmPassword) {
      Swal.fire({ icon: 'warning', title: 'รหัสผ่านไม่ตรงกัน', text: 'กรุณายืนยันรหัสผ่านใหม่ให้ตรงกัน' });
      return;
    }

    try {
      Utils.showLoading('กำลังเปลี่ยนรหัสผ่าน...');
      await API.adminChangePassword(this.token, { currentPassword, newPassword });
      Utils.hideLoading();
      this.changePwdModal?.hide();
      Swal.fire({ icon: 'success', title: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'เปลี่ยนรหัสผ่านไม่สำเร็จ', text: err.message });
      }
    }
  },

  async switchTab(tabName) {
    this.activeTab = tabName;
    document.querySelectorAll('#adminNavTabs .admin-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-admin-tab') === tabName);
    });
    document.querySelectorAll('.admin-tab-pane').forEach((pane) => {
      pane.classList.toggle('d-none', pane.id !== `admin-pane-${tabName}`);
    });

    if (tabName === 'dashboard') {
      await this.loadAdminDashboard(false);
    } else if (tabName === 'bookings') {
      const ok = await this.ensureAdminRoomsLoaded();
      if (ok) await this.loadAllBookings();
    } else if (tabName === 'rooms') {
      await this.loadAdminRooms();
    } else if (tabName === 'blackouts') {
      const ok = await this.ensureAdminRoomsLoaded();
      if (ok) await this.loadBlackouts();
    } else if (tabName === 'audit') {
      await this.loadAuditLogs();
    }
  },

  async loadAdminDashboard(showToast = false) {
    try {
      Utils.showLoading('กำลังโหลด Dashboard ผู้ดูแลระบบ...');
      const data = await API.getDashboardStats();
      Utils.hideLoading();

      const kpiGrid = document.getElementById('adminDashboardKpiGrid');
      if (kpiGrid) kpiGrid.innerHTML = StatsModule.buildKpiCardsHtml(data.kpi);
      StatsModule.renderChartSet('admin', data.charts, this.charts);
      if (showToast) Utils.toast('success', 'อัปเดตข้อมูล Dashboard แล้ว');
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({ icon: 'error', title: 'โหลด Dashboard ไม่สำเร็จ', text: err.message });
    }
  },

  async ensureAdminRoomsLoaded() {
    if (this.adminRooms.length > 0) return true;
    try {
      const data = await API.adminGetRooms(this.token);
      this.adminRooms = (data && data.rooms) ? data.rooms : [];
      this.populateAdminRoomSelects();
      return true;
    } catch (err) {
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'โหลดข้อมูลห้องไม่สำเร็จ', text: err.message });
      }
      return false;
    }
  },

  populateAdminRoomSelects() {
    const filterSel = document.getElementById('adminFilterRoom');
    const blackoutSel = document.getElementById('adminBlackoutRoomId');
    if (filterSel) {
      filterSel.innerHTML = '<option value="">ทุกห้อง</option>' +
        this.adminRooms.map((r) => `<option value="${Utils.escapeHtml(r.roomId)}">${Utils.escapeHtml(r.roomName)}</option>`).join('');
    }
    if (blackoutSel) {
      blackoutSel.innerHTML = '<option value="ALL">ทุกห้อง (ปิดทั้งอาคาร)</option>' +
        this.adminRooms.map((r) => `<option value="${Utils.escapeHtml(r.roomId)}">${Utils.escapeHtml(r.roomName)}</option>`).join('');
    }
  },

  async loadAllBookings() {
    const filters = {
      date: document.getElementById('adminFilterDate')?.value || '',
      roomId: document.getElementById('adminFilterRoom')?.value || '',
      status: document.getElementById('adminFilterStatus')?.value || '',
      keyword: document.getElementById('adminFilterKeyword')?.value.trim() || ''
    };

    try {
      Utils.showLoading('กำลังโหลดรายการจองทั้งหมด...');
      const data = await API.adminGetAllBookings(this.token, filters);
      Utils.hideLoading();

      this.adminBookings = (data && data.bookings) ? data.bookings : [];
      const countEl = document.getElementById('adminBookingsCount');
      if (countEl) countEl.textContent = `พบทั้งหมด ${this.adminBookings.length} รายการ`;
      this.renderAdminBookingsTable();
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'โหลดรายการจองไม่สำเร็จ', text: err.message });
      }
    }
  },

  renderAdminBookingsTable() {
    const tbody = document.getElementById('adminBookingsTbody');
    if (!tbody) return;

    if (this.adminBookings.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">ไม่พบรายการจองตามเงื่อนไขที่เลือก</td></tr>';
      return;
    }

    tbody.innerHTML = this.adminBookings.map((bk) => {
      const photos = [];
      if (bk.checkInPhotoUrl) {
        photos.push(`<a href="${Utils.escapeHtml(bk.checkInPhotoUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-outline-success rounded-pill">ภาพเข้า</a>`);
      }
      if (bk.checkOutPhotoUrl) {
        photos.push(`<a href="${Utils.escapeHtml(bk.checkOutPhotoUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-outline-primary rounded-pill">ภาพออก</a>`);
      }

      return `
        <tr>
          <td class="small fw-semibold text-nowrap">${Utils.escapeHtml(bk.bookingId)}</td>
          <td class="small">
            <div class="fw-bold">${Utils.escapeHtml(bk.roomName)}</div>
            <div class="text-muted">${Utils.escapeHtml(Utils.formatThaiDate(bk.bookingDate))}</div>
            <div class="text-primary fw-semibold">${Utils.escapeHtml(bk.startTime)}–${Utils.escapeHtml(bk.displayEndTime)} น.</div>
          </td>
          <td class="small">
            <div class="fw-semibold">${Utils.escapeHtml(bk.fullName)}</div>
            <div class="text-muted">${Utils.escapeHtml(bk.studentId)} | ${Utils.escapeHtml(bk.phone)}</div>
            <div class="text-muted">${Utils.escapeHtml(bk.school)}</div>
          </td>
          <td class="small">
            <div><span class="badge bg-light text-dark border">${Utils.escapeHtml(bk.topicType)}</span> ${Utils.escapeHtml(bk.activityName)}</div>
            <div class="text-muted">${bk.attendees} คน | ที่ปรึกษา: ${Utils.escapeHtml(bk.advisor)}</div>
          </td>
          <td class="small text-nowrap">${photos.length ? `<div class="d-flex flex-column gap-1">${photos.join('')}</div>` : '<span class="text-muted">-</span>'}</td>
          <td>${MyBookingModule.getStatusBadgeHtml(bk.status)}</td>
          <td class="text-end text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-primary rounded-pill btn-admin-change-status" data-booking-id="${Utils.escapeHtml(bk.bookingId)}">
              <i class="bi bi-arrow-left-right me-1"></i>เปลี่ยนสถานะ
            </button>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.btn-admin-change-status').forEach((btn) => {
      btn.addEventListener('click', () => this.openChangeStatusDialog(btn.getAttribute('data-booking-id')));
    });
  },

  async openChangeStatusDialog(bookingId) {
    const bk = this.adminBookings.find((b) => b.bookingId === bookingId);
    if (!bk) return;

    const statusOptions = [
      'จอง',
      'เช็คอินแล้ว',
      'เช็คเอาท์แล้ว',
      'ยกเลิก',
      'ไม่มาเช็คอิน (ยกเลิกอัตโนมัติ)'
    ];

    const { value: formValues } = await Swal.fire({
      title: `เปลี่ยนสถานะ (${bk.bookingId})`,
      html: `
        <div class="text-start small mb-3 bg-light p-2 rounded-3">
          <div><strong>ห้อง:</strong> ${Utils.escapeHtml(bk.roomName)} | ${Utils.escapeHtml(bk.bookingDate)} (${Utils.escapeHtml(bk.startTime)}–${Utils.escapeHtml(bk.displayEndTime)} น.)</div>
          <div><strong>ผู้จอง:</strong> ${Utils.escapeHtml(bk.fullName)}</div>
        </div>
        <div class="text-start mb-2">
          <label class="form-label small fw-semibold">เลือกสถานะใหม่</label>
          <select id="swalNewStatus" class="form-select">
            ${statusOptions.map((st) => `<option value="${st}" ${bk.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="text-start">
          <label class="form-label small fw-semibold">หมายเหตุ (บันทึกใน Audit Log)</label>
          <input id="swalStatusNote" class="form-control" placeholder="เช่น เจ้าหน้าที่ตรวจสอบหน้างานแล้ว" />
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'บันทึกสถานะ',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => ({
        newStatus: document.getElementById('swalNewStatus').value,
        note: document.getElementById('swalStatusNote').value.trim()
      })
    });

    if (!formValues) return;

    try {
      Utils.showLoading('กำลังอัปเดตสถานะการจอง...');
      await API.adminUpdateBookingStatus(this.token, {
        bookingId,
        newStatus: formValues.newStatus,
        note: formValues.note
      });
      Utils.hideLoading();
      Utils.toast('success', 'อัปเดตสถานะเรียบร้อยแล้ว');
      await this.loadAllBookings();
      CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'อัปเดตไม่สำเร็จ', text: err.message });
      }
    }
  },

  async loadAdminRooms() {
    try {
      Utils.showLoading('กำลังโหลดข้อมูลห้อง...');
      const data = await API.adminGetRooms(this.token);
      Utils.hideLoading();
      this.adminRooms = (data && data.rooms) ? data.rooms : [];
      this.populateAdminRoomSelects();
      this.renderAdminRoomsTable();
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'โหลดข้อมูลห้องไม่สำเร็จ', text: err.message });
      }
    }
  },

  renderAdminRoomsTable() {
    const tbody = document.getElementById('adminRoomsTbody');
    if (!tbody) return;

    if (this.adminRooms.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">ยังไม่มีข้อมูลห้องในระบบ</td></tr>';
      return;
    }

    tbody.innerHTML = this.adminRooms.map((r) => `
      <tr>
        <td class="small fw-semibold">${Utils.escapeHtml(r.roomId)}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="room-color-bar" style="background-color: ${Utils.escapeHtml(r.color)};"></span>
            <span class="fw-bold">${Utils.escapeHtml(r.roomName)}</span>
          </div>
        </td>
        <td class="small">${r.capacity} คน</td>
        <td class="small">${Utils.escapeHtml(r.displayOpenCloseTime || r.openCloseTime)}</td>
        <td class="small">${r.autoReleaseMinutes} นาที</td>
        <td>
          <span class="badge rounded-pill ${r.status === 'เปิดใช้งาน' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}">${Utils.escapeHtml(r.status)}</span>
        </td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-primary rounded-pill btn-admin-edit-room" data-room-id="${Utils.escapeHtml(r.roomId)}">
            <i class="bi bi-pencil-square me-1"></i>แก้ไข
          </button>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('.btn-admin-edit-room').forEach((btn) => {
      btn.addEventListener('click', () => this.openEditRoomModal(btn.getAttribute('data-room-id')));
    });
  },

  openAddRoomModal() {
    document.getElementById('adminEditRoomForm')?.reset();
    document.getElementById('editRoomId').value = '';
    document.getElementById('editRoomCapacity').value = 12;
    document.getElementById('editRoomAutoRelease').value = 10;
    document.getElementById('editRoomStatus').value = 'เปิดใช้งาน';
    document.getElementById('editRoomOpenHour').value = '09:00';
    document.getElementById('editRoomCloseHour').value = '24:00';
    document.getElementById('editRoomColor').value = '#0EA5E9';
    document.getElementById('editRoomManager').value = 'เจ้าหน้าที่อาคารติวเตอร์ เซ็นเตอร์';

    const titleEl = document.getElementById('adminRoomModalTitle');
    if (titleEl) titleEl.innerHTML = '<i class="bi bi-plus-circle me-2"></i>เพิ่มห้องใหม่';

    this.editRoomModal?.show();
  },

  openEditRoomModal(roomId) {
    const r = this.adminRooms.find((x) => x.roomId === roomId);
    if (!r) return;

    const openHourNum = r.openHour !== undefined ? Number(r.openHour) : 9;
    const closeHourNum = r.closeHour !== undefined ? Number(r.closeHour) : 24;
    const openVal = `${String(openHourNum).padStart(2, '0')}:00`;
    const closeVal = `${String(closeHourNum).padStart(2, '0')}:00`;

    document.getElementById('editRoomId').value = r.roomId;
    document.getElementById('editRoomName').value = r.roomName;
    document.getElementById('editRoomCapacity').value = r.capacity;
    document.getElementById('editRoomAutoRelease').value = r.autoReleaseMinutes || 10;
    document.getElementById('editRoomStatus').value = r.status;
    document.getElementById('editRoomOpenHour').value = openVal;
    document.getElementById('editRoomCloseHour').value = closeVal;
    document.getElementById('editRoomColor').value = r.color || '#0D6EFD';
    document.getElementById('editRoomManager').value = r.manager || '';
    document.getElementById('editRoomImageUrl').value = r.imageUrl || '';
    document.getElementById('editRoomEquipment').value = r.equipment || '';
    document.getElementById('editRoomDescription').value = r.description || '';

    const titleEl = document.getElementById('adminRoomModalTitle');
    if (titleEl) titleEl.innerHTML = `<i class="bi bi-door-open me-2"></i>แก้ไขข้อมูลห้อง (${Utils.escapeHtml(r.roomId)})`;

    this.editRoomModal?.show();
  },

  async handleSaveRoom() {
    const roomId = document.getElementById('editRoomId').value.trim();
    const isNewRoom = !roomId;
    const openHourStr = document.getElementById('editRoomOpenHour').value;
    const closeHourStr = document.getElementById('editRoomCloseHour').value;

    const openNum = parseInt(openHourStr.split(':')[0], 10);
    const closeNum = parseInt(closeHourStr.split(':')[0], 10);
    if (openNum >= closeNum) {
      Swal.fire({
        icon: 'warning',
        title: 'ช่วงเวลาไม่ถูกต้อง',
        text: 'เวลาเปิดให้จองต้องน้อยกว่าเวลาปิดให้จอง'
      });
      return;
    }

    const payload = {
      roomId: roomId,
      roomName: document.getElementById('editRoomName').value.trim(),
      capacity: parseInt(document.getElementById('editRoomCapacity').value, 10),
      autoReleaseMinutes: parseInt(document.getElementById('editRoomAutoRelease').value, 10),
      status: document.getElementById('editRoomStatus').value,
      openCloseTime: `${openHourStr}-${closeHourStr}`,
      color: document.getElementById('editRoomColor').value,
      manager: document.getElementById('editRoomManager').value.trim(),
      imageUrl: document.getElementById('editRoomImageUrl').value.trim(),
      equipment: document.getElementById('editRoomEquipment').value.trim(),
      description: document.getElementById('editRoomDescription').value.trim()
    };

    try {
      Utils.showLoading(isNewRoom ? 'กำลังเพิ่มห้องใหม่...' : 'กำลังบันทึกข้อมูลห้อง...');
      if (isNewRoom) {
        await API.adminAddRoom(this.token, payload);
      } else {
        await API.adminUpdateRoom(this.token, payload);
      }
      Utils.hideLoading();

      this.editRoomModal?.hide();
      Utils.toast('success', isNewRoom ? 'เพิ่มห้องใหม่เรียบร้อยแล้ว' : 'บันทึกข้อมูลห้องเรียบร้อยแล้ว');
      await this.loadAdminRooms();
      await App.refreshPublicRooms();
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'บันทึกไม่สำเร็จ', text: err.message });
      }
    }
  },

  async loadBlackouts() {
    try {
      Utils.showLoading('กำลังโหลดวันปิดทำการ...');
      const data = await API.adminGetBlackoutDates(this.token);
      Utils.hideLoading();

      const list = (data && data.blackouts) ? data.blackouts : [];
      const tbody = document.getElementById('adminBlackoutsTbody');
      if (!tbody) return;

      if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">ยังไม่มีรายการวันปิดทำการ</td></tr>';
        return;
      }

      const roomNameMap = { ALL: 'ทุกห้อง (ปิดทั้งอาคาร)' };
      this.adminRooms.forEach((r) => {
        roomNameMap[r.roomId.toUpperCase()] = r.roomName;
      });

      tbody.innerHTML = list.map((b) => `
        <tr>
          <td class="small fw-semibold">${Utils.escapeHtml(b.blackoutId)}</td>
          <td class="small">${Utils.escapeHtml(roomNameMap[b.roomId] || b.roomId)}</td>
          <td class="small fw-semibold text-danger">${Utils.escapeHtml(Utils.formatThaiDate(b.blackoutDate))}</td>
          <td class="small">${Utils.escapeHtml(b.reason)}</td>
          <td class="text-end">
            <button type="button" class="btn btn-sm btn-outline-danger rounded-pill btn-admin-del-blackout" data-id="${Utils.escapeHtml(b.blackoutId)}">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>`).join('');

      tbody.querySelectorAll('.btn-admin-del-blackout').forEach((btn) => {
        btn.addEventListener('click', () => this.handleDeleteBlackout(btn.getAttribute('data-id')));
      });
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'โหลดวันปิดทำการไม่สำเร็จ', text: err.message });
      }
    }
  },

  async handleAddBlackout() {
    const roomId = document.getElementById('adminBlackoutRoomId').value;
    const blackoutDate = document.getElementById('adminBlackoutDate').value;
    const reason = document.getElementById('adminBlackoutReason').value.trim();

    if (!blackoutDate || !reason) {
      Swal.fire({ icon: 'warning', title: 'กรุณากรอกวันที่และเหตุผลให้ครบถ้วน' });
      return;
    }

    try {
      Utils.showLoading('กำลังเพิ่มวันปิดทำการ...');
      await API.adminAddBlackoutDate(this.token, { roomId, blackoutDate, reason });
      Utils.hideLoading();
      document.getElementById('adminAddBlackoutForm')?.reset();
      Utils.toast('success', 'เพิ่มวันปิดทำการเรียบร้อยแล้ว');
      await this.loadBlackouts();
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'เพิ่มไม่สำเร็จ', text: err.message });
      }
    }
  },

  async handleDeleteBlackout(blackoutId) {
    const confirmRes = await Swal.fire({
      icon: 'warning',
      title: 'ลบวันปิดทำการนี้?',
      text: `รหัส ${blackoutId} จะถูกลบและเปิดให้จองตามปกติ`,
      showCancelButton: true,
      confirmButtonText: 'ยืนยันลบ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#dc3545'
    });
    if (!confirmRes.isConfirmed) return;

    try {
      Utils.showLoading('กำลังลบวันปิดทำการ...');
      await API.adminDeleteBlackoutDate(this.token, blackoutId);
      Utils.hideLoading();
      Utils.toast('success', 'ลบวันปิดทำการแล้ว');
      await this.loadBlackouts();
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'ลบไม่สำเร็จ', text: err.message });
      }
    }
  },

  async loadAuditLogs() {
    const filters = {
      date: document.getElementById('adminAuditDate')?.value || '',
      action: document.getElementById('adminAuditAction')?.value || '',
      limit: 250
    };

    try {
      Utils.showLoading('กำลังโหลดประวัติ Audit Logs...');
      const data = await API.adminGetAuditLogs(this.token, filters);
      Utils.hideLoading();

      const logs = (data && data.logs) ? data.logs : [];
      const tbody = document.getElementById('adminAuditTbody');
      if (!tbody) return;

      if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">ไม่พบประวัติการทำงาน</td></tr>';
        return;
      }

      tbody.innerHTML = logs.map((l) => `
        <tr>
          <td class="small text-nowrap text-muted">${Utils.escapeHtml(l.timestamp)}</td>
          <td class="small fw-semibold">${Utils.escapeHtml(l.actor)}</td>
          <td><span class="badge bg-light text-dark border rounded-pill">${Utils.escapeHtml(l.action)}</span></td>
          <td class="small text-nowrap">${Utils.escapeHtml(l.targetId)}</td>
          <td class="small">${Utils.escapeHtml(l.detail)}</td>
        </tr>`).join('');
    } catch (err) {
      Utils.hideLoading();
      if (!this.handleAuthError(err)) {
        Swal.fire({ icon: 'error', title: 'โหลด Audit Logs ไม่สำเร็จ', text: err.message });
      }
    }
  }
};
