"""Uzoqdan ko‘rinadigan eng yengil tur: o‘sha nuqtalar, faqat uchburchaklar ro‘yxati qisqa ("j" bo‘limi). Teksturasi va suyaklari umumiy.
python3 far.py papka id=nishon…"""
import sys,json,struct,numpy as np,meshoptimizer as mo
sys.path.insert(0,'/tmp/g'); import simp
def far(fn,T):
    b=open(fn,'rb').read(); n=struct.unpack('<I',b[:4])[0]; H=json.loads(b[4:4+n]); B=b[4+n:]; S=H['s']
    if 'j' in S: B=B[:S['j'][0]]; del S['j']
    g=lambda k,t:np.frombuffer(B[S[k][0]:S[k][0]+S[k][1]],t)
    p=g('p','<u2').reshape(-1,3)/65535*np.array(H['e']); nr=g('n','i1').reshape(-1,4)[:,:3]/127; u=g('u','<u2').reshape(-1,2)/65535; f=g('i','<u2').astype(np.uint32)
    P=np.ascontiguousarray(p,np.float32); A=np.ascontiguousarray(np.c_[nr,u],np.float32); W=np.array([.1]*3+[.35]*2,np.float32); best=f
    for opt in (0,32,40):
        o=np.zeros_like(f); k=mo.simplify_with_attributes(o,f.copy(),P,A,W,target_index_count=T*3,target_error=1.,options=opt)
        if 0<k<len(best): best=o[:k].copy()
        if k<=T*3*1.1: break
    o=np.zeros_like(best); mo.optimize_vertex_cache(o,best,best.size,len(P)); d=o.astype('<u2').tobytes(); d+=b'\0'*(-len(d)%4)
    S['j']=[len(B),best.size*2]; h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(fn,'wb').write(struct.pack('<I',len(h))+h+B+d); return f.size//3,best.size//3
if __name__=='__main__':
    from specs import C; from props import W
    for i in C: print(i,*far(f'{sys.argv[1]}/{i}-l.bin',560),end='; ')
    for i in W: print(i,*far(f'{sys.argv[1]}/{i}-l.bin',70),end='; ')
