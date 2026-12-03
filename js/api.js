/**
 * js/api.js
 * ศูนย์กลางการสื่อสารกับ Google Apps Script REST API
 */

const API = {
  _ensureUrlConfigured() {
    if (!FRONTEND_CONFIG.GAS_WEB_APP_URL || FRONTEND_CONFIG.GAS_WEB_APP_URL.includes('PUT_YOUR_DEPLOYMENT_ID_HERE')) {
      throw new Error('กรุณาใส่ Web App URL ในไฟล์ js/config.js ก่อนใช้งาน');
    }
  },

  async get(action, params = {}) {
    this._ensureUrlConfigured();
    const url = new URL(FRONTEND_CONFIG.GAS_WEB_APP_URL);
    url.searchParams.set('action', action);

    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        url.searchParams.set(key, params[key]);
      }
    });

    const response = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error(`การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง (HTTP ${response.status})`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.message || 'ไม่สามารถดึงข้อมูลจากระบบได้');
    }
    return result.data;
  },

  async post(action, payload = {}) {
    this._ensureUrlConfigured();
    const response = await fetch(FRONTEND_CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action: action,
        payload: payload
      })
    });

    if (!response.ok) {
      throw new Error(`การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง (HTTP ${response.status})`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.message || 'ไม่สามารถบันทึกข้อมูลได้');
    }
    return result.data;
  },

  // === Phase 1 & 2 Endpoints ===
  getRooms(includeInactive = false) {
    return this.get('getRooms', { includeInactive: includeInactive ? 'true' : 'false' });
  },

  getPublicCalendar(start = '', end = '') {
    return this.get('getPublicCalendar', { start, end });
  },

  getAvailability(dateStr, excludeBookingId = '') {
    return this.get('getAvailability', { date: dateStr, excludeBookingId });
  },

  createBooking(payload) {
    return this.post('createBooking', payload);
  },

  // === Phase 3 Endpoints ===
  getMyBookings(email, studentId) {
    return this.post('getMyBookings', { email, studentId });
  },

  editBooking(payload) {
    return this.post('editBooking', payload);
  },

  cancelBooking(payload) {
    return this.post('cancelBooking', payload);
  },

  checkIn(payload) {
    return this.post('checkIn', payload);
  },

  checkOut(payload) {
    return this.post('checkOut', payload);
  }
};
