/**
 * THIP KPI Planner – ฐานข้อมูลบน Google Sheet (Google Apps Script)
 *
 * วิธีติดตั้ง (ทำครั้งเดียว) — รายละเอียดเต็มอยู่ใน README.md
 *  1) สร้าง Google Sheet ใหม่ → เมนู ส่วนขยาย (Extensions) → Apps Script
 *  2) วางโค้ดนี้ทั้งหมดแทนของเดิม → กำหนด KEY (ถ้าต้องการ) → บันทึก
 *  3) Deploy → New deployment → ประเภท Web app
 *       Execute as: Me      Who has access: Anyone
 *  4) คัดลอก Web app URL ไปใส่ใน config.js (API_URL)
 *
 * ข้อมูลที่เก็บ: รหัสตัวชี้วัด + หน่วยงาน + ชื่อ/ตำแหน่งผู้รับผิดชอบ + สถานะ  (ไม่มีข้อมูลผู้ป่วย)
 */
const KEY = '';                       // ต้องตรงกับ API_KEY ใน config.js (เว้นว่าง = ไม่ตรวจ)
const SHEET_SEL = 'ตัวชี้วัดที่เลือก';
const SHEET_SET = 'Settings';
const SHEET_SUM = 'สรุปรายหน่วยงาน';
const HEAD = ['code','ชื่อตัวชี้วัด','กลุ่ม','หมวด','ความถี่','หน่วยงาน','ผู้รับผิดชอบ','แหล่งข้อมูล','สถานะ','หมายเหตุ','แก้ไขล่าสุด'];

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (KEY && p.key !== KEY) return out_({ ok: false, error: 'bad key' });
    return out_({ ok: true, items: readAll_(), settings: readSettings_() });
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const body = JSON.parse(e.postData.contents);
    if (KEY && body.key !== KEY) return out_({ ok: false, error: 'bad key' });
    if (body.action === 'upsert') upsert_(body.items || []);
    else if (body.action === 'saveSettings') saveSettings_(body.settings || {});
    else return out_({ ok: false, error: 'unknown action' });
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (head) {
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e3f4f2');
      sh.setFrozenRows(1);
      sh.getRange(1, head.length, sh.getMaxRows(), 1).setNumberFormat('@');   // เก็บวันที่เป็นข้อความ ไม่ให้ถูกแปลง
    }
  }
  return sh;
}

function readAll_() {
  const sh = sheet_(SHEET_SEL, HEAD);
  const v = sh.getDataRange().getValues();
  const items = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (!r[0]) continue;
    items.push({ code: String(r[0]), selected: true, dept: String(r[5] || ''), owner: String(r[6] || ''),
      source: String(r[7] || 'ยังไม่ระบุ'), status: String(r[8] || 'ยังไม่เริ่ม'), note: String(r[9] || ''), updated_at: String(r[10] || '') });
  }
  return items;
}

function upsert_(items) {
  const sh = sheet_(SHEET_SEL, HEAD);
  const v = sh.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < v.length; i++) if (v[i][0]) map[String(v[i][0])] = v[i];
  items.forEach(it => {
    if (!it.code) return;
    if (it.selected === false) { delete map[it.code]; return; }
    const old = map[it.code] || [];
    map[it.code] = [it.code, it.name_th || old[1] || '', it.group || old[2] || '', it.cat || old[3] || '', it.freq || old[4] || '',
      it.dept || '', it.owner || '', it.source || 'ยังไม่ระบุ', it.status || 'ยังไม่เริ่ม', it.note || '', it.updated_at || new Date().toISOString()];
  });
  const rows = Object.keys(map).sort().map(k => map[k]);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, HEAD.length).setValues(rows);
  ensureSummary_();
}

function readSettings_() {
  const sh = sheet_(SHEET_SET, ['key', 'value']);
  const v = sh.getDataRange().getValues();
  const s = {};
  for (let i = 1; i < v.length; i++) s[v[i][0]] = v[i][1];
  return { hospital: s.hospital || '', depts: s.depts ? String(s.depts).split('\n').filter(Boolean) : [] };
}

function saveSettings_(st) {
  const sh = sheet_(SHEET_SET, ['key', 'value']);
  sh.getRange(2, 1, Math.max(sh.getLastRow(), 3), 2).clearContent();
  sh.getRange(2, 1, 2, 2).setValues([['hospital', st.hospital || ''], ['depts', (st.depts || []).join('\n')]]);
}

// สร้างชีตสรุปรายหน่วยงานอัตโนมัติ (สูตร QUERY – อัปเดตเองเมื่อมีการแก้ข้อมูล)
function ensureSummary_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(SHEET_SUM)) return;
  const sh = ss.insertSheet(SHEET_SUM);
  sh.getRange('A1').setFormula(
    "=QUERY('" + SHEET_SEL + "'!A:K,\"select F, count(A), count(G) where A is not null group by F label F 'หน่วยงาน', count(A) 'จำนวนตัวชี้วัด', count(G) 'ระบุผู้รับผิดชอบแล้ว'\",1)");
}
