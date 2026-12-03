import json, re, sys, pymupdf
sys.path.insert(0,'/tmp/work')
from extract import mapch, PDF
pages=[p for p in json.load(open('pages.json')) if p]
def norm(l): return re.sub(r'\s+','',l)
def getrow(rows,prefix):
    pre=norm(prefix)
    return [r for r in rows if norm(r['label']).startswith(pre)]
def split_ndm(r):
    """split a numerator/denominator row into (num, den) using sublabel y"""
    ys=[y for y,t in r['subpos']]
    sub=[t for y,t in r['subpos']]
    vl=r['vlines']
    if len(ys)>=2:
        yden=ys[sub.index('ตัวหาร')] if 'ตัวหาร' in sub else ys[1]
        a=[x for x in vl if x[0]<yden-3]; b=[x for x in vl if x[0]>=yden-3]
    else:
        a=vl; b=[]
    from extract import join_lines
    return join_lines([tuple(x) for x in a]).strip(), join_lines([tuple(x) for x in b]).strip()
KEYS=[('รหัสตัวชี้วัด','code'),('หมวดตัวชี้วัด','group_th'),('ประเภทตัวชี้วัด','type'),('ชื่อตัวชี้วัด(ภาษาไทย)','name_th'),('ชื่อตัวชี้วัด(ภาษาอังกฤษ)','name_en'),
 ('นิยาม','definition'),('วัตถุประสงค์','objective'),('สูตรในการคำนวณ','formula'),('ข้อมูลที่ต้องการ','data'),('รหัสโรค','icd'),('ความถี่','frequency'),
 ('หน่วยวัด','unit'),('Benchmark','benchmark'),('วิธีการแปลผล','interpretation'),('ที่มา','reference'),('วันเดือนปีที่เริ่มใช้','started'),
 ('วันเดือนปีที่ปรับปรุง','updated'),('เหตุผลของการปรับปรุง','reason'),('หตุผลของการปรับปรุง','reason'),('หมายเหตุ','note')]
def keyof(label):
    n=norm(label)
    if not n: return None
    for pre,k in KEYS:
        if n.startswith(norm(pre)): return k
    return '?'
from extract import join_lines
def addtext(old,new):
    new=new.strip()
    if not new: return old
    if not old: return new
    if re.match(r'^(\d+[\.\)]|[-•–\uf0b7]|[ก-ฮ]\.)\s*',new) or old.endswith('\n'): return old+'\n'+new
    l=old[-1]; f=new[0]; lat=lambda c: c.isascii() and c!=' '
    return old+(' ' if (lat(l) and lat(f)) or (lat(l)!=lat(f) and l!=' ') else '')+new
bypage={p['page']:p for p in pages}
codepages=sorted(p['page'] for p in pages if any(r['label'].startswith('รหัสตัวชี้วัด') for r in p['rows']))
lo,hi=codepages[0],codepages[-1]
raw=[]   # list of dict
cur=None
for n in range(lo,hi+3):
    p=bypage.get(n)
    if not p: cur=None; continue
    keys=[keyof(r['label']) for r in p['rows']]
    iscode='code' in keys
    if iscode:
        cur={'_pages':[n]}; raw.append(cur)
    else:
        if cur is None or '?' in keys or 'group_th' in keys: cur=None; continue
        cur['_pages'].append(n)
    last=None
    for r,k in zip(p['rows'],keys):
        if k is None:
            if last is None: continue
            k=last
            if k in ('data','icd'):
                cur[k+'_den']=addtext(cur.get(k+'_den') or cur.get(k+'_num',''),r['val']) if cur.get(k+'_den') else None
                if cur[k+'_den'] is None: cur[k+'_num']=addtext(cur.get(k+'_num',''),r['val']); del cur[k+'_den']
            else: cur[k]=addtext(cur.get(k,''),r['val'])
            continue
        last=k
        if k in ('data','icd'):
            a,b=split_ndm(r)
            cur[k+'_num']=addtext(cur.get(k+'_num',''),a)
            if b: cur[k+'_den']=addtext(cur.get(k+'_den',''),b)
        else:
            cur[k]=addtext(cur.get(k,''),r['val']) if k in cur and cur[k] else r['val'].strip()
recs=[]
for c in raw:
    m=re.match(r'^([A-Z]{2}-[A-Z]{3}-\d{4})\s*(?:\((.*)\))?$',c['code'].strip())
    code=m.group(1); note=(m.group(2) or '').strip()
    is_new=note.upper()=='NEW'; old=''
    if note.startswith('เดิม'): old=note.replace('เดิม','').strip()
    elif note and not is_new: old=note
    interp=c.get('interpretation','')
    direction='lower' if 'น้อย' in interp else ('higher' if 'มาก' in interp else 'other')
    recs.append(dict(code=code,group=code[:2],cat=code[:6],type=c.get('type',''),name_th=c.get('name_th',''),name_en=c.get('name_en',''),
        definition=c.get('definition',''),objective=c.get('objective',''),formula=c.get('formula',''),
        numerator=c.get('data_num',''),denominator=c.get('data_den',''),icd_numerator=c.get('icd_num',''),icd_denominator=c.get('icd_den',''),
        frequency=c.get('frequency',''),unit=c.get('unit',''),benchmark=c.get('benchmark',''),interpretation=interp,direction=direction,
        reference=c.get('reference',''),started=c.get('started',''),updated=c.get('updated',''),reason=c.get('reason',''),note=c.get('note',''),
        is_new=is_new,old_code=old,page=c['_pages'][0],pages=c['_pages']))
print(len(recs))
# categories from front matter
d=pymupdf.open(PDF)
txt=''
for i in range(7,11):
    t=''.join(mapch(c) for c in d[i].get_text())
    txt+=t+'\n'
txt=re.sub(r'\s*\n\s*',' ',txt)
cats={}
for m in re.finditer(r'\d+\.\s*(หมวด[^()]*?)\(([^()]*?)\s*:\s*([A-Z]{3})\)',txt):
    cats[m.group(3)]=dict(th=m.group(1).strip(),en=m.group(2).strip())
print(len(cats)); 
json.dump(dict(recs=recs,cats=cats),open('raw_kpis.json','w'),ensure_ascii=False,indent=1)
missing=[c for c in {r['cat'][3:] for r in recs} if c not in cats]
print('missing cats',missing)
# anomalies
for r in recs:
    bad=[k for k in ('name_th','name_en','definition','formula','frequency','unit','interpretation') if not r[k]]
    if bad: print(r['code'],r['page'],bad)
import collections
print(collections.Counter(r['frequency'] for r in recs).most_common(10))
print(collections.Counter(r['unit'] for r in recs).most_common(12))
print(collections.Counter(r['direction'] for r in recs))
