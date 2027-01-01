import sys; sys.path.insert(0,'/tmp/g')
import numpy as np,json,os
from build import *; from rig import rig; from specs import C
from concurrent.futures import ProcessPoolExecutor
def one(id):
    r=rig(id); sp,J,g=r['src']; p,n,f=sp,g['n'],r['f']
    if C[id].get('mirror'): f=f[:,::-1]
    m=np.zeros(len(f),int); D=dense(p,n,f,g['u'],g['mats'],m); k=.03*np.ptp(p,axis=0).max(); D=D+(cKDTree(np.c_[D[0],D[1]*k]),)
    P,N,F,first=weld(p,n,f)
    # har nuqtaning burilishi: src normal -> dam holati normali (kichik qoldiq farq muhim emas)
    from rig import rot
    R=np.stack([rot(a,b) if a@b>-.95 else np.eye(3) for a,b in zip(n[first],r['n'][first]*([-1,1,1] if C[id].get('mirror') else 1))])
    if C[id].get('mirror'): R=np.diag([-1,1,1])@R
    ex=(r['p'][first],None,r['bn'][first],r['wt'][first],R); o=[]
    mir=C[id].get('mirror')
    for tag,T,S,hi in (('l',1700,512,0),('h',7000,1024,1)):
        o.append(lod(id,tag,(P,N,F),T,S,hi,0,D,ex,mir=mir,head=(J['nose'],np.clip(1.6-np.linalg.norm(P-J['nose'],axis=1)/(.09*np.ptp(P,axis=0).max()),0,1))) )
    json.dump(dict(m=r['m'],h=C[id]['h'],slug=C[id]['slug']),open(f'{OUT}/{id}.json','w')); return id,[x[:2] for x in o],[os.path.getsize(f'{OUT}/{id}-{t}.bin')//1024 for t in 'lh']
if __name__=='__main__':
    with ProcessPoolExecutor(4) as x:
        for r in x.map(one,sys.argv[1:] or list(C)): print(*r,flush=True)
