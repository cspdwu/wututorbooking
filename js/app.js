/**
 * js/app.js
 * ตัวควบคุมหลัก (App Controller), การสลับเมนู, การอัปเดตข้อมูลห้องแบบ Real-time
 * และหน้าข้อมูลห้องและอุปกรณ์ (Complete Phase 1–4 + Dynamic Rooms & Hours)
 */

const App = {
  rooms: [],
  currentView: 'calendar',

  async init() {
    this.bindNavigation();

    try {
      Utils.showLoading('กำลังเริ่มต้นระบบจองห้อง...');
      const roomPayload = await API.getRooms(false);
      this.rooms = (roomPayload && roomPayload.rooms) ? roomPayload.rooms : [];

      CalendarModule.init(this.rooms);
      if (typeof CalendarModule.updateSlotBounds === 'function') {
        CalendarModule.updateSlotBounds(this.rooms);
      }

      BookingModule.init(this.rooms);
      if (typeof MyBookingModule !== 'undefined') MyBookingModule.init();
      if (typeof StatsModule !== 'undefined') StatsModule.init();
      if (typeof AdminModule !== 'undefined') AdminModule.init();

      this.renderRoomsCatalog(this.rooms);
      await CalendarModule.loadEvents(false);
    } catch (err) {
      Utils.hideLoading();
      Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถเชื่อมต่อระบบได้',
        text: err.message
      });
    } finally {
      Utils.hideLoading();
    }
  },

  /**
   * โหลดข้อมูลห้องฝั่งสาธารณะใหม่ทั้งหมด (เรียกอัตโนมัติหลัง Admin เพิ่มหรือแก้ไขข้อมูลห้อง)
   */
  async refreshPublicRooms() {
    try {
      const roomPayload = await API.getRooms(false);
      this.rooms = (roomPayload && roomPayload.rooms) ? roomPayload.rooms : [];

      CalendarModule.renderRoomFilterButtons(this.rooms);
      if (typeof CalendarModule.updateSlotBounds === 'function') {
        CalendarModule.updateSlotBounds(this.rooms);
      }

      BookingModule.rooms = this.rooms;
      BookingModule.populateRoomDropdown();
      this.renderRoomsCatalog(this.rooms);

      await CalendarModule.loadEvents(false);
    } catch (e) {
      console.error('[refreshPublicRooms Error]', e);
    }
  },

  bindNavigation() {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        this.navigateTo(el.getAttribute('data-nav'));
      });
    });
  },

  navigateTo(viewName) {
    if (!viewName) return;
    this.currentView = viewName;

    document.querySelectorAll('.app-section').forEach((sec) => {
      sec.classList.toggle('d-none', sec.id !== `view-${viewName}`);
    });

    document.querySelectorAll('.nav-item-btn, .bottom-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === viewName);
    });

    const meta = FRONTEND_CONFIG.PAGE_META[viewName];
    if (meta) {
      const titleEl = document.getElementById('pageTitle');
      const subEl = document.getElementById('pageSubtitle');
      if (titleEl) titleEl.textContent = meta.title;
      if (subEl) subEl.textContent = meta.subtitle;
    }

    if (viewName === 'calendar') {
      CalendarModule.resize();
    } else if (viewName === 'booking') {
      const dateVal = document.getElementById('bookingDate')?.value || Utils.getTodayDateStr();
      BookingModule.loadAvailability(dateVal);
    } else if (viewName === 'stats' && typeof StatsModule !== 'undefined') {
      StatsModule.loadPublicStats(false);
    } else if (viewName === 'admin' && typeof AdminModule !== 'undefined') {
      AdminModule.onEnterAdminView();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  renderRoomsCatalog(rooms) {
    const grid = document.getElementById('roomsCatalogGrid');
    if (!grid) return;

    if (!rooms || rooms.length === 0) {
      grid.innerHTML = '<div class="col-12 text-center text-muted py-5">ไม่พบข้อมูลห้องที่เปิดให้บริการ</div>';
      return;
    }

    grid.innerHTML = rooms.map((room) => {
      const equipmentItems = String(room.equipment || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const equipHtml = equipmentItems.length > 0
        ? equipmentItems.map((eq) => `<span class="equipment-pill"><i class="bi bi-check2 text-primary me-1"></i>${Utils.escapeHtml(eq)}</span>`).join('')
        : '<span class="text-muted small">ไม่มีข้อมูลอุปกรณ์</span>';

      const coverHtml = room.imageUrl
        ? `<img src="${Utils.escapeHtml(room.imageUrl)}" alt="${Utils.escapeHtml(room.roomName)}" loading="lazy" />`
        : `<div class="room-cover-placeholder">
             <i class="bi bi-building"></i>
             <div class="small mt-1 fw-semibold">${Utils.escapeHtml(room.roomName)}</div>
           </div>`;

      const displayHours = room.displayOpenCloseTime ||
        (room.openCloseTime === '09:00-24:00' ? '09:00 – 00:00 น.' : room.openCloseTime);

      return `
        <div class="col-md-6 col-xl-4">
          <div class="card room-catalog-card shadow-sm h-100">
            <div class="room-cover-wrapper" style="background: linear-gradient(135deg, ${Utils.escapeHtml(room.color || '#0D6EFD')} 0%, #0d9488 100%);">
              ${coverHtml}
              <span class="position-absolute top-0 end-0 m-3 badge bg-white text-dark rounded-pill shadow-sm px-3 py-2">
                <i class="bi bi-people-fill text-primary me-1"></i>รองรับสูงสุด ${room.capacity} คน
              </span>
            </div>
            <div class="card-body p-4 d-flex flex-column">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h3 class="h5 fw-bold mb-0">${Utils.escapeHtml(room.roomName)}</h3>
                <span class="badge bg-success-subtle text-success rounded-pill">${Utils.escapeHtml(room.status)}</span>
              </div>
              <p class="small text-muted mb-3">${Utils.escapeHtml(room.description || '-')}</p>

              <div class="mb-3">
                <div class="small fw-bold text-dark mb-2"><i class="bi bi-tools text-primary me-1"></i>อุปกรณ์ประจำห้อง</div>
                <div>${equipHtml}</div>
              </div>

              <div class="small text-muted border-top pt-3 mt-auto">
                <div><i class="bi bi-clock me-1 text-primary"></i>เปิดให้บริการ: ${Utils.escapeHtml(displayHours)}</div>
                <div class="mt-1"><i class="bi bi-person-badge me-1 text-primary"></i>ผู้รับผิดชอบ: ${Utils.escapeHtml(room.manager || '-')}</div>
                <div class="mt-1"><i class="bi bi-hourglass-split me-1 text-primary"></i>คืนห้องอัตโนมัติหากไม่เช็คอินภายใน ${room.autoReleaseMinutes || 10} นาที</div>
              </div>

              <button type="button" class="btn btn-gradient-primary rounded-pill w-100 mt-3 fw-semibold btn-book-this-room" data-room-id="${Utils.escapeHtml(room.roomId)}">
                <i class="bi bi-calendar-plus me-1"></i>จอง${Utils.escapeHtml(room.roomName)}
              </button>
            </div>
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('.btn-book-this-room').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const roomId = btn.getAttribute('data-room-id');
        this.navigateTo('booking');
        const dateVal = document.getElementById('bookingDate')?.value || Utils.getTodayDateStr();
        await BookingModule.loadAvailability(dateVal);
        BookingModule.selectRoom(roomId);
      });
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
