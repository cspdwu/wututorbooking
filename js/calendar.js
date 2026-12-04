/**
 * js/calendar.js
 * หน้าแรก: ตารางการใช้ห้องแบบปฏิทิน (FullCalendar.js)
 * รองรับการปรับขอบเขตเวลาเปิด-ปิดอัตโนมัติตามข้อมูลห้องทั้งหมด
 */

const CalendarModule = {
  calendarInstance: null,
  allEvents: [],
  activeRoomFilter: 'ALL',
  eventModal: null,

  init(rooms) {
    const modalEl = document.getElementById('calendarEventModal');
    if (modalEl) {
      this.eventModal = new bootstrap.Modal(modalEl);
    }

    this.renderRoomFilterButtons(rooms);
    this.initFullCalendar();
    this.updateSlotBounds(rooms);

    const refreshBtn = document.getElementById('btnRefreshCalendar');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.loadEvents(true));
    }
  },

  renderRoomFilterButtons(rooms) {
    const container = document.getElementById('calendarRoomFilter');
    if (!container) return;

    let html = `<button type="button" class="btn btn-sm btn-primary rounded-pill px-3 active" data-room-filter="ALL">ทุกห้อง</button>`;
    (rooms || []).forEach((room) => {
      html += `
        <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3 d-inline-flex align-items-center gap-2" data-room-filter="${Utils.escapeHtml(room.roomId)}">
          <span class="room-color-bar" style="background-color: ${Utils.escapeHtml(room.color || '#0D6EFD')};"></span>
          <span>${Utils.escapeHtml(room.roomName)}</span>
        </button>`;
    });

    container.innerHTML = html;

    container.querySelectorAll('button[data-room-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeRoomFilter = btn.getAttribute('data-room-filter');
        container.querySelectorAll('button[data-room-filter]').forEach((b) => {
          b.classList.remove('btn-primary', 'active');
          b.classList.add('btn-outline-secondary');
        });
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('btn-primary', 'active');
        this.applyFilterToCalendar();
      });
    });
  },

  initFullCalendar() {
    const calendarEl = document.getElementById('calendarContainer');
    if (!calendarEl) return;

    const isMobile = window.innerWidth < 768;

    this.calendarInstance = new FullCalendar.Calendar(calendarEl, {
      locale: 'th',
      initialView: isMobile ? 'timeGridDay' : 'dayGridMonth',
      height: 'auto',
      slotMinTime: '09:00:00',
      slotMaxTime: '24:00:00',
      allDaySlot: false,
      nowIndicator: true,
      eventTimeFormat: {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      },
      slotLabelFormat: {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      },
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,timeGridDay'
      },
      buttonText: {
        today: 'วันนี้',
        month: 'รายเดือน',
        week: 'รายสัปดาห์',
        day: 'รายวัน'
      },
      eventClick: (info) => {
        info.jsEvent.preventDefault();
        this.showEventModal(info.event);
      }
    });

    this.calendarInstance.render();
  },

  updateSlotBounds(rooms) {
    if (!this.calendarInstance || !rooms || rooms.length === 0) return;
    const minOpen = Math.min(...rooms.map((r) => (r.openHour !== undefined ? Number(r.openHour) : 9)));
    const maxClose = Math.max(...rooms.map((r) => (r.closeHour !== undefined ? Number(r.closeHour) : 24)));
    this.calendarInstance.setOption('slotMinTime', `${String(minOpen).padStart(2, '0')}:00:00`);
    this.calendarInstance.setOption('slotMaxTime', `${String(maxClose).padStart(2, '0')}:00:00`);
  },

  async loadEvents(showToast = false) {
    try {
      Utils.showLoading('กำลังโหลดตารางการใช้ห้อง...');
      const data = await API.getPublicCalendar();
      Utils.hideLoading();

      this.allEvents = (data && data.events) ? data.events : [];
      this.applyFilterToCalendar();
      if (showToast) {
        Utils.toast('success', 'อัปเดตตารางการใช้ห้องแล้ว');
      }
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: 'โหลดปฏิทินไม่สำเร็จ',
        text: err.message
      });
    } finally {
      Utils.hideLoading();
    }
  },

  applyFilterToCalendar() {
    if (!this.calendarInstance) return;
    this.calendarInstance.removeAllEvents();

    const filtered = this.activeRoomFilter === 'ALL'
      ? this.allEvents
      : this.allEvents.filter((ev) => ev.extendedProps && ev.extendedProps.roomId === this.activeRoomFilter);

    this.calendarInstance.addEventSource(filtered);
  },

  showEventModal(fcEvent) {
    const props = fcEvent.extendedProps || {};
    const headerEl = document.getElementById('eventModalHeader');
    if (headerEl) {
      headerEl.style.backgroundColor = fcEvent.backgroundColor || '#0D6EFD';
    }

    document.getElementById('eventModalStatus').textContent = props.status || 'จอง';
    document.getElementById('calendarEventModalLabel').textContent = props.roomName || 'รายละเอียดการจอง';
    document.getElementById('eventModalRoom').textContent = props.roomName || '-';
    document.getElementById('eventModalTopic').textContent = props.topicType || '-';
    document.getElementById('eventModalActivity').textContent = props.activityName || '-';
    document.getElementById('eventModalBooker').textContent =
      (props.bookerName || '-') + (props.school ? ` (${props.school})` : '');
    document.getElementById('eventModalDate').textContent = Utils.formatThaiDate(props.bookingDate);
    document.getElementById('eventModalTime').textContent =
      `${props.startTime || '-'} – ${props.displayEndTime || props.endTime || '-'} น.`;
    document.getElementById('eventModalAttendees').textContent = `${props.attendees || 0} คน`;

    if (this.eventModal) {
      this.eventModal.show();
    }
  },

  resize() {
    if (this.calendarInstance) {
      setTimeout(() => this.calendarInstance.updateSize(), 80);
    }
  }
};
