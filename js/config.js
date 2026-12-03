/**
 * js/config.js
 * ค่าตั้งต้นของ Frontend (เก็บเฉพาะ URL ของ Google Apps Script Web App เท่านั้น)
 */

const FRONTEND_CONFIG = {
  // เปลี่ยน URL ด้านล่างเป็น Web App URL ที่ได้จากการ Deploy ใน Phase 1/2
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbxAthccXT0AHhJBdiw1SuDXu0o6f7pRWwl8Q4yAqT0NQQA6xnkG8RFdMTRBkM1gp94n/exec',

  APP_NAME: 'ระบบจองห้องอาคารติวเตอร์ เซ็นเตอร์',
  UNIVERSITY_NAME: 'มหาวิทยาลัยวลัยลักษณ์',

  PAGE_META: {
    calendar: {
      title: 'ตารางการใช้ห้องอาคารติวเตอร์ เซ็นเตอร์',
      subtitle: 'ตรวจสอบตารางห้องว่างและกิจกรรมประจำวันได้ทั้งรายวัน รายสัปดาห์ และรายเดือน'
    },
    booking: {
      title: 'จองห้องอาคารติวเตอร์ เซ็นเตอร์',
      subtitle: 'ตรวจสอบห้องว่างแบบ Real-time เลือกช่วงเวลาที่ต้องการ และยืนยันการจองได้ทันที'
    },
    mybooking: {
      title: 'รายการจองของฉัน',
      subtitle: 'ค้นหา แก้ไข ยกเลิกการจอง และเช็คอิน/เช็คเอาท์ด้วยภาพถ่าย'
    },
    rooms: {
      title: 'ข้อมูลห้องและอุปกรณ์ประจำห้อง',
      subtitle: 'ดูรายละเอียดความจุ อุปกรณ์โสตทัศนูปกรณ์ และเงื่อนไขของแต่ละห้อง'
    },
    guide: {
      title: 'คำแนะนำการใช้งานระบบ',
      subtitle: 'ขั้นตอนการจองห้อง การเช็คอิน/เช็คเอาท์ และข้อปฏิบัติในการใช้สถานที่'
    },
    stats: {
      title: 'สถิติการใช้ห้องอาคารติวเตอร์ เซ็นเตอร์',
      subtitle: 'ภาพรวมและสถิติการใช้บริการห้องประชุมและห้องติว'
    },
    admin: {
      title: 'จัดการระบบ (สำหรับผู้ดูแลระบบ)',
      subtitle: 'จัดการห้อง วันปิดทำการ ตรวจสอบรายการจอง และประวัติการใช้งาน'
    }
  }
};

/**
 * ฟังก์ชัน Utility ใช้ร่วมกันทั่วทั้งแอป
 */
const Utils = {
  escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  getTodayDateStr() {
    // คำนวณวันที่ปัจจุบันตามเขตเวลา Asia/Bangkok (UTC+7)
    const now = new Date();
    const bangkok = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
    const yyyy = bangkok.getFullYear();
    const mm = String(bangkok.getMonth() + 1).padStart(2, '0');
    const dd = String(bangkok.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  },

  formatThaiDate(dateStr) {
    const match = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return dateStr || '-';
    const months = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];
    const yearBE = parseInt(match[1], 10) + 543;
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    return `${day} ${months[monthIdx]} ${yearBE}`;
  },

  showLoading(message = 'กำลังโหลดข้อมูล...') {
    const overlay = document.getElementById('loadingOverlay');
    const textEl = document.getElementById('loadingText');
    if (textEl) textEl.textContent = message;
    if (overlay) overlay.classList.remove('d-none');
  },

  hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.add('d-none');
  },

  toast(icon, title) {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: icon,
      title: title,
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true
    });
  }
};
