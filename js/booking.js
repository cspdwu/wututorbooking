/**
 * js/booking.js
 * ระบบตรวจสอบห้องว่าง Real-time ตามเวลาเปิด-ปิดของแต่ละห้อง,
 * จำกัดจองล่วงหน้าไม่เกิน 45 วัน และฟอร์มจองห้อง
 */

const BookingModule = {
  rooms: [],
  currentAvailability: null,
  selectedRoomId: '',

  init(rooms) {
    this.rooms = rooms || [];
    this.populateRoomDropdown();
    this.bindEvents();

    const dateInput = document.getElementById('bookingDate');
    if (dateInput) {
      const today = Utils.getTodayDateStr();
      dateInput.min = today;
      dateInput.max = Utils.getMaxBookingDateStr();
      dateInput.value = today;
    }
  },

  populateRoomDropdown() {
    const select = document.getElementById('bookingRoomId');
    if (!select) return;
    let html = '<option value="">-- กรุณาเลือกห้อง --</option>';
    this.rooms.forEach((room) => {
      html += `<option value="${Utils.escapeHtml(room.roomId)}">${Utils.escapeHtml(room.roomName)} (ความจุ ${room.capacity} คน)</option>`;
    });
    select.innerHTML = html;
  },

  bindEvents() {
    const dateInput = document.getElementById('bookingDate');
    const roomSelect = document.getElementById('bookingRoomId');
    const startSelect = document.getElementById('bookingStartTime');
    const endSelect = document.getElementById('bookingEndTime');
    const studentIdInput = document.getElementById('bookingStudentId');
    const phoneInput = document.getElementById('bookingPhone');
    const form = document.getElementById('bookingForm');
    const resetBtn = document.getElementById('btnResetBookingForm');

    [studentIdInput, phoneInput].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '');
      });
    });

    if (dateInput) {
      dateInput.addEventListener('change', () => {
        if (!dateInput.value) return;
        const today = Utils.getTodayDateStr();
        const maxDate = Utils.getMaxBookingDateStr();
        dateInput.min = today;
        dateInput.max = maxDate;

        if (dateInput.value < today) {
          Utils.toast('warning', 'ไม่สามารถจองย้อนหลังได้');
          dateInput.value = today;
        } else if (dateInput.value > maxDate) {
          Utils.toast('warning', `จองล่วงหน้าได้ไม่เกิน ${FRONTEND_CONFIG.MAX_ADVANCE_DAYS} วัน (ถึงวันที่ ${Utils.formatThaiDate(maxDate)})`);
          dateInput.value = maxDate;
        }
        this.loadAvailability(dateInput.value);
      });
    }

    if (roomSelect) {
      roomSelect.addEventListener('change', () => this.selectRoom(roomSelect.value));
    }

    if (startSelect) {
      startSelect.addEventListener('change', () => {
        this.populateEndTimeOptions();
        this.highlightSelectedSlots();
      });
    }

    if (endSelect) {
      endSelect.addEventListener('change', () => this.highlightSelectedSlots());
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetForm(false));
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSubmit();
      });
    }
  },

  async loadAvailability(dateStr) {
    const targetDate = dateStr || document.getElementById('bookingDate').value || Utils.getTodayDateStr();
    const cardsContainer = document.getElementById('availabilityRoomCards');

    try {
      Utils.showLoading('กำลังตรวจสอบสถานะห้องว่าง...');
      const data = await API.getAvailability(targetDate);
      this.currentAvailability = data;
      this.renderAvailabilityCards(data);

      if (this.selectedRoomId) {
        this.selectRoom(this.selectedRoomId);
      } else {
        this.clearTimeSelectors();
      }
    } catch (err) {
      if (cardsContainer) {
        cardsContainer.innerHTML = `<div class="col-12"><div class="alert alert-danger rounded-3 mb-0">${Utils.escapeHtml(err.message)}</div></div>`;
      }
    } finally {
      Utils.hideLoading();
    }
  },

  renderAvailabilityCards(data) {
    const container = document.getElementById('availabilityRoomCards');
    if (!container) return;

    if (!data || !data.rooms || data.rooms.length === 0) {
      container.innerHTML = '<div class="col-12 text-center text-muted py-4">ไม่พบห้องที่เปิดให้บริการ</div>';
      return;
    }

    let html = '';
    data.rooms.forEach((room) => {
      let badgeIcon = '🟢';
      let statusClass = 'text-success';
      let isDisabled = false;

      if (room.availabilityStatus === 'partial') {
        badgeIcon = '🔴';
        statusClass = 'text-danger';
      } else if (
        room.availabilityStatus === 'full' ||
        room.availabilityStatus === 'blackout' ||
        room.availabilityStatus === 'past' ||
        room.availabilityStatus === 'exceeds_advance_limit'
      ) {
        badgeIcon = '🔴';
        statusClass = 'text-danger';
        isDisabled = true;
      }

      const isSelected = this.selectedRoomId === room.roomId && !isDisabled;

      html += `
        <div class="col-md-4">
          <div class="availability-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled-card' : ''}"
               data-avail-room="${Utils.escapeHtml(room.roomId)}"
               data-disabled="${isDisabled ? 'true' : 'false'}">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <div class="d-flex align-items-center gap-2">
                <span class="room-color-bar" style="background-color: ${Utils.escapeHtml(room.color || '#0D6EFD')};"></span>
                <span class="fw-bold text-dark">${Utils.escapeHtml(room.roomName)}</span>
              </div>
              <span class="badge bg-light text-dark border rounded-pill">
                <i class="bi bi-people-fill text-primary me-1"></i>${room.capacity} คน
              </span>
            </div>
            <div class="small fw-semibold ${statusClass} mb-1">
              ${badgeIcon} ${Utils.escapeHtml(room.roomName)} — ${Utils.escapeHtml(room.summaryText)}
            </div>
            <div class="small text-muted mb-1">
              <i class="bi bi-clock me-1"></i>เปิดให้จอง: ${Utils.escapeHtml(room.displayOpenCloseTime || '09:00 – 00:00 น.')}
            </div>
            <div class="small text-muted">
              ${isDisabled ? 'ไม่สามารถเลือกจองในวันที่เลือกได้' : 'คลิกเพื่อเลือกห้องและดูช่วงเวลาว่าง'}
            </div>
          </div>
        </div>`;
    });

    container.innerHTML = html;

    container.querySelectorAll('.availability-card').forEach((card) => {
      card.addEventListener('click', () => {
        if (card.getAttribute('data-disabled') === 'true') {
          Utils.toast('warning', 'ห้องนี้ไม่สามารถเลือกจองในวันที่เลือกได้');
          return;
        }
        this.selectRoom(card.getAttribute('data-avail-room'));
      });
    });
  },

  selectRoom(roomId) {
    this.selectedRoomId = roomId || '';
    const roomSelect = document.getElementById('bookingRoomId');
    if (roomSelect && roomSelect.value !== this.selectedRoomId) {
      roomSelect.value = this.selectedRoomId;
    }

    document.querySelectorAll('.availability-card').forEach((card) => {
      const cardRoomId = card.getAttribute('data-avail-room');
      const isDisabled = card.getAttribute('data-disabled') === 'true';
      card.classList.toggle('selected', cardRoomId === this.selectedRoomId && !isDisabled);
    });

    const equipBox = document.getElementById('selectedRoomEquipmentBox');
    const equipText = document.getElementById('selectedRoomEquipmentText');
    const capText = document.getElementById('selectedRoomCapacityText');
    const attendeesInput = document.getElementById('bookingAttendees');

    const roomInfo = this.getSelectedRoomAvailability();
    if (!roomInfo) {
      if (equipBox) equipBox.classList.add('d-none');
      this.clearTimeSelectors();
      return;
    }

    if (equipBox && equipText && capText) {
      equipText.textContent = roomInfo.equipment || 'ไม่มีข้อมูลอุปกรณ์';
      capText.textContent = roomInfo.capacity;
      equipBox.classList.remove('d-none');
    }
    if (attendeesInput) {
      attendeesInput.max = roomInfo.capacity;
    }

    this.renderHourlyTimeline(roomInfo);
    this.populateStartTimeOptions(roomInfo);
  },

  getSelectedRoomAvailability() {
    if (!this.currentAvailability || !this.currentAvailability.rooms || !this.selectedRoomId) {
      return null;
    }
    return this.currentAvailability.rooms.find((r) => r.roomId === this.selectedRoomId) || null;
  },

  renderHourlyTimeline(roomInfo) {
    const wrapper = document.getElementById('slotTimelineWrapper');
    const titleEl = document.getElementById('slotTimelineRoomName');
    const grid = document.getElementById('hourlySlotGrid');
    if (!wrapper || !grid) return;

    if (titleEl) {
      const hoursLabel = roomInfo.displayOpenCloseTime ? ` • ${roomInfo.displayOpenCloseTime}` : '';
      titleEl.textContent = `${roomInfo.roomName} (${Utils.formatThaiDate(this.currentAvailability.date)}${hoursLabel})`;
    }

    let html = '';
    (roomInfo.slots || []).forEach((slot) => {
      let stateClass = 'available';
      let stateLabel = 'ว่าง';

      if (slot.isBooked) {
        stateClass = 'booked';
        stateLabel = 'ไม่ว่าง';
      } else if (slot.isPast || roomInfo.isBlackedOut || roomInfo.isTooFarAdvance) {
        stateClass = 'past';
        stateLabel = roomInfo.isBlackedOut ? 'ปิด' : (roomInfo.isTooFarAdvance ? 'เกิน 45 วัน' : 'ผ่านแล้ว');
      }

      html += `
        <button type="button"
                class="slot-chip ${stateClass}"
                data-slot-start="${Utils.escapeHtml(slot.startTime)}"
                data-slot-end="${Utils.escapeHtml(slot.endTime)}"
                ${stateClass !== 'available' ? 'disabled' : ''}>
          <div>${Utils.escapeHtml(slot.startTime)}–${Utils.escapeHtml(slot.displayEndTime)}</div>
          <div style="font-size: 0.7rem; font-weight: 500;">${stateLabel}</div>
        </button>`;
    });

    grid.innerHTML = html;
    wrapper.classList.remove('d-none');

    grid.querySelectorAll('.slot-chip.available').forEach((chip) => {
      chip.addEventListener('click', () => {
        const startVal = chip.getAttribute('data-slot-start');
        const startSelect = document.getElementById('bookingStartTime');
        if (startSelect) {
          startSelect.value = startVal;
          this.populateEndTimeOptions();
          this.highlightSelectedSlots();
        }
      });
    });
  },

  clearTimeSelectors() {
    const startSelect = document.getElementById('bookingStartTime');
    const endSelect = document.getElementById('bookingEndTime');
    const wrapper = document.getElementById('slotTimelineWrapper');

    if (startSelect) {
      startSelect.innerHTML = '<option value="">-- เลือกเวลาเริ่ม --</option>';
      startSelect.disabled = true;
    }
    if (endSelect) {
      endSelect.innerHTML = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
      endSelect.disabled = true;
    }
    if (wrapper) {
      wrapper.classList.add('d-none');
    }
  },

  populateStartTimeOptions(roomInfo) {
    const startSelect = document.getElementById('bookingStartTime');
    const endSelect = document.getElementById('bookingEndTime');
    if (!startSelect || !endSelect) return;

    const availableSlots = (roomInfo.slots || []).filter((s) => s.isAvailable);

    if (availableSlots.length === 0) {
      startSelect.innerHTML = '<option value="">-- ไม่มีช่วงเวลาว่าง --</option>';
      startSelect.disabled = true;
      endSelect.innerHTML = '<option value="">-- ไม่มีช่วงเวลาว่าง --</option>';
      endSelect.disabled = true;
      return;
    }

    let html = '<option value="">-- เลือกเวลาเริ่ม --</option>';
    (roomInfo.slots || []).forEach((slot) => {
      if (slot.isAvailable) {
        html += `<option value="${Utils.escapeHtml(slot.startTime)}">${Utils.escapeHtml(slot.startTime)} น.</option>`;
      } else {
        const reason = slot.isBooked ? 'ไม่ว่าง' : (roomInfo.isBlackedOut ? 'ปิดให้บริการ' : 'ไม่สามารถจองได้');
        html += `<option value="${Utils.escapeHtml(slot.startTime)}" disabled>${Utils.escapeHtml(slot.startTime)} น. (${reason})</option>`;
      }
    });

    startSelect.innerHTML = html;
    startSelect.disabled = false;

    endSelect.innerHTML = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
    endSelect.disabled = true;
  },

  populateEndTimeOptions() {
    const startSelect = document.getElementById('bookingStartTime');
    const endSelect = document.getElementById('bookingEndTime');
    const roomInfo = this.getSelectedRoomAvailability();

    if (!startSelect || !endSelect || !roomInfo || !startSelect.value) {
      if (endSelect) {
        endSelect.innerHTML = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
        endSelect.disabled = true;
      }
      return;
    }

    const slots = roomInfo.slots || [];
    const startIdx = slots.findIndex((s) => s.startTime === startSelect.value);
    if (startIdx === -1) return;

    let html = '<option value="">-- เลือกเวลาสิ้นสุด --</option>';
    let firstValidEnd = '';

    for (let i = startIdx; i < slots.length; i++) {
      if (!slots[i].isAvailable) break;
      const endVal = slots[i].endTime;
      const displayLabel = slots[i].displayEndTime;
      const durationHours = i - startIdx + 1;
      if (!firstValidEnd) firstValidEnd = endVal;
      html += `<option value="${Utils.escapeHtml(endVal)}">${Utils.escapeHtml(displayLabel)} น. (${durationHours} ชม.)</option>`;
    }

    endSelect.innerHTML = html;
    endSelect.disabled = false;
    if (firstValidEnd) endSelect.value = firstValidEnd;
  },

  highlightSelectedSlots() {
    const startVal = document.getElementById('bookingStartTime')?.value || '';
    const endVal = document.getElementById('bookingEndTime')?.value || '';

    document.querySelectorAll('#hourlySlotGrid .slot-chip.available').forEach((chip) => {
      const s = chip.getAttribute('data-slot-start');
      const e = chip.getAttribute('data-slot-end');
      const inRange = Boolean(startVal && endVal && s >= startVal && e <= endVal);
      chip.classList.toggle('selected-range', inRange);
    });
  },

  validateFormClient() {
    const errors = [];
    const setFieldState = (id, isValid) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle('is-invalid', !isValid);
      el.classList.toggle('is-valid', isValid);
    };

    const bookingDate = document.getElementById('bookingDate').value.trim();
    const roomId = document.getElementById('bookingRoomId').value.trim();
    const startTime = document.getElementById('bookingStartTime').value.trim();
    const endTime = document.getElementById('bookingEndTime').value.trim();
    const email = document.getElementById('bookingEmail').value.trim();
    const studentId = document.getElementById('bookingStudentId').value.trim();
    const fullName = document.getElementById('bookingFullName').value.trim();
    const phone = document.getElementById('bookingPhone').value.trim();
    const school = document.getElementById('bookingSchool').value.trim();
    const topicType = document.getElementById('bookingTopicType').value.trim();
    const activityName = document.getElementById('bookingActivityName').value.trim();
    const attendeesRaw = document.getElementById('bookingAttendees').value.trim();
    const attendees = parseInt(attendeesRaw, 10);
    const advisor = document.getElementById('bookingAdvisor').value.trim();
    const acceptedTerms = document.getElementById('bookingAcceptedTerms').checked;

    const roomInfo = this.getSelectedRoomAvailability();

    const todayStr = Utils.getTodayDateStr();
    const maxDateStr = Utils.getMaxBookingDateStr();
    const isDateValid = Boolean(bookingDate && bookingDate >= todayStr && bookingDate <= maxDateStr);
    setFieldState('bookingDate', isDateValid);
    if (!bookingDate || bookingDate < todayStr) {
      errors.push('กรุณาเลือกวันที่ใช้งาน (ห้ามจองย้อนหลัง)');
    } else if (bookingDate > maxDateStr) {
      errors.push(`สามารถจองล่วงหน้าได้ไม่เกิน ${FRONTEND_CONFIG.MAX_ADVANCE_DAYS} วัน (จองได้ถึงวันที่ ${Utils.formatThaiDate(maxDateStr)})`);
    }

    setFieldState('bookingRoomId', Boolean(roomId));
    if (!roomId) errors.push('กรุณาเลือกห้องที่ต้องการจอง');

    setFieldState('bookingStartTime', Boolean(startTime));
    if (!startTime) errors.push('กรุณาเลือกเวลาเริ่มต้น');

    const isEndValid = Boolean(endTime && startTime && endTime > startTime);
    setFieldState('bookingEndTime', isEndValid);
    if (!isEndValid) errors.push('กรุณาเลือกเวลาสิ้นสุดให้ถูกต้อง');

    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    setFieldState('bookingEmail', isEmailValid);
    if (!isEmailValid) errors.push('รูปแบบอีเมลไม่ถูกต้อง');

    const isStudentIdValid = /^\d{8}$/.test(studentId);
    setFieldState('bookingStudentId', isStudentIdValid);
    if (!isStudentIdValid) errors.push('รหัสนักศึกษาต้องเป็นตัวเลขเท่านั้น และครบ 8 หลัก');

    setFieldState('bookingFullName', fullName.length > 0);
    if (!fullName) errors.push('กรุณากรอกชื่อ-สกุลผู้จอง');

    const isPhoneValid = /^0\d{9}$/.test(phone);
    setFieldState('bookingPhone', isPhoneValid);
    if (!isPhoneValid) errors.push('เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก และขึ้นต้นด้วยเลข 0');

    setFieldState('bookingSchool', Boolean(school));
    if (!school) errors.push('กรุณาเลือกสำนักวิชา');

    setFieldState('bookingTopicType', Boolean(topicType));
    if (!topicType) errors.push('กรุณาเลือกหัวข้อการจอง');

    setFieldState('bookingActivityName', activityName.length > 0);
    if (!activityName) errors.push('กรุณากรอกชื่อกิจกรรม/การประชุม');

    const maxCapacity = roomInfo ? roomInfo.capacity : 999;
    const isAttendeesValid = !isNaN(attendees) && attendees > 0 && attendees <= maxCapacity;
    const feedbackEl = document.getElementById('attendeesFeedback');
    if (feedbackEl) {
      feedbackEl.textContent = roomInfo
        ? `จำนวนผู้เข้าร่วมต้องอยู่ระหว่าง 1 – ${roomInfo.capacity} คน`
        : 'กรุณาระบุจำนวนผู้เข้าร่วมให้ถูกต้อง';
    }
    setFieldState('bookingAttendees', isAttendeesValid);
    if (!isAttendeesValid) {
      errors.push(roomInfo
        ? `จำนวนผู้เข้าร่วมต้องไม่เกินความจุห้อง (${roomInfo.capacity} คน)`
        : 'กรุณาระบุจำนวนผู้เข้าร่วมเป็นตัวเลขมากกว่า 0');
    }

    setFieldState('bookingAdvisor', advisor.length > 0);
    if (!advisor) errors.push('กรุณากรอกชื่ออาจารย์ที่ปรึกษา/ที่ปรึกษากิจกรรม');

    setFieldState('bookingAcceptedTerms', acceptedTerms);
    if (!acceptedTerms) errors.push('กรุณายอมรับข้อตกลงการใช้งานสถานที่และอุปกรณ์');

    if (errors.length > 0) return { valid: false, errors };

    return {
      valid: true,
      payload: {
        email, studentId, fullName, phone, school, roomId,
        bookingDate, startTime, endTime, topicType, activityName,
        attendees, advisor, acceptedTerms
      }
    };
  },

  async handleSubmit() {
    const check = this.validateFormClient();
    if (!check.valid) {
      Swal.fire({
        icon: 'warning',
        title: 'กรุณาตรวจสอบข้อมูลให้ครบถ้วน',
        html: `<div class="text-start small"><ul class="mb-0">${check.errors.map((e) => `<li>${Utils.escapeHtml(e)}</li>`).join('')}</ul></div>`,
        confirmButtonText: 'ตกลง'
      });
      return;
    }

    const p = check.payload;
    const roomInfo = this.getSelectedRoomAvailability();
    const displayEnd = p.endTime === '24:00' ? '00:00' : p.endTime;

    const confirmRes = await Swal.fire({
      icon: 'question',
      title: 'ยืนยันการจองห้อง?',
      html: `
        <div class="text-start small bg-light p-3 rounded-3">
          <div><strong>ห้อง:</strong> ${Utils.escapeHtml(roomInfo ? roomInfo.roomName : p.roomId)}</div>
          <div><strong>วันที่:</strong> ${Utils.escapeHtml(Utils.formatThaiDate(p.bookingDate))}</div>
          <div><strong>เวลา:</strong> ${Utils.escapeHtml(p.startTime)} – ${Utils.escapeHtml(displayEnd)} น.</div>
          <div><strong>ผู้จอง:</strong> ${Utils.escapeHtml(p.fullName)} (${Utils.escapeHtml(p.studentId)})</div>
          <div><strong>กิจกรรม:</strong> ${Utils.escapeHtml(p.topicType)} - ${Utils.escapeHtml(p.activityName)} (${p.attendees} คน)</div>
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'ยืนยันการจอง',
      cancelButtonText: 'ตรวจสอบอีกครั้ง',
      confirmButtonColor: '#0d6efd'
    });

    if (!confirmRes.isConfirmed) return;

    const submitBtn = document.getElementById('btnSubmitBooking');
    if (submitBtn) submitBtn.disabled = true;

    try {
      Utils.showLoading('กำลังบันทึกการจองและส่งอีเมลยืนยัน...');
      const result = await API.createBooking(p);
      Utils.hideLoading();

      await Swal.fire({
        icon: 'success',
        title: 'จองห้องสำเร็จ!',
        html: `
          <div class="mb-3">
            <div class="text-muted small">รหัสการจอง (Booking ID)</div>
            <div class="fs-4 fw-bold text-primary">${Utils.escapeHtml(result.bookingId)}</div>
          </div>
          <div class="text-start small bg-light p-3 rounded-3">
            <div><strong>ห้อง:</strong> ${Utils.escapeHtml(result.roomName)}</div>
            <div><strong>วันที่:</strong> ${Utils.escapeHtml(Utils.formatThaiDate(result.bookingDate))}</div>
            <div><strong>เวลา:</strong> ${Utils.escapeHtml(result.startTime)} – ${Utils.escapeHtml(result.displayEndTime)} น.</div>
            <div class="mt-2 text-success"><i class="bi bi-envelope-check me-1"></i>ระบบส่งข้อมูลการจองเข้าอีเมล <strong>${Utils.escapeHtml(p.email)}</strong> เรียบร้อยแล้ว</div>
          </div>
          <div class="small text-warning-emphasis mt-2">
            กรุณาเช็คอินพร้อมถ่ายภาพภายใน &plusmn;10 นาที จากเวลาเริ่มต้น
          </div>`,
        confirmButtonText: 'เรียบร้อย'
      });

      this.resetForm(true);
      await this.loadAvailability(p.bookingDate);
      await CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      await Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถจองห้องได้',
        text: err.message,
        confirmButtonText: 'ตกลง'
      });
      await this.loadAvailability(p.bookingDate);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      Utils.hideLoading();
    }
  },

  resetForm(keepDate = false) {
    const form = document.getElementById('bookingForm');
    const dateInput = document.getElementById('bookingDate');
    const currentDate = dateInput ? dateInput.value : Utils.getTodayDateStr();

    if (form) {
      form.reset();
      form.querySelectorAll('.is-valid, .is-invalid').forEach((el) => {
        el.classList.remove('is-valid', 'is-invalid');
      });
    }

    this.selectedRoomId = '';
    const equipBox = document.getElementById('selectedRoomEquipmentBox');
    if (equipBox) equipBox.classList.add('d-none');
    this.clearTimeSelectors();

    if (dateInput) {
      dateInput.min = Utils.getTodayDateStr();
      dateInput.max = Utils.getMaxBookingDateStr();
      dateInput.value = keepDate ? currentDate : Utils.getTodayDateStr();
    }

    document.querySelectorAll('.availability-card').forEach((c) => c.classList.remove('selected'));
  }
};
