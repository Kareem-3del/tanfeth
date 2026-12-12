import sys, zipfile, re
from xml.etree import ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
def ptext(p): return ''.join(t.text or '' for t in p.iter(W+'t'))
def walk(body, out, depth=0):
    for el in body:
        if el.tag==W+'p':
            t=ptext(el).strip()
            if t:
                st=el.find(f'{W}pPr/{W}pStyle'); s=st.get(W+'val') if st is not None else ''
                out.append(('P',s,t))
        elif el.tag==W+'tbl':
            rows=[[ ' / '.join(ptext(p).strip() for p in tc.iter(W+'p') if ptext(p).strip()) for tc in tr.findall(W+'tc')] for tr in el.findall(W+'tr')]
            out.append(('T','',rows))
        elif el.tag==W+'sdt':
            c=el.find(W+'sdtContent')
            if c is not None: walk(c,out,depth)
def read(path):
    z=zipfile.ZipFile(path); root=ET.fromstring(z.read('word/document.xml')); out=[]; walk(root.find(W+'body'),out); return out
if __name__=='__main__':
    for kind,s,v in read(sys.argv[1]):
        if kind=='P': print(f'[{s}] {v}' if s else v)
        else:
            print(f'<<TABLE {len(v)} rows x {max(map(len,v)) if v else 0}>>')
            for r in v[:int(sys.argv[2]) if len(sys.argv)>2 else 6]: print('  | '+' | '.join(c[:60] for c in r))
