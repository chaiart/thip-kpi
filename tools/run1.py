import pymupdf, re, json, sys, collections
sys.path.insert(0,'/tmp/work')
from extract import *
d=pymupdf.open(PDF)
pages=[]
for i,p in enumerate(d):
    tabs=p.find_tables().tables
    if not tabs: pages.append(None); continue
    t=max(tabs,key=lambda t:(t.bbox[3]-t.bbox[1]))
    rows=[]
    for row in t.rows:
        cells=[c for c in row.cells if c]
        if not cells: continue
        lab=join_lines(cell_lines(p,cells[0])) if len(cells)>1 else ''
        val=join_lines(cell_lines(p,cells[-1]))
        sub=join_lines(cell_lines(p,cells[1])) if len(cells)>2 else ''
        sublines=cell_lines(p,cells[1]) if len(cells)>2 else []
        vlines=cell_lines(p,cells[-1])
        rows.append(dict(label=lab,sub=sub,subpos=[(y,tx) for y,tx in sublines],val=val,vlines=vlines,ncells=len(cells)))
    pages.append(dict(page=i+1,rows=rows,header=p.get_text('text',clip=(0,0,595,58))[:40]))
json.dump(pages,open('pages.json','w'),ensure_ascii=False)
withcode=[p for p in pages if p and any(r['label'].startswith('รหัสตัวชี้วัด') for r in p['rows'])]
print(len(pages),len([p for p in pages if p]),len(withcode))
nocode=[p['page'] for p in pages if p and p not in withcode]
print('table pages without code:',nocode[:60],len(nocode))
c=collections.Counter(r['label'] for p in pages if p for r in p['rows'])
for k,v in c.most_common(40): print(v,k)
