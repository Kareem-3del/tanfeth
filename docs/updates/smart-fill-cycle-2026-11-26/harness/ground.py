"""Offline model of the sentence check: light Arabic stemming, share of a sentence's words found in the project files."""
import json,re,glob,sys
PRE=('وبال','وكال','فبال','ولل','وال','بال','كال','فال','لل','ال','و','ف','ب','ل','ك')
SUF=('يات','تها','تهم','هما','ها','هم','هن','ات','ون','ين','ان','ته','تي','نا','يه','ية','ه','ة','ي','ا','ت')
def norm(t):
    t=re.sub(r'[ً-ْٰـ]','',t)
    M={**{c:str(i) for i,c in enumerate('٠١٢٣٤٥٦٧٨٩')},'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'}
    return ''.join(M.get(c,c) for c in t).lower()
def stem(w):
    if w.isdigit() or re.match(r'^[a-z0-9.\-/]+$',w): return w
    for p in PRE:
        if w.startswith(p) and len(w)-len(p)>=3: w=w[len(p):]; break
    for s in SUF:
        if w.endswith(s) and len(w)-len(s)>=3: w=w[:-len(s)]; break
    return w
def toks(t):
    t=re.sub(r'([^\W\d_])(?=\d)',r'\1 ',norm(t)); t=re.sub(r'(\d)(?=[^\W\d_])',r'\1 ',t)
    return [w.strip('.') for w in re.split(r'[^\w.]+',t) if w.strip('.')]
STOP=set(map(stem,'في من على الى عن مع او ان التي الذي هذا هذه ذلك تلك كل اي ما لا بما كما حسب وفق وفقا قبل بعد عند خلال بين ضمن دون غير حتى ثم قد يتم تتم يجب يلتزم المتعاقد الجهة الحكومية جميع كافة وذلك حيث اذا لدى نحو عبر ذات به بها له لها فيه فيها منه منها عليه عليها اليه اليها هو هي'.split()))
def content(t): return [s for s in map(stem,toks(t)) if (len(s)>1 or s.isdigit()) and s not in STOP]
def nums(t): return [m.replace(',','') for m in re.findall(r'\d[\d,]*(?:\.\d+)?',norm(t))]
def split(text):
    return [x for x in re.split(r'\n+|(?<=[.؛])\s+',text) if x.strip()]
def check(sentence,bstems,bnums):
    c=content(re.sub(r'^\s*(?:[-•–*]|\(?\d{1,2}[\).\-]|[اأبجدهوزحطي][\).\-])\s*','',sentence))
    if len(c)<4: return None,c
    share=sum(w in bstems for w in c)/len(c)
    badnum=[x for x in nums(re.sub(r'^\s*\(?\d{1,2}[\).\-]\s*','',sentence)) if x not in bnums]
    return (share,badnum),c

def local_share(c, btoks, pos, window=None):
    """Best share of the sentence's content stems found together inside one stretch of the files."""
    need=set(c)
    if not need: return 1.0
    W=window or max(80,len(c)*4)
    hits=sorted((i,w) for w in need for i in pos.get(w,()))
    best=0; from collections import Counter
    cnt=Counter(); j=0; have=0
    for i,(p,w) in enumerate(hits):
        cnt[w]+=1
        if cnt[w]==1: have+=1
        while hits[j][0] < p-W:
            cnt[hits[j][1]]-=1
            if cnt[hits[j][1]]==0: have-=1
            j+=1
        if have>best: best=have
    return best/len(need)
def index(src):
    bt=[s for s in map(stem,toks(src))]
    pos={}
    for i,w in enumerate(bt): pos.setdefault(w,[]).append(i)
    return bt,pos
