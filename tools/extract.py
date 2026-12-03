import pymupdf, re, json, sys
sys.path.insert(0,'/tmp/work')
from pua import M
PDF='/mnt/user-data/uploads/0c857952-25112569_THIP_2026_Final_V.5.pdf'
MARKS=set([0x0E31]+list(range(0x0E34,0x0E3B))+list(range(0x0E47,0x0E4F)))
TONES=set(range(0x0E48,0x0E4C))
def mapch(c):
    o=ord(c)
    return M.get(o,c) if 0xF700<=o<=0xF71F else c
def line_text(chars):
    cs=[]
    for ch in chars:
        c=mapch(ch['c'])
        if c=='' : continue
        x0,y0,x1,y1=ch['bbox']
        cs.append((c,x0,x1))
    bases=[]; marks=[]
    for c,x0,x1 in cs:
        if len(c)==1 and ord(c) in MARKS: marks.append((c,(x0+x1)/2))
        else: bases.append([c,x0,x1,[]])
    if not bases: return ''.join(c for c,_,_ in cs)
    for c,cx in marks:
        cand=[b for b in bases if b[2]<=cx+0.6]
        if cand:
            best=max(cand,key=lambda b:(b[2],b[1]))
        else:
            best=bases[0]
        best[3].append((c,cx))
    out=[]
    for i,b in enumerate(bases):
        c=b[0]
        ms=b[3]
        # order: vowels (non tone) first then tones/others; stable by x
        vow=[m for m,_ in ms if ord(m) not in range(0x0E47,0x0E4F)]
        ton=[m for m,_ in ms if ord(m) in range(0x0E47,0x0E4F)]
        if c=='ำ' and ton:
            out.append(''.join(ton)+c+''.join(vow))
        else:
            out.append(c+''.join(vow)+''.join(ton))
    return ''.join(out)
def cell_lines(page,bbox,pad=0.8):
    r=pymupdf.Rect(bbox)+(pad,pad,-pad,-pad)
    d=page.get_text('rawdict',clip=r)
    lines=[]
    for b in d['blocks']:
        if b.get('type')!=0: continue
        for l in b['lines']:
            chars=[ch for s in l['spans'] for ch in s['chars']]
            t=line_text(chars).rstrip()
            if t.strip(): lines.append((l['bbox'][1],t))
    return lines
def join_lines(lines):
    out=''
    for _,t in lines:
        t=t.strip()
        if not out: out=t; continue
        if re.match(r'^(\d+[\.\)]|[-•–]|[ก-ฮ]\.|\d+\.\d+\))\s',t) or re.match(r'^(Pdx|Sdx|Proc|a\s*=|b\s*=|[a-z]\s*=)',t) : out+='\n'+t
        else:
            l=out[-1]; f=t[0]
            lat=lambda c: c.isascii() and c not in ' '
            out+=(' ' if (lat(l) and lat(f)) or (lat(l)!=lat(f) and l!=' ') else '')+t
    return out
if __name__=='__main__':
    d=pymupdf.open(PDF)
    p=d[24]
    t=p.find_tables().tables[0]
    for row in t.rows:
        cells=[c for c in row.cells if c]
        lab=join_lines(cell_lines(p,cells[0])); val=join_lines(cell_lines(p,cells[-1]))
        print(lab,'=>',val[:100].replace('\n','⏎'))
