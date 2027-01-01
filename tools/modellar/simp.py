import numpy as np,meshoptimizer as mo,ctypes as ct
from meshoptimizer.simplifier import lib
u32p=ct.POINTER(ct.c_uint);fp=ct.POINTER(ct.c_float);z=ct.c_size_t
lib.meshopt_simplifyWithAttributes.argtypes=[u32p,u32p,z,fp,z,z,fp,z,fp,z,ct.POINTER(ct.c_ubyte),z,ct.c_float,ct.c_uint,fp]; lib.meshopt_simplifyWithAttributes.restype=z
def simp(p,n,u,f,T,wt=None,uvw=.6,nw=.25):
    used,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,3).astype(np.uint32); p,n,u=p[used],n[used],u[used]
    P=np.ascontiguousarray(p,np.float32); A=np.ascontiguousarray(np.c_[n,u],np.float32); W=np.array([nw]*3+[uvw]*2,np.float32); I=f.ravel().copy(); out=np.zeros_like(I)
    k=mo.simplify_with_attributes(out,I,P,A,W,target_index_count=T*3,target_error=1.,options=0) if len(I)>T*3 else 0
    r=out[:k] if k else I
    if k>T*3*1.15:
        o2=np.zeros_like(r); k2=mo.simplify_with_attributes(o2,r.copy(),P,A,W,target_index_count=T*3,target_error=1.,options=8); r=o2[:k2]   # 8: Prune
    r=r.reshape(-1,3); u2,i2=np.unique(r,return_inverse=True); return used[u2],i2.reshape(-1,3)
