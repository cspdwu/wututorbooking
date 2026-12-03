/**
 * js/mybooking.js
 * หน้า "รายการจองของฉัน" (ค้นหาด้วยอีเมล + รหัสนักศึกษา 8 หลัก),
 * แก้ไขวันที่/เวลา, ยกเลิกการจอง และระบบกล้องถ่ายภาพสด WebRTC (Check-in / Check-out)
 */

const MyBookingModule = {
  lastCredentials: null,
  bookings: [],
  editModal: null,
  cameraModal: null,

  // สถานะสำหรับ Modal แก้ไขวัน-เวลา
  editingBooking: null,
  editRoomAvailability: null,

  // สถานะสำหรับกล้องถ่ายภาพสด WebRTC
  activeCameraBooking: null,
  activeCameraMode: 'checkin', // 'checkin' | 'checkout'
  mediaStream: null,
  currentFacingMode: 'environment',
  capturedDataUrl: '',

  init() {
    const editModalEl = document.getElementById('editBookingModal');
    if (editModalEl) {
      this.editModal = new bootstrap.Modal(editModalEl);
    }

    const camModalEl = document.getElementById('cameraCaptureModal');
    if (camModalEl) {
      this.cameraModal = new bootstrap.Modal(camModalEl);
      camModalEl.addEventListener('hidden.bs.modal', () => {
        this.stopCameraStream();
      });
    }

    this.bindEvents();
  },

  bindEvents() {
    const searchForm = document.getElementById('myBookingSearchForm');
    const studentIdInput = document.getElementById('searchMyStudentId');
    const refreshBtn = document.getElementById('btnRefreshMyBookings');

    // บังคับกรอกเฉพาะตัวเลขในรหัสนักศึกษา
    if (studentIdInput) {
      studentIdInput.addEventListener('input', () => {
        studentIdInput.value = studentIdInput.value.replace(/\D/g, '');
      });
    }

    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSearch();
      });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        if (this.lastCredentials) {
          this.fetchMyBookings(this.lastCredentials.email, this.lastCredentials.studentId, true);
        }
      });
    }

    // เหตุการณ์ใน Modal แก้ไขวัน-เวลา
    const editDateInput = document.getElementById('editBookingDate');
    const editStartSelect = document.getElementById('editBookingStartTime');
    const editForm = document.getElementById('editBookingForm');

    if (editDateInput) {
      editDateInput.addEventListener('change', () => {
        if (editDateInput.value && this.editingBooking) {
          this.loadEditRoomAvailability(editDateInput.value);
        }
      });
    }

    if (editStartSelect) {
      editStartSelect.addEventListener('change', () => {
        this.populateEditEndTimeOptions();
      });
    }

    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSaveEdit();
      });
    }

    // เหตุการณ์ใน Modal กล้องถ่ายภาพสด WebRTC
    const btnSwitchCam = document.getElementById('btnSwitchCamera');
    const btnTakePhoto = document.getElementById('btnTakePhoto');
    const btnRetake = document.getElementById('btnRetakePhoto');
    const btnSubmitPhoto = document.getElementById('btnSubmitPhoto');

    if (btnSwitchCam) {
      btnSwitchCam.addEventListener('click', () => {
        this.currentFacingMode = this.currentFacingMode === 'environment' ? 'user' : 'environment';
        this.startCameraStream();
      });
    }

    if (btnTakePhoto) {
      btnTakePhoto.addEventListener('click', () => this.captureFrameWithWatermark());
    }

    if (btnRetake) {
      btnRetake.addEventListener('click', () => this.resetCameraToLiveView());
    }

    if (btnSubmitPhoto) {
      btnSubmitPhoto.addEventListener('click', () => this.submitCheckInOrOutPhoto());
    }
  },

  async handleSearch() {
    const emailEl = document.getElementById('searchMyEmail');
    const sidEl = document.getElementById('searchMyStudentId');
    const email = (emailEl ? emailEl.value : '').trim().toLowerCase();
    const studentId = (sidEl ? sidEl.value : '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Swal.fire({ icon: 'warning', title: 'รูปแบบอีเมลไม่ถูกต้อง', text: 'กรุณากรอกอีเมลที่ใช้ในการจองห้อง' });
      return;
    }

    if (!/^\d{8}$/.test(studentId)) {
      Swal.fire({ icon: 'warning', title: 'รหัสนักศึกษาไม่ถูกต้อง', text: 'กรุณากรอกรหัสนักศึกษาเป็นตัวเลขครบ 8 หลัก' });
      return;
    }

    await this.fetchMyBookings(email, studentId, false);
  },

  async fetchMyBookings(email, studentId, showToast = false) {
    try {
      Utils.showLoading('กำลังค้นหารายการจองของท่าน...');
      const data = await API.getMyBookings(email, studentId);
      Utils.hideLoading();

      this.lastCredentials = { email, studentId };
      this.bookings = (data && data.bookings) ? data.bookings : [];
      this.renderBookingsList(data);

      const refreshBtn = document.getElementById('btnRefreshMyBookings');
      if (refreshBtn) refreshBtn.classList.remove('d-none');

      if (showToast) {
        Utils.toast('success', 'อัปเดตรายการจองแล้ว');
      }
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: 'ค้นหาไม่สำเร็จ',
        text: err.message
      });
    }
  },

  getStatusBadgeHtml(status) {
    switch (status) {
      case 'จอง':
        return '<span class="badge status-badge status-booked"><i class="bi bi-calendar-check me-1"></i>จอง</span>';
      case 'เช็คอินแล้ว':
        return '<span class="badge status-badge status-checkedin"><i class="bi bi-door-open-fill me-1"></i>เช็คอินแล้ว</span>';
      case 'เช็คเอาท์แล้ว':
        return '<span class="badge status-badge status-checkedout"><i class="bi bi-check-circle-fill me-1"></i>เช็คเอาท์แล้ว</span>';
      case 'ยกเลิก':
        return '<span class="badge status-badge status-cancelled"><i class="bi bi-x-circle-fill me-1"></i>ยกเลิก</span>';
      case 'ไม่มาเช็คอิน (ยกเลิกอัตโนมัติ)':
        return '<span class="badge status-badge status-autoreleased"><i class="bi bi-clock-history me-1"></i>ไม่มาเช็คอิน (ยกเลิกอัตโนมัติ)</span>';
      default:
        return `<span class="badge bg-secondary rounded-pill">${Utils.escapeHtml(status)}</span>`;
    }
  },

  renderBookingsList(data) {
    const container = document.getElementById('myBookingsResultContainer');
    if (!container) return;

    const list = (data && data.bookings) ? data.bookings : [];
    if (list.length === 0) {
      container.innerHTML = `
        <div class="card border-0 shadow-sm rounded-4 p-5 text-center">
          <div class="display-6 text-muted mb-2"><i class="bi bi-inbox"></i></div>
          <h4 class="h6 fw-bold mb-1">ไม่พบรายการจอง</h4>
          <p class="small text-muted mb-3">ไม่พบข้อมูลการจองที่ตรงกับอีเมล <strong>${Utils.escapeHtml(data.email)}</strong> และรหัสนักศึกษา <strong>${Utils.escapeHtml(data.studentId)}</strong></p>
          <div>
            <button type="button" class="btn btn-gradient-primary rounded-pill px-4" onclick="App.navigateTo('booking')">
              <i class="bi bi-calendar-plus me-1"></i>ไปหน้าจองห้อง
            </button>
          </div>
        </div>`;
      return;
    }

    let html = `
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div class="small text-muted">
          พบทั้งหมด <strong>${list.length}</strong> รายการ สำหรับ <strong>${Utils.escapeHtml(list[0].fullName)}</strong> (${Utils.escapeHtml(data.studentId)})
        </div>
        <div class="small text-muted"><i class="bi bi-clock me-1"></i>เวลาเซิร์ฟเวอร์: ${Utils.escapeHtml(data.serverTime)}</div>
      </div>
      <div class="row g-3">`;

    list.forEach((bk) => {
      const timeRange = `${bk.startTime} – ${bk.displayEndTime} น.`;
      const actionButtons = [];

      if (bk.canCheckIn) {
        actionButtons.push(`
          <button type="button" class="btn btn-success rounded-pill px-3 fw-semibold btn-action-checkin" data-booking-id="${Utils.escapeHtml(bk.bookingId)}">
            <i class="bi bi-camera-fill me-1"></i>เช็คอิน (ถ่ายภาพสด)
          </button>`);
      }

      if (bk.canCheckOut) {
        actionButtons.push(`
          <button type="button" class="btn btn-primary rounded-pill px-3 fw-semibold btn-action-checkout" data-booking-id="${Utils.escapeHtml(bk.bookingId)}">
            <i class="bi bi-camera-fill me-1"></i>เช็คเอาท์ (ถ่ายภาพสด)
          </button>`);
      }

      if (bk.canEdit) {
        actionButtons.push(`
          <button type="button" class="btn btn-outline-primary rounded-pill px-3 btn-action-edit" data-booking-id="${Utils.escapeHtml(bk.bookingId)}">
            <i class="bi bi-pencil-square me-1"></i>แก้ไขวัน/เวลา
          </button>`);
      }

      if (bk.canCancel) {
        actionButtons.push(`
          <button type="button" class="btn btn-outline-danger rounded-pill px-3 btn-action-cancel" data-booking-id="${Utils.escapeHtml(bk.bookingId)}">
            <i class="bi bi-x-circle me-1"></i>ยกเลิกการจอง
          </button>`);
      }

      let helperNote = '';
      if (bk.status === 'จอง' && !bk.canCheckIn) {
        helperNote = `
          <div class="alert alert-light border rounded-3 py-2 px-3 small mb-0 mt-3">
            <i class="bi bi-camera text-primary me-1"></i>
            ช่วงเวลาเปิดเช็คอินด้วยภาพถ่ายสด: <strong>${Utils.escapeHtml(Utils.formatThaiDate(bk.bookingDate))} เวลา ${Utils.escapeHtml(bk.checkInWindowText)}</strong>
          </div>`;
      } else if (bk.status === 'จอง' && bk.canCheckIn) {
        helperNote = `
          <div class="alert alert-success border-0 rounded-3 py-2 px-3 small mb-0 mt-3">
            <i class="bi bi-bell-fill me-1"></i>
            <strong>เปิดให้เช็คอินแล้ว!</strong> กรุณากดปุ่มเช็คอินและถ่ายภาพสภาพห้องภายในเวลา <strong>${Utils.escapeHtml(bk.checkInWindowText)}</strong> เพื่อป้องกันระบบคืนห้องอัตโนมัติ
          </div>`;
      }

      let photoProofHtml = '';
      if (bk.checkInTime || bk.checkOutTime) {
        photoProofHtml = '<div class="d-flex flex-wrap gap-3 small mt-3 pt-2 border-top">';
        if (bk.checkInTime) {
          photoProofHtml += `
            <div>
              <span class="text-success fw-semibold"><i class="bi bi-check-circle me-1"></i>เช็คอิน:</span> ${Utils.escapeHtml(bk.checkInTime)}
              ${bk.checkInPhotoUrl ? `<a href="${Utils.escapeHtml(bk.checkInPhotoUrl)}" target="_blank" rel="noopener" class="ms-1 text-decoration-none">[ดูภาพ]</a>` : ''}
            </div>`;
        }
        if (bk.checkOutTime) {
          photoProofHtml += `
            <div>
              <span class="text-primary fw-semibold"><i class="bi bi-box-arrow-right me-1"></i>เช็คเอาท์:</span> ${Utils.escapeHtml(bk.checkOutTime)}
              ${bk.checkOutPhotoUrl ? `<a href="${Utils.escapeHtml(bk.checkOutPhotoUrl)}" target="_blank" rel="noopener" class="ms-1 text-decoration-none">[ดูภาพ]</a>` : ''}
            </div>`;
        }
        photoProofHtml += '</div>';
      }

      html += `
        <div class="col-12">
          <div class="card border-0 shadow-sm rounded-4 mybooking-card" style="border-left: 5px solid ${Utils.escapeHtml(bk.roomColor || '#0D6EFD')} !important;">
            <div class="card-body p-3 p-md-4">
              <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <span class="badge bg-light text-dark border rounded-pill me-2">${Utils.escapeHtml(bk.bookingId)}</span>
                  <span class="fw-bold fs-5 text-dark">${Utils.escapeHtml(bk.roomName)}</span>
                </div>
                <div>${this.getStatusBadgeHtml(bk.status)}</div>
              </div>

              <div class="row g-2 small text-secondary mt-1">
                <div class="col-sm-6 col-lg-3">
                  <i class="bi bi-calendar-event text-primary me-1"></i><strong>วันที่:</strong> ${Utils.escapeHtml(Utils.formatThaiDate(bk.bookingDate))}
                </div>
                <div class="col-sm-6 col-lg-3">
                  <i class="bi bi-clock text-primary me-1"></i><strong>เวลา:</strong> <span class="text-primary fw-bold">${Utils.escapeHtml(timeRange)}</span>
                </div>
                <div class="col-sm-6 col-lg-4">
                  <i class="bi bi-journal-text text-primary me-1"></i><strong>กิจกรรม:</strong> ${Utils.escapeHtml(bk.topicType)} — ${Utils.escapeHtml(bk.activityName)}
                </div>
                <div class="col-sm-6 col-lg-2">
                  <i class="bi bi-people text-primary me-1"></i><strong>ผู้เข้าร่วม:</strong> ${bk.attendees} คน
                </div>
              </div>

              ${helperNote}
              ${photoProofHtml}

              ${actionButtons.length > 0 ? `<div class="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">${actionButtons.join('')}</div>` : ''}
            </div>
          </div>
        </div>`;
    });

    html += '</div>';
    container.innerHTML = html;

    // ผูก Event ให้ปุ่มทุกใบ
    container.querySelectorAll('.btn-action-edit').forEach((btn) => {
      btn.addEventListener('click', () => this.openEditModal(btn.getAttribute('data-booking-id')));
    });
    container.querySelectorAll('.btn-action-cancel').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCancelBooking(btn.getAttribute('data-booking-id')));
    });
    container.querySelectorAll('.btn-action-checkin').forEach((btn) => {
      btn.addEventListener('click', () => this.openCameraModal(btn.getAttribute('data-booking-id'), 'checkin'));
    });
    container.querySelectorAll('.btn-action-checkout').forEach((btn) => {
      btn.addEventListener('click', () => this.openCameraModal(btn.getAttribute('data-booking-id'), 'checkout'));
    });
  },

  findBookingById(bookingId) {
    return this.bookings.find((b) => b.bookingId === bookingId) || null;
  },

  // =========================================================================
  // ระบบแก้ไขวันที่/เวลาการจอง
  // =========================================================================
  async openEditModal(bookingId) {
    const bk = this.findBookingById(bookingId);
    if (!bk) return;

    this.editingBooking = bk;
    document.getElementById('editBookingId').value = bk.bookingId;
    document.getElementById('editBookingRoomId').value = bk.roomId;
    document.getElementById('editBookingRoomName').textContent = `${bk.roomName} (${bk.bookingId})`;

    const dateInput = document.getElementById('editBookingDate');
    dateInput.min = Utils.getTodayDateStr();
    dateInput.value = bk.bookingDate;

    if (this.editModal) {
      this.editModal.show();
    }

    await this.loadEditRoomAvailability(bk.bookingDate);
  },

  async loadEditRoomAvailability(dateStr) {
    if (!this.editingBooking) return;
    const startSelect = document.getElementById('editBookingStartTime');
    const endSelect = document.getElementById('editBookingEndTime');
    const hintEl = document.getElementById('editSlotHint');

    try {
      startSelect.disabled = true;
      endSelect.disabled = true;
      startSelect.innerHTML = '<option value="">กำลังตรวจสอบห้องว่าง...</option>';
      endSelect.innerHTML = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';

      // ส่ง excludeBookingId เพื่อไม่ให้นับช่วงเวลาเดิมของการจองนี้ว่า "ไม่ว่าง"
      const data = await API.getAvailability(dateStr, this.editingBooking.bookingId);
      const roomInfo = (data && data.rooms)
        ? data.rooms.find((r) => r.roomId === this.editingBooking.roomId)
        : null;

      this.editRoomAvailability = roomInfo;

      if (!roomInfo || roomInfo.isBlackedOut) {
        startSelect.innerHTML = '<option value="">ห้องปิดให้บริการในวันที่เลือก</option>';
        if (hintEl) {
          hintEl.textContent = roomInfo && roomInfo.blackoutReason
            ? `ปิดให้บริการ: ${roomInfo.blackoutReason}`
            : 'ไม่สามารถเลือกวันที่นี้ได้';
        }
        return;
      }

      const availableSlots = (roomInfo.slots || []).filter((s) => s.isAvailable);
      if (availableSlots.length === 0) {
        startSelect.innerHTML = '<option value="">ไม่มีช่วงเวลาว่างในวันที่เลือก</option>';
        if (hintEl) hintEl.textContent = 'ห้องถูกจองเต็มทุกช่วงเวลาในวันที่เลือกแล้ว';
        return;
      }

      let html = '<option value="">-- เลือกเวลาเริ่ม --</option>';
      (roomInfo.slots || []).forEach((slot) => {
        if (slot.isAvailable) {
          html += `<option value="${Utils.escapeHtml(slot.startTime)}">${Utils.escapeHtml(slot.startTime)} น.</option>`;
        } else {
          const reason = slot.isBooked ? 'ไม่ว่าง' : 'ผ่านไปแล้ว';
          html += `<option value="${Utils.escapeHtml(slot.startTime)}" disabled>${Utils.escapeHtml(slot.startTime)} น. (${reason})</option>`;
        }
      });

      startSelect.innerHTML = html;
      startSelect.disabled = false;
      if (hintEl) {
        hintEl.textContent = `สถานะห้องในวันที่เลือก: ${roomInfo.summaryText}`;
      }

      // ถ้าเป็นวันเดิม ให้เลือกเวลาเริ่มเดิมให้อัตโนมัติ (ถ้ายังว่าง)
      if (dateStr === this.editingBooking.bookingDate) {
        const matchSlot = availableSlots.find((s) => s.startTime === this.editingBooking.startTime);
        if (matchSlot) {
          startSelect.value = this.editingBooking.startTime;
          this.populateEditEndTimeOptions(this.editingBooking.endTime);
        }
      }
    } catch (err) {
      startSelect.innerHTML = '<option value="">โหลดข้อมูลไม่สำเร็จ</option>';
      if (hintEl) hintEl.textContent = err.message;
    }
  },

  populateEditEndTimeOptions(preferredEndTime = '') {
    const startSelect = document.getElementById('editBookingStartTime');
    const endSelect = document.getElementById('editBookingEndTime');
    const roomInfo = this.editRoomAvailability;

    if (!roomInfo || !startSelect.value) {
      endSelect.innerHTML = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
      endSelect.disabled = true;
      return;
    }

    const slots = roomInfo.slots || [];
    const startIdx = slots.findIndex((s) => s.startTime === startSelect.value);
    if (startIdx === -1) return;

    let html = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
    let firstValidEnd = '';
    let hasPreferred = false;

    for (let i = startIdx; i < slots.length; i++) {
      if (!slots[i].isAvailable) break;
      const endVal = slots[i].endTime;
      const disp = slots[i].displayEndTime;
      const hours = i - startIdx + 1;
      if (!firstValidEnd) firstValidEnd = endVal;
      if (preferredEndTime && endVal === preferredEndTime) hasPreferred = true;
      html += `<option value="${Utils.escapeHtml(endVal)}">${Utils.escapeHtml(disp)} น. (${hours} ชม.)</option>`;
    }

    endSelect.innerHTML = html;
    endSelect.disabled = false;
    endSelect.value = hasPreferred ? preferredEndTime : firstValidEnd;
  },

  async handleSaveEdit() {
    if (!this.editingBooking || !this.lastCredentials) return;

    const bookingDate = document.getElementById('editBookingDate').value.trim();
    const startTime = document.getElementById('editBookingStartTime').value.trim();
    const endTime = document.getElementById('editBookingEndTime').value.trim();

    if (!bookingDate || !startTime || !endTime) {
      Swal.fire({ icon: 'warning', title: 'กรุณาเลือกวันที่และช่วงเวลาให้ครบถ้วน' });
      return;
    }

    const saveBtn = document.getElementById('btnSaveEditBooking');
    if (saveBtn) saveBtn.disabled = true;

    try {
      Utils.showLoading('กำลังตรวจสอบห้องว่างและบันทึกการแก้ไข...');
      await API.editBooking({
        bookingId: this.editingBooking.bookingId,
        email: this.lastCredentials.email,
        studentId: this.lastCredentials.studentId,
        bookingDate,
        startTime,
        endTime
      });
      Utils.hideLoading();

      if (this.editModal) this.editModal.hide();

      await Swal.fire({
        icon: 'success',
        title: 'แก้ไขการจองสำเร็จ',
        text: 'อัปเดตวันที่และเวลาการใช้งานเรียบร้อยแล้ว',
        confirmButtonText: 'ตกลง'
      });

      await this.fetchMyBookings(this.lastCredentials.email, this.lastCredentials.studentId, false);
      CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถแก้ไขได้',
        text: err.message
      });
      this.loadEditRoomAvailability(bookingDate);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
      Utils.hideLoading();
    }
  },

  // =========================================================================
  // ระบบยกเลิกการจอง
  // =========================================================================
  async handleCancelBooking(bookingId) {
    const bk = this.findBookingById(bookingId);
    if (!bk || !this.lastCredentials) return;

    const confirmRes = await Swal.fire({
      icon: 'warning',
      title: 'ยืนยันการยกเลิกการจอง?',
      html: `
        <div class="text-start small bg-light p-3 rounded-3 mb-2">
          <div><strong>รหัสการจอง:</strong> ${Utils.escapeHtml(bk.bookingId)}</div>
          <div><strong>ห้อง:</strong> ${Utils.escapeHtml(bk.roomName)}</div>
          <div><strong>วันที่:</strong> ${Utils.escapeHtml(Utils.formatThaiDate(bk.bookingDate))}</div>
          <div><strong>เวลา:</strong> ${Utils.escapeHtml(bk.startTime)} – ${Utils.escapeHtml(bk.displayEndTime)} น.</div>
        </div>
        <div class="small text-danger">เมื่อยกเลิกแล้ว ห้องจะถูกคืนสถานะว่างให้ผู้อื่นจองได้ทันที</div>`,
      input: 'text',
      inputLabel: 'เหตุผลการยกเลิก (ไม่บังคับ)',
      inputPlaceholder: 'เช่น เปลี่ยนแปลงกำหนดการกิจกรรม',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันยกเลิก',
      cancelButtonText: 'เก็บการจองไว้',
      confirmButtonColor: '#dc3545'
    });

    if (!confirmRes.isConfirmed) return;

    try {
      Utils.showLoading('กำลังยกเลิกการจองและแจ้งเตือนผู้ดูแลระบบ...');
      await API.cancelBooking({
        bookingId: bk.bookingId,
        email: this.lastCredentials.email,
        studentId: this.lastCredentials.studentId,
        reason: (confirmRes.value || '').trim() || 'ผู้จองยกเลิกการจองด้วยตนเอง'
      });
      Utils.hideLoading();

      await Swal.fire({
        icon: 'success',
        title: 'ยกเลิกการจองเรียบร้อยแล้ว',
        text: 'คืนสิทธิ์ห้องว่างเข้าสู่ระบบเรียบร้อยแล้ว',
        confirmButtonText: 'ตกลง'
      });

      await this.fetchMyBookings(this.lastCredentials.email, this.lastCredentials.studentId, false);
      CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: 'ยกเลิกไม่สำเร็จ',
        text: err.message
      });
    }
  },

  // =========================================================================
  // ระบบกล้องถ่ายภาพสด WebRTC (บังคับถ่ายสด ห้ามเลือกไฟล์จากเครื่อง)
  // =========================================================================
  async openCameraModal(bookingId, mode) {
    const bk = this.findBookingById(bookingId);
    if (!bk) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      Swal.fire({
        icon: 'error',
        title: 'เบราว์เซอร์ไม่รองรับกล้องสด',
        text: 'กรุณาเปิดผ่านเบราว์เซอร์รุ่นใหม่ (Chrome / Safari) บน HTTPS เพื่อใช้งานกล้องถ่ายภาพสด'
      });
      return;
    }

    this.activeCameraBooking = bk;
    this.activeCameraMode = mode;
    this.currentFacingMode = 'environment'; // เริ่มต้นด้วยกล้องหลังบนมือถือ
    this.capturedDataUrl = '';

    const titleEl = document.getElementById('cameraModalTitle');
    const subEl = document.getElementById('cameraModalSubtitle');
    if (titleEl) {
      titleEl.innerHTML = mode === 'checkin'
        ? '<i class="bi bi-camera-fill me-2"></i>ถ่ายภาพสดเพื่อเช็คอิน (ก่อนใช้งาน)'
        : '<i class="bi bi-camera-fill me-2"></i>ถ่ายภาพสดเพื่อเช็คเอาท์ (หลังใช้งาน)';
    }
    if (subEl) {
      subEl.textContent = `${bk.roomName} | ${bk.bookingId} (${bk.startTime} – ${bk.displayEndTime} น.)`;
    }

    this.resetCameraToLiveView(false);

    if (this.cameraModal) {
      this.cameraModal.show();
    }

    await this.startCameraStream();
  },

  async startCameraStream() {
    this.stopCameraStream();
    const videoEl = document.getElementById('cameraVideo');
    const infoBadge = document.getElementById('cameraInfoBadge');
    if (!videoEl) return;

    try {
      if (infoBadge) infoBadge.textContent = 'กำลังเปิดกล้อง...';

      const constraints = {
        audio: false,
        video: {
          facingMode: { ideal: this.currentFacingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (primaryErr) {
        // กรณีอุปกรณ์ไม่มีกล้องหลัง (เช่น คอมพิวเตอร์โน้ตบุ๊ก) ให้เปิดกล้องเริ่มต้นแทน
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }

      videoEl.srcObject = this.mediaStream;
      await videoEl.play();

      if (infoBadge) {
        infoBadge.textContent = this.currentFacingMode === 'environment'
          ? 'กล้องสด (กล้องหลัง) • พร้อมถ่ายภาพ'
          : 'กล้องสด (กล้องหน้า) • พร้อมถ่ายภาพ';
      }
    } catch (err) {
      if (infoBadge) infoBadge.textContent = 'ไม่สามารถเข้าถึงกล้องได้';
      Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถเปิดกล้องได้',
        text: 'กรุณากด "อนุญาต (Allow)" การเข้าถึงกล้องในเบราว์เซอร์ ระบบไม่อนุญาตให้อัปโหลดภาพจากคลังภาพ (' + err.message + ')'
      });
    }
  },

  stopCameraStream() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    const videoEl = document.getElementById('cameraVideo');
    if (videoEl) {
      videoEl.srcObject = null;
    }
  },

  /**
   * จับภาพจากกล้องสด ย่อขนาดกว้างสูงสุด 800px ประทับลายน้ำ วัน-เวลา และชื่อห้อง
   * แล้วบีบอัดเป็น JPEG Quality 0.65
   */
  captureFrameWithWatermark() {
    const videoEl = document.getElementById('cameraVideo');
    const canvas = document.getElementById('cameraCanvas');
    const previewImg = document.getElementById('cameraPreviewImg');
    const liveBox = document.getElementById('cameraLiveBox');
    const previewBox = document.getElementById('cameraPreviewBox');
    const sizeInfo = document.getElementById('cameraCompressedSize');

    if (!videoEl || !canvas || !videoEl.videoWidth || !this.activeCameraBooking) {
      Utils.toast('warning', 'กรุณารอกล้องเปิดให้สมบูรณ์ก่อนกดถ่ายภาพ');
      return;
    }

    const srcWidth = videoEl.videoWidth;
    const srcHeight = videoEl.videoHeight;
    const maxWidth = 800;

    let targetWidth = srcWidth;
    let targetHeight = srcHeight;
    if (srcWidth > maxWidth) {
      const ratio = maxWidth / srcWidth;
      targetWidth = maxWidth;
      targetHeight = Math.round(srcHeight * ratio);
    }

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoEl, 0, 0, targetWidth, targetHeight);

    // ประทับลายน้ำ วัน-เวลา และชื่อห้อง ที่มุมล่างของภาพ
    const now = new Date();
    const thaiTimeText = now.toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const modeLabel = this.activeCameraMode === 'checkin' ? 'CHECK-IN' : 'CHECK-OUT';
    const line1 = `${modeLabel} | ${this.activeCameraBooking.roomName} (${this.activeCameraBooking.bookingId})`;
    const line2 = `วัน-เวลา: ${thaiTimeText} น. • อาคารติวเตอร์ เซ็นเตอร์ มวล.`;

    const barHeight = Math.max(54, Math.round(targetHeight * 0.12));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, targetHeight - barHeight, targetWidth, barHeight);

    const fontSizeMain = Math.max(14, Math.round(targetWidth * 0.022));
    const fontSizeSub = Math.max(12, Math.round(targetWidth * 0.018));

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${fontSizeMain}px 'Noto Sans Thai', sans-serif`;
    ctx.fillText(line1, 14, targetHeight - barHeight + Math.round(barHeight * 0.42));

    ctx.fillStyle = '#bae6fd';
    ctx.font = `${fontSizeSub}px 'Noto Sans Thai', sans-serif`;
    ctx.fillText(line2, 14, targetHeight - barHeight + Math.round(barHeight * 0.8));

    // บีบอัดเป็น JPEG Quality 0.65
    this.capturedDataUrl = canvas.toDataURL('image/jpeg', 0.65);

    const approxKB = Math.round((this.capturedDataUrl.length * 3) / 4 / 1024);
    if (previewImg) previewImg.src = this.capturedDataUrl;
    if (sizeInfo) sizeInfo.textContent = `ขนาดภาพหลังบีบอัด: ${targetWidth}×${targetHeight} px (~${approxKB} KB)`;

    if (liveBox) liveBox.classList.add('d-none');
    if (previewBox) previewBox.classList.remove('d-none');
  },

  resetCameraToLiveView(restartStream = true) {
    this.capturedDataUrl = '';
    const liveBox = document.getElementById('cameraLiveBox');
    const previewBox = document.getElementById('cameraPreviewBox');
    if (liveBox) liveBox.classList.remove('d-none');
    if (previewBox) previewBox.classList.add('d-none');
    if (restartStream && !this.mediaStream) {
      this.startCameraStream();
    }
  },

  async submitCheckInOrOutPhoto() {
    if (!this.capturedDataUrl || !this.activeCameraBooking || !this.lastCredentials) {
      Utils.toast('warning', 'กรุณาถ่ายภาพก่อนกดยืนยัน');
      return;
    }

    const submitBtn = document.getElementById('btnSubmitPhoto');
    if (submitBtn) submitBtn.disabled = true;

    const isCheckIn = this.activeCameraMode === 'checkin';

    try {
      Utils.showLoading(isCheckIn ? 'กำลังบันทึกภาพและเช็คอิน...' : 'กำลังบันทึกภาพและเช็คเอาท์...');
      const payload = {
        bookingId: this.activeCameraBooking.bookingId,
        email: this.lastCredentials.email,
        studentId: this.lastCredentials.studentId,
        photoBase64: this.capturedDataUrl
      };

      const res = isCheckIn ? await API.checkIn(payload) : await API.checkOut(payload);
      Utils.hideLoading();

      this.stopCameraStream();
      if (this.cameraModal) this.cameraModal.hide();

      await Swal.fire({
        icon: 'success',
        title: isCheckIn ? 'เช็คอินสำเร็จ!' : 'เช็คเอาท์สำเร็จ!',
        html: `
          <div class="small text-start bg-light p-3 rounded-3">
            <div><strong>ห้อง:</strong> ${Utils.escapeHtml(res.roomName)}</div>
            <div><strong>สถานะ:</strong> <span class="text-success fw-bold">${Utils.escapeHtml(res.status)}</span></div>
            <div><strong>เวลาบันทึก:</strong> ${Utils.escapeHtml(isCheckIn ? res.checkInTime : res.checkOutTime)}</div>
          </div>`,
        confirmButtonText: 'เรียบร้อย'
      });

      await this.fetchMyBookings(this.lastCredentials.email, this.lastCredentials.studentId, false);
      CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: isCheckIn ? 'เช็คอินไม่สำเร็จ' : 'เช็คเอาท์ไม่สำเร็จ',
        text: err.message
      });
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      Utils.hideLoading();
    }
  }
};
