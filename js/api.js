/**
 * js/api.js
 * ศูนย์กลางการสื่อสารกับ Google Apps Script REST API (Complete Phase 1–4 + Add Room)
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

    const response = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
    if (!response.ok) throw new Error(`การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง (HTTP ${response.status})`);
    const result = await response.json();
    if (!result.success) throw new Error(result.message || 'ไม่สามารถดึงข้อมูลจากระบบได้');
    return result.data;
  },

  async post(action, payload = {}) {
    this._ensureUrlConfigured();
    const response = await fetch(FRONTEND_CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload })
    });

    if (!response.ok) throw new Error(`การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง (HTTP ${response.status})`);
    const result = await response.json();
    if (!result.success) throw new Error(result.message || 'ไม่สามารถบันทึกข้อมูลได้');
    return result.data;
  },

  // === Phase 1–2 ===
  getRooms(includeInactive = false) { return this.get('getRooms', { includeInactive: includeInactive ? 'true' : 'false' }); },
  getPublicCalendar(start = '', end = '') { return this.get('getPublicCalendar', { start, end }); },
  getAvailability(dateStr, excludeBookingId = '') { return this.get('getAvailability', { date: dateStr, excludeBookingId }); },
  createBooking(payload) { return this.post('createBooking', payload); },

  // === Phase 3 ===
  getMyBookings(email, studentId) { return this.post('getMyBookings', { email, studentId }); },
  editBooking(payload) { return this.post('editBooking', payload); },
  cancelBooking(payload) { return this.post('cancelBooking', payload); },
  checkIn(payload) { return this.post('checkIn', payload); },
  checkOut(payload) { return this.post('checkOut', payload); },

  // === Phase 4 (Stats & Admin) ===
  getDashboardStats() { return this.get('getDashboardStats'); },
  adminLogin(username, password) { return this.post('adminLogin', { username, password }); },
  adminVerifySession(token) { return this.post('adminVerifySession', { token }); },
  adminLogout(token) { return this.post('adminLogout', { token }); },
  adminChangePassword(token, payload) { return this.post('adminChangePassword', { token, ...payload }); },
  adminGetAllBookings(token, filters = {}) { return this.post('adminGetAllBookings', { token, filters }); },
  adminUpdateBookingStatus(token, payload) { return this.post('adminUpdateBookingStatus', { token, ...payload }); },
  adminGetRooms(token) { return this.post('adminGetRooms', { token }); },
  adminAddRoom(token, payload) { return this.post('adminAddRoom', { token, ...payload }); },
  adminUpdateRoom(token, payload) { return this.post('adminUpdateRoom', { token, ...payload }); },
  adminGetBlackoutDates(token) { return this.post('adminGetBlackoutDates', { token }); },
  adminAddBlackoutDate(token, payload) { return this.post('adminAddBlackoutDate', { token, ...payload }); },
  adminDeleteBlackoutDate(token, blackoutId) { return this.post('adminDeleteBlackoutDate', { token, blackoutId }); },
  adminGetAuditLogs(token, filters = {}) { return this.post('adminGetAuditLogs', { token, filters }); }
};
