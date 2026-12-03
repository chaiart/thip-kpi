/* THIP KPI Planner – static web app (no build step) */
(() => {
'use strict';
const CFG = Object.assign({API_URL:'',API_KEY:'',HOSPITAL_NAME:'โรงพยาบาลของเรา',FISCAL_YEAR:'2570'}, window.KPI_CONFIG||{});
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s||'').toLowerCase().replace(/\s+/g,'');

const GROUPS = {
  HR:'การดูแลสุขภาพ', PR:'ผู้ป่วยและผู้รับผลงาน', WR:'บุคลากร',
  LR:'การนำองค์กรและกำกับดูแล', SR:'ระบบงานสำคัญ', FR:'การเงิน'
};
const STATUS = ['ยังไม่เริ่ม','เตรียมข้อมูล','กำลังเก็บข้อมูล','รายงานแล้ว'];
const SOURCES = ['ยังไม่ระบุ','HosXP','ระบบ/ไฟล์อื่น','บันทึกด้วยมือ'];
const DEFAULT_DEPTS = ['ศูนย์พัฒนาคุณภาพ (QA)','อายุรกรรม','ศัลยกรรม','สูติ-นรีเวชกรรม','กุมารเวชกรรม','ออร์โธปิดิกส์','จิตเวช/ยาเสพติด',
  'ห้องฉุกเฉิน (ER)','ผู้ป่วยนอก (OPD)','หอผู้ป่วยวิกฤต (ICU)','ห้องผ่าตัด/วิสัญญี','เภสัชกรรม','ควบคุมการติดเชื้อ (IC)','เทคนิคการแพทย์/ชันสูตร',
  'รังสีวิทยา','ไตเทียม','ทันตกรรม','เวชกรรมฟื้นฟู','เวชระเบียน/สารสนเทศ','การเงิน/บัญชี','พัสดุ/ซ่อมบำรุง','ทรัพยากรบุคคล','อาชีวอนามัย/ความปลอดภัย','สิ่งแวดล้อม','ผู้บริหาร/แผนงาน','อื่น ๆ'];
// ข้อเสนอแนะเบื้องต้นว่าหมวดไหนมักเกี่ยวกับหน่วยงานใด (แก้ได้เอง – เป็นเพียงตัวช่วย)
const SUGGEST = {
  'HR-CVD':['อายุรกรรม'],'HR-NVD':['อายุรกรรม'],'HR-RPD':['อายุรกรรม'],'HR-NCD':['อายุรกรรม','ผู้ป่วยนอก (OPD)'],'HR-HIV':['อายุรกรรม'],
  'HR-CAN':['อายุรกรรม','ศัลยกรรม'],'HR-NPD':['ไตเทียม','อายุรกรรม'],'HR-MSD':['ออร์โธปิดิกส์'],'HR-GID':['อายุรกรรม','ศัลยกรรม'],
  'HR-MHD':['จิตเวช/ยาเสพติด'],'HR-SUD':['จิตเวช/ยาเสพติด'],'HR-STC':['อายุรกรรม'],'HR-HMT':['อายุรกรรม','กุมารเวชกรรม'],'HR-CCD':['ศัลยกรรม'],
  'HR-MCH':['สูติ-นรีเวชกรรม','กุมารเวชกรรม'],'HR-BSW':['ศูนย์พัฒนาคุณภาพ (QA)'],'HR-PLC':['อายุรกรรม'],'HR-ITC':['หอผู้ป่วยวิกฤต (ICU)'],
  'HR-EMC':['ห้องฉุกเฉิน (ER)'],'HR-HPO':['ผู้ป่วยนอก (OPD)'],
  'PR-CSE':['ศูนย์พัฒนาคุณภาพ (QA)'],'PR-CEL':['ศูนย์พัฒนาคุณภาพ (QA)'],'PR-PEC':['ศูนย์พัฒนาคุณภาพ (QA)'],
  'WR-PSW':['อาชีวอนามัย/ความปลอดภัย','ทรัพยากรบุคคล'],'WR-WEA':['ทรัพยากรบุคคล'],'WR-WCC':['ทรัพยากรบุคคล'],
  'LR-LAS':['ผู้บริหาร/แผนงาน'],'LR-SHG':['สิ่งแวดล้อม'],
  'SR-SSA':['ห้องผ่าตัด/วิสัญญี'],'SR-IPC':['ควบคุมการติดเชื้อ (IC)'],'SR-MMS':['เภสัชกรรม'],'SR-SME':['พัสดุ/ซ่อมบำรุง'],
  'FR-LQR':['การเงิน/บัญชี'],'FR-AER':['การเงิน/บัญชี'],'FR-PFR':['การเงิน/บัญชี'],'FR-CSC':['การเงิน/บัญชี']
};

/* ---------- state ---------- */
const S = {
  kpis:[], byCode:{}, cats:{},
  sel:{},                                  // code -> {selected,dept,owner,source,status,note,updated_at}
  settings:{hospital:CFG.HOSPITAL_NAME, depts:DEFAULT_DEPTS.slice()},
  f:{q:'',group:'',cat:'',freq:'',only:'all',limit:60},
  mine:{dept:'',status:'',source:'',q:'',checked:new Set()},
};
const LS = {
  get(k,d){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d }catch(e){ return d } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch(e){} }
};

/* ---------- storage / sync ---------- */
const Sync = {
  pending:new Set(), timer:null, settingsDirty:false,
  remote(){ return !!CFG.API_URL },
  badge(kind,text){ const el=$('#sync'); el.className='sync '+kind; $('span',el).textContent=text; },
  async call(payload){
    const r = await fetch(CFG.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({key:CFG.API_KEY},payload)),redirect:'follow'});
    const j = await r.json(); if(!j.ok) throw new Error(j.error||'error'); return j;
  },
  async load(){
    S.sel = LS.get('thip_sel_v1',{});
    const st = LS.get('thip_settings_v1',null); if(st) Object.assign(S.settings,st);
    this.pending = new Set(LS.get('thip_pending_v1',[]));
    if(!this.remote()){ this.badge('local','โหมดทดลอง – เก็บในเครื่องนี้'); return; }
    this.badge('busy','กำลังโหลดจาก Google Sheet…');
    try{
      const u = CFG.API_URL + (CFG.API_URL.includes('?')?'&':'?') + 'action=list&key=' + encodeURIComponent(CFG.API_KEY);
      const r = await fetch(u,{redirect:'follow'}); const j = await r.json();
      if(!j.ok) throw new Error(j.error);
      const remote = {};
      (j.items||[]).forEach(it => remote[it.code] = it);
      this.pending.forEach(c => { if(S.sel[c]) remote[c] = S.sel[c]; else delete remote[c]; });
      S.sel = remote;
      if(j.settings && (j.settings.depts||j.settings.hospital)){
        if(j.settings.hospital) S.settings.hospital = j.settings.hospital;
        if(j.settings.depts && j.settings.depts.length) S.settings.depts = j.settings.depts;
      }
      LS.set('thip_sel_v1',S.sel); LS.set('thip_settings_v1',S.settings);
      this.badge('ok','เชื่อมต่อ Google Sheet แล้ว');
      if(this.pending.size) this.flush();
    }catch(e){ console.warn(e); this.badge('err','เชื่อมต่อไม่ได้ – ใช้ข้อมูลในเครื่อง'); }
  },
  touch(code){
    const rec = S.sel[code]; if(rec) rec.updated_at = new Date().toISOString();
    LS.set('thip_sel_v1',S.sel);
    if(!this.remote()) { this.badge('local','บันทึกในเครื่องนี้แล้ว'); return; }
    this.pending.add(code); LS.set('thip_pending_v1',[...this.pending]);
    this.badge('busy','รอบันทึก…'); clearTimeout(this.timer); this.timer = setTimeout(()=>this.flush(),900);
  },
  saveSettings(){
    LS.set('thip_settings_v1',S.settings);
    if(this.remote()){ this.settingsDirty=true; clearTimeout(this.timer); this.timer=setTimeout(()=>this.flush(),400); }
  },
  async flush(){
    if(!this.remote()) return;
    const codes=[...this.pending];
    const items = codes.map(c => {
      const k=S.byCode[c]||{}; const r=S.sel[c];
      return r ? Object.assign({code:c,name_th:k.name_th||'',group:k.group||'',cat:k.cat||'',freq:k.frequency||''},r)
               : {code:c,selected:false};
    });
    this.badge('busy','กำลังบันทึกไป Google Sheet…');
    try{
      if(items.length) await this.call({action:'upsert',items});
      if(this.settingsDirty){ await this.call({action:'saveSettings',settings:S.settings}); this.settingsDirty=false; }
      codes.forEach(c=>this.pending.delete(c)); LS.set('thip_pending_v1',[...this.pending]);
      this.badge('ok','บันทึกแล้ว ✓');
    }catch(e){ console.warn(e); this.badge('err','บันทึกไม่สำเร็จ – จะลองใหม่'); setTimeout(()=>this.flush(),8000); }
  }
};

/* ---------- helpers ---------- */
const sel = c => S.sel[c] && S.sel[c].selected ? S.sel[c] : null;
const selCount = () => Object.values(S.sel).filter(x=>x.selected).length;
function setSel(code, patch){
  const cur = S.sel[code] || {selected:false,dept:'',owner:'',source:'ยังไม่ระบุ',status:'ยังไม่เริ่ม',note:''};
  S.sel[code] = Object.assign(cur, patch);
  Sync.touch(code); refreshCount();
}
function toggleSel(code, on){
  if(on){
    const cur = S.sel[code];
    setSel(code,{selected:true, dept:cur?.dept||'', owner:cur?.owner||'', source:cur?.source||'ยังไม่ระบุ', status:cur?.status||'ยังไม่เริ่ม', note:cur?.note||''});
  } else setSel(code,{selected:false});
}
function refreshCount(){ $('#cntSel').textContent = selCount(); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),2300); }
const catLabel = cat => { const c=S.cats[cat.slice(3)]; return c ? `${c.th.replace(/^หมวดตัวชี้วัด/,'').replace(/^หมวด/,'').trim()} (${cat.slice(3)})` : cat; };
const catShort = cat => { const c=S.cats[cat.slice(3)]; return c ? c.th.replace(/^หมวดตัวชี้วัด/,'').replace(/^หมวด/,'').trim() : cat; };
const fmtDate = s => s ? new Date(s).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}) : '';
const hasText = s => s && s.replace(/[-–\s]/g,'');

/* ---------- router ---------- */
function route(){
  const h = location.hash.replace(/^#/,'') || '/';
  const m = h.match(/^\/kpi\/([A-Z]{2}-[A-Z]{3}-\d{4})/);
  let tab = 'browse';
  if(h.startsWith('/mine')) tab='mine'; else if(h.startsWith('/summary')) tab='summary'; else if(h.startsWith('/settings')) tab='settings';
  $$('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.tab===tab));
  if(m){ if(!$('#app').dataset.tab) renderTab('browse'); openDrawer(m[1]); return; }
  closeDrawer(true);
  if($('#app').dataset.tab!==tab || !$('#app').dataset.ready) renderTab(tab);
}
function renderTab(tab){
  const app=$('#app'); app.dataset.tab=tab; app.dataset.ready='1';
  ({browse:renderBrowse,mine:renderMine,summary:renderSummary,settings:renderSettings})[tab]();
  window.scrollTo(0,0);
}

/* ---------- browse ---------- */
function filtered(){
  const f=S.f; const q=norm(f.q);
  return S.kpis.filter(k=>{
    if(f.group && k.group!==f.group) return false;
    if(f.cat && k.cat!==f.cat) return false;
    if(f.freq && k.freq!==f.freq) return false;
    if(f.only==='sel' && !sel(k.code)) return false;
    if(f.only==='unsel' && sel(k.code)) return false;
    if(f.only==='new' && !k.is_new) return false;
    if(q && !k._s.includes(q)) return false;
    return true;
  });
}
function renderBrowse(){
  const f=S.f;
  const gcount = g => S.kpis.filter(k=>k.group===g).length;
  const cats = Object.keys(S.cats).filter(c=>S.kpis.some(k=>k.cat.slice(3)===c && (!f.group||k.group===f.group)));
  const freqs=['รายเดือน','รายไตรมาส','รายครึ่งปี','รายปี'];
  $('#app').innerHTML = `
  <div class="hero">
    <div><h1>คลังตัวชี้วัด THIP ปีงบประมาณ ${esc(CFG.FISCAL_YEAR)}</h1>
    <p>ค้นหา อ่านความหมาย ดูว่าต้องเก็บข้อมูลอะไร แล้วติ๊กเลือกตัวชี้วัดของหน่วยงาน — ${S.kpis.length} ตัวชี้วัด</p></div>
    <a class="btn pri" href="#/mine">ไปที่ตัวชี้วัดที่เลือก (${selCount()}) →</a>
  </div>
  <div class="card filters">
    <input type="search" id="q" placeholder="ค้นหา: ชื่อตัวชี้วัด, รหัส (เช่น HR-CVD-0101), โรค, ICD-10, คำสำคัญ…" value="${esc(f.q)}" autocomplete="off">
    <div class="chips" id="gchips">
      <span class="chip ${!f.group?'on':''}" data-g="">ทั้งหมด <b>${S.kpis.length}</b></span>
      ${Object.keys(GROUPS).map(g=>`<span class="chip ${f.group===g?'on':''}" data-g="${g}">${GROUPS[g]} <b>${gcount(g)}</b></span>`).join('')}
    </div>
    <div class="selrow">
      <select id="fcat"><option value="">ทุกหมวด</option>${cats.map(c=>{const g=S.kpis.find(k=>k.cat.slice(3)===c)?.group;return `<option value="${g}-${c}" ${f.cat===g+'-'+c?'selected':''}>${esc(catShort(g+'-'+c))} (${c})</option>`}).join('')}</select>
      <select id="ffreq"><option value="">ความถี่ทุกแบบ</option>${freqs.map(x=>`<option ${f.freq===x?'selected':''}>${x}</option>`).join('')}</select>
      <select id="fonly">
        <option value="all" ${f.only==='all'?'selected':''}>แสดงทั้งหมด</option>
        <option value="sel" ${f.only==='sel'?'selected':''}>เฉพาะที่เลือกแล้ว</option>
        <option value="unsel" ${f.only==='unsel'?'selected':''}>เฉพาะที่ยังไม่เลือก</option>
        <option value="new" ${f.only==='new'?'selected':''}>ตัวชี้วัดใหม่ (NEW)</option>
      </select>
      <button class="btn" id="fclear">ล้างตัวกรอง</button>
    </div>
  </div>
  <div class="muted sm" id="rescount" style="margin:2px 4px 8px"></div>
  <div class="list" id="list"></div>`;
  $('#q').addEventListener('input',e=>{ f.q=e.target.value; f.limit=60; paintList(); });
  $('#gchips').addEventListener('click',e=>{ const c=e.target.closest('.chip'); if(!c)return; f.group=c.dataset.g; f.cat=''; f.limit=60; renderBrowse(); });
  $('#fcat').onchange=e=>{ f.cat=e.target.value; f.limit=60; paintList(); };
  $('#ffreq').onchange=e=>{ f.freq=e.target.value; f.limit=60; paintList(); };
  $('#fonly').onchange=e=>{ f.only=e.target.value; f.limit=60; paintList(); };
  $('#fclear').onclick=()=>{ Object.assign(f,{q:'',group:'',cat:'',freq:'',only:'all',limit:60}); renderBrowse(); };
  $('#list').addEventListener('click',e=>{
    const cb=e.target.closest('input[type=checkbox]');
    const row=e.target.closest('.item'); if(!row) return;
    if(cb){ toggleSel(row.dataset.code,cb.checked); row.classList.toggle('sel',cb.checked); paintOwner(row); return; }
    if(e.target.closest('.more')) return;
    location.hash='#/kpi/'+row.dataset.code;
  });
  paintList();
}
function paintOwner(row){
  const s=sel(row.dataset.code); const o=$('.owner',row);
  o.innerHTML = s ? (s.owner||s.dept ? `<b>${esc(s.dept)||'—'}</b>${esc(s.owner)}` : '<span class="muted">ยังไม่มีผู้รับผิดชอบ</span>') : '';
}
function paintList(){
  const rows=filtered(); const lim=S.f.limit;
  $('#rescount').textContent = `พบ ${rows.length} จาก ${S.kpis.length} ตัวชี้วัด` + (rows.length>lim?` (แสดง ${lim} รายการแรก)`:'');
  const list=$('#list');
  if(!rows.length){ list.innerHTML='<div class="card empty">ไม่พบตัวชี้วัดที่ตรงกับเงื่อนไข ลองลดตัวกรองหรือเปลี่ยนคำค้น</div>'; return; }
  list.innerHTML = rows.slice(0,lim).map(k=>{
    const s=sel(k.code);
    return `<div class="card item ${s?'sel':''}" data-code="${k.code}">
      <input type="checkbox" ${s?'checked':''} aria-label="เลือกตัวชี้วัด ${k.code}">
      <div>
        <div class="row" style="gap:7px"><span class="code ${k.group}">${k.code}</span>${k.is_new?'<span class="tag new">NEW</span>':''}<span class="tag">${esc(k.freq||'-')}</span></div>
        <div class="nm" style="margin-top:4px">${esc(k.name_th)}</div>
        <div class="en">${esc(k.name_en)}</div>
        <div class="meta"><span class="t">${esc(catShort(k.cat))}</span><span class="t">${esc(k.type)}</span><span class="t">หน่วย: ${esc(k.unit||'-')}</span></div>
      </div>
      <div class="owner"></div></div>`;
  }).join('') + (rows.length>lim?`<button class="btn more" id="more">แสดงเพิ่มอีก 60 รายการ</button>`:'');
  $$('.item',list).forEach(paintOwner);
  const more=$('#more'); if(more) more.onclick=()=>{ S.f.limit+=60; paintList(); };
}

/* ---------- drawer (detail) ---------- */
function section(title,html,icon=''){ return html ? `<section class="card sec"><h3>${icon} ${title}</h3>${html}</section>` : ''; }
function openDrawer(code){
  const k=S.byCode[code]; const d=$('#drawer'); const p=$('#drawerPanel');
  if(!k){ p.innerHTML='<div class="d-head"><button class="x" data-close>×</button></div><div class="empty">ไม่พบตัวชี้วัดรหัสนี้</div>'; d.classList.add('open'); return; }
  const s=sel(code); const cur=S.sel[code]||{};
  const sug=(SUGGEST[k.cat]||[]).map(x=>S.settings.depts.find(dp=>dp.includes(x.split(' ')[0]))||x);
  p.innerHTML = `
  <div class="d-head">
    <div class="row"><span class="code ${k.group}">${k.code}</span>${k.is_new?'<span class="tag new">NEW ปี 2570</span>':(k.old_code?`<span class="tag" title="รหัสเดิม">เดิม ${esc(k.old_code)}</span>`:'')}
      <span class="tag">${GROUPS[k.group]}</span><span class="grow"></span>
      <button class="btn sm" id="copyLink">คัดลอกลิงก์</button><button class="x" data-close aria-label="ปิด">×</button></div>
    <h2>${esc(k.name_th)}</h2><div class="muted sm">${esc(k.name_en)}</div>
  </div>
  <div class="d-body">
    <section class="card sec assign ${s?'on':''}" id="assignBox">
      <label class="row" style="cursor:pointer;gap:10px;font-weight:600"><input type="checkbox" id="dSel" ${s?'checked':''} style="width:20px;height:20px;accent-color:var(--brand)"> เลือกใช้ตัวชี้วัดนี้ในโรงพยาบาล</label>
      <div id="assignForm" style="${s?'':'display:none'}">
        <div class="form2">
          <div><label class="f">หน่วยงานที่รับผิดชอบ</label>
            <input type="text" id="aDept" list="deptlist" value="${esc(cur.dept||'')}" placeholder="เลือกหรือพิมพ์เอง">
            <datalist id="deptlist">${S.settings.depts.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
            ${sug.length?`<div class="sug">แนะนำเบื้องต้น: ${sug.map(x=>`<a data-sug="${esc(x)}">${esc(x)}</a>`).join(' · ')}</div>`:''}</div>
          <div><label class="f">ผู้รับผิดชอบ (ชื่อ/ตำแหน่ง)</label><input type="text" id="aOwner" value="${esc(cur.owner||'')}" placeholder="เช่น พว.สมศรี / หัวหน้าหอผู้ป่วย"></div>
          <div><label class="f">แหล่งข้อมูล</label><select id="aSource">${SOURCES.map(x=>`<option ${cur.source===x?'selected':''}>${x}</option>`).join('')}</select></div>
          <div><label class="f">สถานะ</label><select id="aStatus">${STATUS.map(x=>`<option ${cur.status===x?'selected':''}>${x}</option>`).join('')}</select></div>
        </div>
        <label class="f">หมายเหตุ</label><input type="text" id="aNote" value="${esc(cur.note||'')}" placeholder="เช่น ต้องขอข้อมูลจากเวชระเบียน">
        <div class="muted xs" style="margin-top:8px">${cur.updated_at?'แก้ไขล่าสุด '+fmtDate(cur.updated_at):''} · ข้อมูลเก็บเป็นจำนวน/หน่วยงาน ไม่ใช้ข้อมูลผู้ป่วยรายบุคคล</div>
      </div>
    </section>

    ${section('ต้องเก็บข้อมูลอะไรบ้าง',`
      <div class="row" style="margin-bottom:10px"><span class="muted sm">สูตร</span><span class="formula">${esc(k.formula||'-')}</span>
        <span class="tag">${esc(k.frequency||'-')}</span><span class="tag">หน่วย: ${esc(k.unit||'-')}</span></div>
      <div class="need">
        <div><h4>ตัวตั้ง (a)</h4><div class="pre">${esc(k.numerator||'-')}</div>${hasText(k.icd_numerator)?`<div class="icd">${esc(k.icd_numerator)}</div>`:''}</div>
        <div><h4>ตัวหาร (b)</h4><div class="pre">${esc(k.denominator||'-')}</div>${hasText(k.icd_denominator)?`<div class="icd">${esc(k.icd_denominator)}</div>`:''}</div>
      </div>
      <p class="muted xs" style="margin:8px 0 0">กรอบสีเทา = รหัสโรค/หัตถการ (ICD-10-TM / ICD-9-CM) ที่ใช้นับตัวตั้งและตัวหาร — ใช้เป็นเงื่อนไขในการดึงข้อมูลจาก HosXP</p>`,'📋')}
    ${section('นิยามและความหมายของตัวชี้วัด',`<div class="pre">${esc(k.definition)}</div>`,'📖')}
    ${section('วัตถุประสงค์',`<div class="pre">${esc(k.objective)}</div>`,'🎯')}
    ${section('การแปลผลและเกณฑ์เปรียบเทียบ',`<dl class="kv">
      <dt>การแปลผล</dt><dd>${esc(k.interpretation||'-')}</dd>
      <dt>Benchmark</dt><dd class="pre">${esc(hasText(k.benchmark)?k.benchmark:'ไม่ได้กำหนดไว้')}</dd></dl>`,'📈')}
    ${section('ข้อมูลอ้างอิง',`<dl class="kv">
      <dt>หมวด</dt><dd>${esc(catLabel(k.cat))} · ${esc(k.type)}</dd>
      <dt>ที่มา / Reference</dt><dd class="pre">${esc(k.reference||'-')}</dd>
      <dt>เริ่มใช้</dt><dd>${esc(k.started||'-')}</dd>
      <dt>ปรับปรุงล่าสุด</dt><dd>${esc(k.updated||'-')}</dd>
      ${hasText(k.reason)?`<dt>เหตุผลที่ปรับปรุง</dt><dd>${esc(k.reason)}</dd>`:''}
      ${hasText(k.note)?`<dt>หมายเหตุ</dt><dd class="pre">${esc(k.note)}</dd>`:''}
      <dt>อยู่ในเอกสาร</dt><dd>THIP KPI Dictionary หน้า PDF ที่ ${k.pages.join("–")}</dd></dl>`,'🔖')}
    <div class="row"><button class="btn" id="prevK">← ตัวก่อนหน้า</button><button class="btn" id="nextK">ตัวถัดไป →</button></div>
  </div>`;
  d.classList.add('open'); d.setAttribute('aria-hidden','false'); p.scrollTop=0; document.body.style.overflow='hidden';
  const form=$('#assignForm'), box=$('#assignBox');
  $('#dSel').onchange=e=>{ toggleSel(code,e.target.checked); form.style.display=e.target.checked?'':'none'; box.classList.toggle('on',e.target.checked); syncRow(code); };
  const upd=()=>{ setSel(code,{dept:$('#aDept').value.trim(),owner:$('#aOwner').value.trim(),source:$('#aSource').value,status:$('#aStatus').value,note:$('#aNote').value.trim()}); syncRow(code); };
  ['aDept','aOwner','aNote'].forEach(id=>$('#'+id).addEventListener('input',()=>{ if(!sel(code)){ $('#dSel').checked=true; toggleSel(code,true); form.style.display=''; box.classList.add('on'); } upd(); }));
  ['aSource','aStatus'].forEach(id=>$('#'+id).addEventListener('change',upd));
  $$('[data-sug]',p).forEach(a=>a.onclick=()=>{ $('#aDept').value=a.dataset.sug; if(!sel(code)){ $('#dSel').checked=true; toggleSel(code,true); form.style.display=''; box.classList.add('on'); } upd(); });
  $('#copyLink').onclick=()=>{ const u=location.href; (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>toast('คัดลอกลิงก์ตัวชี้วัดแล้ว'),()=>prompt('คัดลอกลิงก์นี้',u)); };
  const list=(S.f.only!==undefined?filtered():S.kpis); const idx=list.findIndex(x=>x.code===code);
  const nav=(i)=>{ if(list[i]) location.hash='#/kpi/'+list[i].code; };
  $('#prevK').onclick=()=>nav(idx-1); $('#nextK').onclick=()=>nav(idx+1);
  if(idx<=0) $('#prevK').style.visibility='hidden'; if(idx<0||idx>=list.length-1) $('#nextK').style.visibility='hidden';
}
function syncRow(code){ const row=$(`.item[data-code="${code}"]`); if(row){ const cb=$('input[type=checkbox]',row); cb.checked=!!sel(code); row.classList.toggle('sel',!!sel(code)); paintOwner(row); } }
function closeDrawer(silent){
  const d=$('#drawer'); if(!d.classList.contains('open')) return;
  d.classList.remove('open'); d.setAttribute('aria-hidden','true'); document.body.style.overflow='';
  if(!silent){ const t=$('#app').dataset.tab||'browse'; history.replaceState(null,'',t==='browse'?'#/':'#/'+t); }
  const tab=$('#app').dataset.tab; if(tab==='mine') renderMine(); else if(tab==='summary') renderSummary();
}
$('#drawer').addEventListener('click',e=>{ if(e.target.closest('[data-close]')){ const t=$('#app').dataset.tab||'browse'; location.hash=t==='browse'?'#/':'#/'+t; } });
document.addEventListener('keydown',e=>{ if(e.key==='Escape' && $('#drawer').classList.contains('open')){ const t=$('#app').dataset.tab||'browse'; location.hash=t==='browse'?'#/':'#/'+t; } });

/* ---------- mine ---------- */
function mineRows(){
  const m=S.mine; const q=norm(m.q);
  return S.kpis.filter(k=>sel(k.code)).filter(k=>{
    const s=sel(k.code);
    if(m.dept==='__none' ? !!s.dept : (m.dept && s.dept!==m.dept)) return false;
    if(m.status && s.status!==m.status) return false;
    if(m.source && s.source!==m.source) return false;
    if(q && !(k._s+norm(s.owner)+norm(s.dept)).includes(q)) return false;
    return true;
  });
}
function renderMine(){
  const m=S.mine; const all=S.kpis.filter(k=>sel(k.code));
  const depts=[...new Set(all.map(k=>sel(k.code).dept).filter(Boolean))].sort();
  if(!all.length){
    $('#app').innerHTML=`<h1>ตัวชี้วัดที่เลือก</h1><div class="card empty"><p style="font-size:1.1rem">ยังไม่ได้เลือกตัวชี้วัด</p><p>ไปที่คลังตัวชี้วัด ติ๊กเลือกตัวชี้วัดที่หน่วยงานต้องรายงาน แล้วกลับมามอบหมายผู้รับผิดชอบที่หน้านี้</p><a class="btn pri" href="#/">เปิดคลังตัวชี้วัด</a></div>`; return;
  }
  $('#app').innerHTML=`
  <div class="hero"><div><h1>ตัวชี้วัดที่เลือก (${all.length})</h1><p>กำหนดหน่วยงาน ผู้รับผิดชอบ แหล่งข้อมูล และติดตามสถานะ — แก้ในตารางได้เลย บันทึกอัตโนมัติ</p></div>
    <div class="row" id="exportBar">${exportButtons()}</div></div>
  <div class="card pad" style="margin-bottom:12px">
    <div class="row">
      <input type="search" id="mq" placeholder="ค้นหาในรายการที่เลือก…" value="${esc(m.q)}" style="flex:2;min-width:200px">
      <select id="md" class="grow"><option value="">ทุกหน่วยงาน</option><option value="__none" ${m.dept==='__none'?'selected':''}>— ยังไม่ระบุหน่วยงาน —</option>${depts.map(d=>`<option ${m.dept===d?'selected':''}>${esc(d)}</option>`).join('')}</select>
      <select id="ms" class="grow"><option value="">ทุกสถานะ</option>${STATUS.map(x=>`<option ${m.status===x?'selected':''}>${x}</option>`).join('')}</select>
      <select id="mso" class="grow"><option value="">ทุกแหล่งข้อมูล</option>${SOURCES.map(x=>`<option ${m.source===x?'selected':''}>${x}</option>`).join('')}</select>
    </div>
    <div class="row" style="margin-top:10px" id="bulk">
      <span class="muted sm"><b id="nchk">0</b> รายการที่ติ๊ก →</span>
      <input type="text" id="bDept" list="deptlist2" placeholder="กำหนดหน่วยงานให้รายการที่ติ๊ก" style="max-width:260px">
      <datalist id="deptlist2">${S.settings.depts.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
      <button class="btn sm" id="bApply">ใช้</button>
      <button class="btn sm danger" id="bRemove">เอาออกจากรายการที่เลือก</button>
    </div>
  </div>
  <div class="tw"><table id="tbl"><thead><tr><th><input type="checkbox" id="chkAll" aria-label="เลือกทั้งหมด"></th><th>รหัส</th><th>ตัวชี้วัด</th><th>หน่วยงาน</th><th>ผู้รับผิดชอบ</th><th>แหล่งข้อมูล</th><th>สถานะ</th><th>ความถี่</th><th>หมายเหตุ</th></tr></thead><tbody></tbody></table></div>`;
  bindExport();
  const body=()=>{
    const rows=mineRows();
    $('#tbl tbody').innerHTML = rows.length? rows.map(k=>{
      const s=sel(k.code);
      return `<tr data-code="${k.code}"><td><input type="checkbox" class="rc" ${m.checked.has(k.code)?'checked':''}></td>
      <td><a class="code ${k.group}" href="#/kpi/${k.code}">${k.code}</a></td>
      <td class="nm">${esc(k.name_th)}</td>
      <td><input type="text" data-f="dept" list="deptlist2" value="${esc(s.dept)}" placeholder="—"></td>
      <td><input type="text" data-f="owner" value="${esc(s.owner)}" placeholder="—"></td>
      <td><select data-f="source">${SOURCES.map(x=>`<option ${s.source===x?'selected':''}>${x}</option>`).join('')}</select></td>
      <td><select data-f="status">${STATUS.map(x=>`<option ${s.status===x?'selected':''}>${x}</option>`).join('')}</select></td>
      <td class="sm" style="white-space:nowrap">${esc(k.freq)}</td>
      <td><input type="text" data-f="note" value="${esc(s.note)}" placeholder="—"></td></tr>`;
    }).join('') : '<tr><td colspan="9" class="empty">ไม่มีรายการตามเงื่อนไข</td></tr>';
    $('#nchk').textContent=m.checked.size;
  };
  body();
  $('#mq').oninput=e=>{ m.q=e.target.value; body(); };
  $('#md').onchange=e=>{ m.dept=e.target.value; body(); };
  $('#ms').onchange=e=>{ m.status=e.target.value; body(); };
  $('#mso').onchange=e=>{ m.source=e.target.value; body(); };
  $('#tbl').addEventListener('change',e=>{
    const tr=e.target.closest('tr'); if(!tr) return; const code=tr.dataset.code;
    if(e.target.classList.contains('rc')){ e.target.checked?m.checked.add(code):m.checked.delete(code); $('#nchk').textContent=m.checked.size; return; }
    if(e.target.id==='chkAll') return;
    const f=e.target.dataset.f; if(f) setSel(code,{[f]:e.target.value.trim()});
  });
  $('#chkAll').onchange=e=>{ mineRows().forEach(k=>e.target.checked?m.checked.add(k.code):m.checked.delete(k.code)); $$('.rc').forEach(c=>c.checked=e.target.checked); $('#nchk').textContent=m.checked.size; };
  $('#bApply').onclick=()=>{ const v=$('#bDept').value.trim(); if(!m.checked.size) return toast('ติ๊กเลือกรายการก่อน'); if(!v) return toast('พิมพ์ชื่อหน่วยงานก่อน');
    m.checked.forEach(c=>setSel(c,{dept:v})); toast(`กำหนดหน่วยงานให้ ${m.checked.size} รายการแล้ว`); m.checked.clear(); renderMine(); };
  $('#bRemove').onclick=()=>{ if(!m.checked.size) return toast('ติ๊กเลือกรายการก่อน'); if(!confirm(`เอา ${m.checked.size} รายการออกจากรายการที่เลือก?`)) return;
    m.checked.forEach(c=>toggleSel(c,false)); m.checked.clear(); renderMine(); };
}

/* ---------- summary ---------- */
function summary(){
  const all=S.kpis.filter(k=>sel(k.code)); const by={};
  all.forEach(k=>{ const s=sel(k.code); const d=s.dept||'(ยังไม่ระบุหน่วยงาน)'; (by[d]=by[d]||{dept:d,n:0,noOwner:0,st:[0,0,0,0]});
    by[d].n++; if(!s.owner) by[d].noOwner++; by[d].st[Math.max(0,STATUS.indexOf(s.status))]++; });
  return {all, rows:Object.values(by).sort((a,b)=>b.n-a.n)};
}
function renderSummary(){
  const {all,rows}=summary();
  const noOwner=all.filter(k=>!sel(k.code).owner).length, noDept=all.filter(k=>!sel(k.code).dept).length;
  const done=all.filter(k=>sel(k.code).status==='รายงานแล้ว').length;
  const bySrc={}; all.forEach(k=>{const s=sel(k.code).source; bySrc[s]=(bySrc[s]||0)+1;});
  const byGrp={}; all.forEach(k=>byGrp[k.group]=(byGrp[k.group]||0)+1);
  $('#app').innerHTML=`
  <div class="hero"><div><h1>สรุปการติดตาม</h1><p>ภาพรวมสำหรับผู้ประสานงาน — ใครรับผิดชอบกี่ตัว ใครยังไม่ได้มอบหมาย</p></div><div class="row">${exportButtons()}</div></div>
  <div class="stats">
    <div class="card stat"><b>${all.length}</b><span>ตัวชี้วัดที่เลือก</span></div>
    <div class="card stat ${noDept?'warn':''}"><b>${noDept}</b><span>ยังไม่ระบุหน่วยงาน</span></div>
    <div class="card stat ${noOwner?'warn':''}"><b>${noOwner}</b><span>ยังไม่มีผู้รับผิดชอบ</span></div>
    <div class="card stat"><b>${all.length?Math.round(done*100/all.length):0}%</b><span>รายงานแล้ว (${done}/${all.length})</span></div>
  </div>
  ${all.length?`<div class="two">
   <div><h2>รายหน่วยงาน</h2><div class="tw"><table><thead><tr><th>หน่วยงาน</th><th>จำนวน</th><th>ไม่มีผู้รับผิดชอบ</th><th>ความคืบหน้า</th></tr></thead><tbody>
   ${rows.map(r=>`<tr><td><a href="#/mine" data-dept="${esc(r.dept)}">${esc(r.dept)}</a></td><td>${r.n}</td><td>${r.noOwner?`<span class="st st1">${r.noOwner}</span>`:'<span class="muted">0</span>'}</td>
   <td><div class="bar" title="รายงานแล้ว ${r.st[3]}/${r.n}"><i style="width:${Math.round(r.st[3]*100/r.n)}%"></i></div><div class="xs muted">${r.st.map((c,i)=>c?STATUS[i]+' '+c:'').filter(Boolean).join(' · ')}</div></td></tr>`).join('')}
   </tbody></table></div></div>
   <div><h2>รายกลุ่มตัวชี้วัด</h2><div class="tw"><table><tbody>${Object.keys(byGrp).map(g=>`<tr><td><span class="code ${g}">${g}</span></td><td>${GROUPS[g]}</td><td><b>${byGrp[g]}</b></td></tr>`).join('')}</tbody></table></div>
   <h2 style="margin-top:16px">แหล่งข้อมูล</h2><div class="tw"><table><tbody>${SOURCES.filter(x=>bySrc[x]).map(x=>`<tr><td>${x}</td><td><b>${bySrc[x]}</b></td></tr>`).join('')}</tbody></table></div></div></div>`
  :'<div class="card empty">ยังไม่ได้เลือกตัวชี้วัด</div>'}`;
  bindExport();
  $$('a[data-dept]').forEach(a=>a.addEventListener('click',()=>{ S.mine.dept=a.dataset.dept.startsWith('(')?'__none':a.dataset.dept; }));
}

/* ---------- export ---------- */
function exportButtons(){
  return `<button class="btn pri" data-exp="xlsx">⬇ Excel (.xlsx)</button><button class="btn" data-exp="copy">คัดลอกไปวางใน Google Sheets</button><button class="btn" data-exp="csv">CSV</button><button class="btn" data-exp="all">ส่งออกทั้งคลัง (${S.kpis.length})</button>`;
}
function bindExport(){ $$('[data-exp]').forEach(b=>b.onclick=()=>doExport(b.dataset.exp)); }
const MONTHS=['ต.ค.','พ.ย.','ธ.ค.','ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.'];
function tableMain(list){
  const head=['ลำดับ','รหัส','กลุ่ม','หมวด','ประเภท','ชื่อตัวชี้วัด','Indicator name','หน่วยงานที่รับผิดชอบ','ผู้รับผิดชอบ','แหล่งข้อมูล','สถานะ','ความถี่','หน่วยวัด','สูตร','ตัวตั้ง (a)','ตัวหาร (b)','รหัสโรค/หัตถการ ตัวตั้ง','รหัสโรค/หัตถการ ตัวหาร','เกณฑ์เปรียบเทียบ','การแปลผล','หมายเหตุ','แก้ไขล่าสุด'];
  const rows=list.map((k,i)=>{ const s=sel(k.code)||{};
    return [i+1,k.code,GROUPS[k.group],catShort(k.cat),k.type,k.name_th,k.name_en,s.dept||'',s.owner||'',s.source||'',s.status||'',k.frequency,k.unit,k.formula,k.numerator,k.denominator,k.icd_numerator,k.icd_denominator,k.benchmark,k.interpretation,s.note||'',s.updated_at?fmtDate(s.updated_at):'']; });
  return [head,...rows];
}
function doExport(kind){
  const list = kind==='all' ? S.kpis.slice() : S.kpis.filter(k=>sel(k.code));
  if(!list.length) return toast('ยังไม่ได้เลือกตัวชี้วัด');
  const aoa=tableMain(list);
  if(kind==='copy'){
    const tsv=aoa.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join('\t')).join('\n');
    (navigator.clipboard?navigator.clipboard.writeText(tsv):Promise.reject()).then(()=>toast('คัดลอกแล้ว – เปิด Google Sheets แล้วกด Ctrl+V ที่เซลล์ A1'),()=>toast('เบราว์เซอร์ไม่อนุญาตให้คัดลอก ใช้ Excel/CSV แทน'));
    return;
  }
  const stamp=new Date().toISOString().slice(0,10);
  if(kind==='csv'){
    const csv='﻿'+aoa.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    dl(new Blob([csv],{type:'text/csv;charset=utf-8'}),`THIP-KPI-${stamp}.csv`); return;
  }
  if(typeof XLSX==='undefined') return toast('โหลดไลบรารี Excel ไม่สำเร็จ ลอง CSV แทน');
  const wb=XLSX.utils.book_new();
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols']=[5,14,16,22,22,50,40,22,22,14,14,10,12,12,40,40,30,30,30,20,24,18].map(w=>({wch:w}));
  ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:aoa.length-1,c:aoa[0].length-1}})};
  XLSX.utils.book_append_sheet(wb,ws,kind==='all'?'ตัวชี้วัดทั้งหมด':'ตัวชี้วัดที่เลือก');
  if(kind!=='all'){
    const {rows}=summary();
    const sa=[['หน่วยงาน','จำนวนตัวชี้วัด','ไม่มีผู้รับผิดชอบ',...STATUS],...rows.map(r=>[r.dept,r.n,r.noOwner,...r.st])];
    const ws2=XLSX.utils.aoa_to_sheet(sa); ws2['!cols']=[30,14,16,12,14,16,12].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws2,'สรุปรายหน่วยงาน');
    const tr=[['รหัส','ชื่อตัวชี้วัด','หน่วยงาน','ผู้รับผิดชอบ','ความถี่','หน่วยวัด',...MONTHS,'หมายเหตุ'],
      ...list.map(k=>{const s=sel(k.code);return [k.code,k.name_th,s.dept||'',s.owner||'',k.frequency,k.unit,...MONTHS.map(()=>''),''];})];
    const ws3=XLSX.utils.aoa_to_sheet(tr); ws3['!cols']=[14,50,22,22,10,12,...MONTHS.map(()=>({wch:6}).wch),20].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws3,'ติดตามรายเดือน');
  }
  XLSX.writeFile(wb,`THIP-KPI-${(S.settings.hospital||'').replace(/\s+/g,'_')}-${stamp}.xlsx`);
}
function dl(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500); }

/* ---------- settings ---------- */
function renderSettings(){
  const remote=Sync.remote();
  $('#app').innerHTML=`
  <h1>ตั้งค่า</h1>
  <div class="two" style="margin-top:12px">
   <div class="card pad">
     <h2>ข้อมูลโรงพยาบาล</h2>
     <label class="f">ชื่อโรงพยาบาล (แสดงที่หัวเว็บและชื่อไฟล์ Excel)</label><input type="text" id="sHosp" value="${esc(S.settings.hospital)}">
     <label class="f">รายชื่อหน่วยงาน (หนึ่งบรรทัดต่อหนึ่งหน่วยงาน)</label><textarea id="sDepts" style="min-height:280px">${esc(S.settings.depts.join('\n'))}</textarea>
     <div class="row" style="margin-top:10px"><button class="btn pri" id="sSave">บันทึก</button><button class="btn" id="sReset">คืนค่ารายชื่อหน่วยงานเริ่มต้น</button></div>
   </div>
   <div>
    <div class="card pad">
      <h2>การเก็บข้อมูลร่วมกัน</h2>
      ${remote?`<div class="note info">เชื่อมต่อ <b>Google Sheet</b> แล้ว — ทุกคนที่เปิดเว็บนี้เห็นและแก้ข้อมูลชุดเดียวกัน ผู้ประสานงานเปิดดูใน Google Sheet ได้ทันที</div>
        <p class="sm muted">URL: <code class="i">${esc(CFG.API_URL.slice(0,60))}…</code></p><button class="btn" id="sRefresh">โหลดข้อมูลล่าสุดจาก Sheet</button>`
      :`<div class="note"><b>โหมดทดลอง</b> — ข้อมูลที่เลือก/มอบหมายถูกเก็บเฉพาะในเบราว์เซอร์เครื่องนี้ ยังไม่แชร์ข้ามเครื่อง<br>
        เมื่อพร้อมใช้งานจริง ตั้ง Google Apps Script ตามขั้นตอนใน <code class="i">README.md</code> แล้วใส่ URL ใน <code class="i">config.js</code></div>`}
    </div>
    <div class="card pad" style="margin-top:14px">
      <h2>สำรอง / นำเข้าข้อมูล</h2>
      <p class="sm muted">ส่งออกเป็นไฟล์ JSON เพื่อสำรอง หรือย้ายไปเครื่องอื่น และนำเข้ากลับได้</p>
      <div class="row"><button class="btn" id="bkOut">⬇ สำรองข้อมูล (.json)</button><label class="btn" style="cursor:pointer">⬆ นำเข้า<input type="file" id="bkIn" accept=".json" hidden></label>
      <button class="btn danger" id="bkClear">ล้างข้อมูลในเครื่องนี้</button></div>
    </div>
    <div class="card pad" style="margin-top:14px">
      <h2>เกี่ยวกับข้อมูล</h2>
      <p class="sm muted" style="margin:0">เนื้อหาตัวชี้วัดดึงจาก <i>THIP KPI Dictionary</i> (สถาบันรับรองคุณภาพสถานพยาบาล) ปีงบประมาณ ${esc(CFG.FISCAL_YEAR)} จำนวน ${S.kpis.length} ตัวชี้วัด ระบบนี้เป็นเครื่องมือช่วยอ่านและติดตาม ไม่ใช่เอกสารทางการ — ตรวจสอบนิยามกับฉบับ PDF ต้นฉบับ (ระบุเลขหน้าในแต่ละตัวชี้วัด) ก่อนนำไปใช้รายงานจริง</p>
    </div>
   </div></div>`;
  $('#sSave').onclick=()=>{ S.settings.hospital=$('#sHosp').value.trim()||CFG.HOSPITAL_NAME; S.settings.depts=$('#sDepts').value.split('\n').map(x=>x.trim()).filter(Boolean); Sync.saveSettings(); paintHead(); toast('บันทึกการตั้งค่าแล้ว'); };
  $('#sReset').onclick=()=>{ $('#sDepts').value=DEFAULT_DEPTS.join('\n'); };
  const rf=$('#sRefresh'); if(rf) rf.onclick=async()=>{ await Sync.load(); renderSettings(); refreshCount(); toast('โหลดข้อมูลล่าสุดแล้ว'); };
  $('#bkOut').onclick=()=>dl(new Blob([JSON.stringify({version:1,settings:S.settings,sel:S.sel},null,1)],{type:'application/json'}),`THIP-KPI-backup-${new Date().toISOString().slice(0,10)}.json`);
  $('#bkIn').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; try{ const j=JSON.parse(await f.text()); if(!j.sel) throw 0;
      if(!confirm(`นำเข้า ${Object.keys(j.sel).length} รายการ? (จะทับรายการรหัสเดียวกัน)`)) return;
      Object.keys(j.sel).forEach(c=>{ S.sel[c]=j.sel[c]; Sync.touch(c); }); if(j.settings){ Object.assign(S.settings,j.settings); Sync.saveSettings(); }
      refreshCount(); paintHead(); toast('นำเข้าข้อมูลแล้ว'); renderSettings(); }catch(err){ toast('ไฟล์ไม่ถูกต้อง'); } };
  $('#bkClear').onclick=()=>{ if(confirm('ล้างข้อมูลที่เลือก/มอบหมายในเครื่องนี้ทั้งหมด? (ข้อมูลใน Google Sheet ไม่ถูกลบ)')){ S.sel={}; LS.set('thip_sel_v1',{}); LS.set('thip_pending_v1',[]); Sync.pending.clear(); refreshCount(); toast('ล้างข้อมูลแล้ว'); } };
}
function paintHead(){ $('#hospName').textContent=S.settings.hospital||CFG.HOSPITAL_NAME; document.title=`THIP KPI Planner – ${S.settings.hospital||''}`; }

/* ---------- boot ---------- */
async function boot(){
  try{
    const r=await fetch('data/kpis.json'); const j=await r.json();
    S.kpis=j.kpis; S.cats=j.cats;
    S.kpis.forEach(k=>{ S.byCode[k.code]=k; k._s=norm([k.code,k.name_th,k.name_en,k.type,k.definition,k.objective,k.numerator,k.denominator,k.icd_numerator,k.icd_denominator,catShort(k.cat),GROUPS[k.group]].join(' ')); });
  }catch(e){ $('#app').innerHTML='<div class="card empty">โหลดข้อมูลตัวชี้วัดไม่สำเร็จ (data/kpis.json) — ถ้าเปิดไฟล์ตรงจากเครื่อง ให้รันผ่านเว็บเซิร์ฟเวอร์ เช่น <code class="i">python -m http.server</code></div>'; return; }
  await Sync.load(); paintHead(); refreshCount();
  window.addEventListener('hashchange',route);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden && Sync.remote() && !Sync.pending.size && !$('#drawer').classList.contains('open') && ['mine','summary'].includes($('#app').dataset.tab)){ Sync.load().then(()=>{ refreshCount(); renderTab($('#app').dataset.tab); }); } });
  route();
}
boot();
})();
