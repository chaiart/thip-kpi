// ตั้งค่าของโรงพยาบาล (แก้ไฟล์นี้แล้ว commit — ทุกคนที่เปิดเว็บจะได้ค่าเดียวกัน)
window.KPI_CONFIG = {
  // ใส่ URL ของ Google Apps Script Web App (ดูขั้นตอนใน README.md)
  // เว้นว่าง = โหมดทดลอง: เก็บข้อมูลในเครื่องของผู้ใช้เท่านั้น (ยังส่งออก Excel ได้)
  API_URL: "https://script.google.com/macros/s/AKfycbztzjGLFDKF5JBJb8pGcOEdWRAvLI6HfAP1WaC-RZ0dImOID9OI9TAeLdAeVYMQjGXB/exec",
  // รหัสผ่านร่วมแบบง่าย (ต้องตรงกับ KEY ใน Code.gs) กันคนนอกเข้ามาแก้ข้อมูลโดยไม่ตั้งใจ
  API_KEY: "bpi10772",
  HOSPITAL_NAME: "โรงพยาบาลบางปะอิน",
  FISCAL_YEAR: "2570"
};
