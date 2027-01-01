import sys,json,os,struct,io; sys.path.insert(0,'/tmp/g')
import numpy as np,glb,xatlas; from simp import lib; import ctypes as ct
from scipy.spatial import cKDTree
from scipy import ndimage as nd
from PIL import Image
OUT='/tmp/g/out'; os.makedirs(OUT,exist_ok=True)
def simplify(P,A,W,I,T,opt=0):
    P=np.ascontiguousarray(P,np.float32);A=np.ascontiguousarray(A,np.float32);W=np.array(W,np.float32);I=np.ascontiguousarray(I,np.uint32).ravel(); out=np.zeros_like(I); c=lambda a,t:a.ctypes.data_as(ct.POINTER(t))
    k=lib.meshopt_simplifyWithAttributes(c(out,ct.c_uint),c(I,ct.c_uint),len(I),c(P,ct.c_float),len(P),12,c(A,ct.c_float),A.shape[1]*4,c(W,ct.c_float),len(W),None,T*3,1.,opt,None); return out[:k].reshape(-1,3).copy()
def bary(p,n,f,u,N):
    r=np.random.default_rng(2); a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]; A=np.linalg.norm(np.cross(b-a,c-a),axis=1); t=r.choice(len(f),N,p=A/A.sum()); s=np.sqrt(r.random(N)); v=r.random(N); w=np.stack([1-s,s*(1-v),s*v],1)[:,:,None]
    N_=(n[f[t]]*w).sum(1); return (p[f[t]]*w).sum(1),N_/(np.linalg.norm(N_,axis=1,keepdims=True)+1e-9),(u[f[t]]*w).sum(1),t,w
def samp(im,uv):
    T=np.asarray(im.convert('RGB')).astype(np.float32); h,w=T.shape[:2]; x=(uv[:,0]%1)*w-.5; y=(uv[:,1]%1)*h-.5; i=np.floor(x).astype(int);j=np.floor(y).astype(int);a=(x-i)[:,None];b=(y-j)[:,None]
    return (T[j%h,i%w]*(1-a)+T[j%h,(i+1)%w]*a)*(1-b)+(T[(j+1)%h,i%w]*(1-a)+T[(j+1)%h,(i+1)%w]*a)*b
def tang(p,n,f,u):
    """Uchburchak bo‘yicha T va B (glTF tartibi: v pastga)."""
    a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]; e1,e2=b-a,c-a; d1,d2=u[f[:,1]]-u[f[:,0]],u[f[:,2]]-u[f[:,0]]; r=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; r=np.where(np.abs(r)<1e-12,1e-12,r)[:,None]
    T=(e1*d2[:,1:]-e2*d1[:,1:])/r; B=(e2*d1[:,:1]-e1*d2[:,:1])/r; return T,-B   # B: v yuqoriga
def ortho(T,B,n):
    # three.js getTangentFrame kabi: T va B normaga proyeksiya, umumiy masshtab
    T=T-n*(T*n).sum(1,keepdims=True);B=B-n*(B*n).sum(1,keepdims=True); m=np.maximum(np.linalg.norm(T,axis=1),np.linalg.norm(B,axis=1))[:,None]+1e-9; return T/np.linalg.norm(T,axis=1,keepdims=True).clip(1e-9),B/np.linalg.norm(B,axis=1,keepdims=True).clip(1e-9)
def dense(p,n,f,u,mats,m,N=1800000,nmap=True):
    S,Nn,uv,t,w=bary(p,n,f,u,N); col=np.zeros((N,3),np.float32); orm=np.zeros((N,3),np.float32); mi=m[t]; nn=Nn.copy()
    T,B=tang(p,n,f,u)
    for i,M in enumerate(mats):
        q=mi==i
        if not q.any(): continue
        c=np.array((M['c'] or [1,1,1])[:3]); base=samp(M['d'],uv[q]) if M['d'] else np.full((q.sum(),3),255.); col[q]=base*np.where(c<1,c**(1/2.2),1)
        orm[q]=samp(M['o'],uv[q]) if M['o'] else [255,(M['r'] if M['r'] is not None else .9)*255,(M['m'] or 0)*255]
        if nmap and M['n']:
            x=samp(M['n'],uv[q])/127.5-1; tt,bb=ortho(T[t[q]],B[t[q]],Nn[q]); v=tt*x[:,:1]+bb*x[:,1:2]+Nn[q]*x[:,2:]; nn[q]=v/np.linalg.norm(v,axis=1,keepdims=True).clip(1e-9)
    return S,Nn,nn,col,orm
def corners(V,F,deg):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); L=np.linalg.norm(fn,axis=1,keepdims=True); un=fn/L.clip(1e-12); adj=[[] for _ in range(len(V))]
    for i,t in enumerate(F):
        for k in t: adj[k].append(i)
    out=np.zeros((len(F),3,3)); co=np.cos(np.radians(deg))
    for i,t in enumerate(F):
        for j,k in enumerate(t): a=adj[k]; m=(un[a]@un[i])>co; v=fn[a][m].sum(0); out[i,j]=v/max(1e-12,np.linalg.norm(v))
    return out
def lod(id,tag,G,T,size,hi,crease,D,extra=None,q=78,mir=False,head=None):
    """G: weld qilingan src (P,N,F). extra: har nuqtaga (dam holati p,n, bn, wt)."""
    P,N,F=G; A=N if head is None else np.c_[N,(P-head[0])*head[1][:,None]/np.ptp(P,axis=0).max()]; tri=simplify(P,A,[.18]*3+([5.]*3 if head is not None else []),F,T)
    if len(tri)>T*1.2 or not len(tri): tri=simplify(P,N,[.05]*3,F,T,8)
    used,inv=np.unique(tri,return_inverse=True); F2=inv.reshape(-1,3); V=P[used]
    V_=V if head is None else V+(V-head[0])*(head[1][used][:,None].clip(0,1)*(.9 if hi else .7)); a=xatlas.Atlas(); a.add_mesh(V_.astype(np.float32),F2.astype(np.uint32),N[used].astype(np.float32)); co=xatlas.ChartOptions(); co.max_cost=6. if not hi else 4.; co.normal_deviation_weight=1.; po=xatlas.PackOptions(); po.resolution=size; po.padding=3 if hi else 2; po.bilinear=True; a.generate(co,po); vm,F3,uv=a[0]; vm=vm.astype(int);F3=F3.astype(int)
    # Burchak normallari
    if crease: cn=corners(V,F2,crease).reshape(-1,3)
    else: cn=N[used][F2].reshape(-1,3)
    key=np.c_[F3.ravel(),np.round(cn*60).astype(int)]; _,fi,iv=np.unique(key,axis=0,return_index=True,return_inverse=True); F4=iv.reshape(-1,3); vid=vm[F3.ravel()[fi]]; n4=cn[fi]; u4=uv[F3.ravel()[fi]]; p4=V[vid]
    # Teksturani pishirish
    S=size; pos=np.zeros((S,S,3),np.float32);nor=np.zeros((S,S,3),np.float32);tid=np.full((S,S),-1)
    for i,t in enumerate(F4):
        q3=u4[t]*S; x0,y0=np.floor(q3.min(0)-1).astype(int).clip(0);x1,y1=np.ceil(q3.max(0)+1).astype(int).clip(max=S); gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); A,B,C=q3; d=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
        if abs(d)<1e-9 or gx.size==0: continue
        w1=((gx-A[0])*(C[1]-A[1])-(C[0]-A[0])*(gy-A[1]))/d; w2=((B[0]-A[0])*(gy-A[1])-(gx-A[0])*(B[1]-A[1]))/d; w0=1-w1-w2; m=(w0>=-.02)&(w1>=-.02)&(w2>=-.02)
        if not m.any(): continue
        ww=np.stack([w0,w1,w2],-1)[m]; pos[y0:y1,x0:x1][m]=ww@p4[t]; nor[y0:y1,x0:x1][m]=ww@n4[t]; tid[y0:y1,x0:x1][m]=i
    m=tid>=0; nr=nor[m]; nr/=np.linalg.norm(nr,axis=1,keepdims=True).clip(1e-9); H=np.ptp(P,axis=0).max(); k=.03*H; Sd,Ng,Nd,col,orm,tree=D[:6]
    dd,ii=tree.query(np.c_[pos[m],nr*k],k=4 if hi else 9,workers=-1); w=1/(dd+1e-4*H); w/=w.sum(1,keepdims=True); av=lambda a:(a[ii]*w[:,:,None]).sum(1)
    def fill(v,bgk=0):
        im=np.zeros((S,S,3),np.float32); im[m]=v; ix=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); return im[ix[0],ix[1]]
    c=grade(av(col)/255.,id); tx=[Image.fromarray((fill(c)*255).clip(0,255).astype(np.uint8))]
    if hi:
        nd_=av(Nd); T_,B_=tang(p4,n4,F4,u4); tt,bb=ortho(T_[tid[m]],B_[tid[m]],nr); v=np.stack([(nd_*tt).sum(1),(nd_*bb).sum(1),(nd_*nr).sum(1).clip(.15)],1); v/=np.linalg.norm(v,axis=1,keepdims=True); tx.append(Image.fromarray(((fill(v)*.5+.5)*255).clip(0,255).astype(np.uint8)))
        tx.append(Image.fromarray(fill(av(orm)).clip(0,255).astype(np.uint8)).resize((256,256),Image.BOX))
    src=used[vid]
    if extra: p4,n4,bn,wt=extra[0][src],None,extra[2][src],extra[3][src]; n4=rotn(extra[4],cn[fi],src); F4=F4[:,::-1] if mir else F4
    else: bn=None
    write(f'{OUT}/{id}-{tag}.bin',p4,n4,u4,F4,bn,wt if extra else None,tx,q); return len(F4),len(p4),(p4,n4,u4,F4,tx[0])
def rotn(R,n,src):
    # src nuqtasining dam holatiga burilishi
    v=np.einsum('ijk,ik->ij',R[src],n); return v/np.linalg.norm(v,axis=1,keepdims=True).clip(1e-9)
def grade(c,id):
    """2- va 5-rasm ranglari: bosiqroq, biroz iliq, qoralari ko‘tarilgan."""
    l=c@np.array([.3,.59,.11]); c=l[:,None]+(c-l[:,None])*.86; c=c*np.array([1.02,1.,.94]); c=.028+c*.972; return np.clip(c,0,1)
def write(fn,p,n,u,f,bn,wt,tx,q):
    lo,hi=p.min(0),p.max(0); e=(hi-lo).clip(1e-6); u0=u.min(0);
    f=reorder(f,len(p)); 
    parts=[('p',(((p-lo)/e)*65535).round().astype('<u2')),('n',np.c_[(n*127).round().clip(-127,127),np.zeros(len(n))].astype('i1')),('u',(u.clip(0,1)*65535).round().astype('<u2')),('i',f.astype('<u2').ravel())]
    if bn is not None: parts.append(('b',np.c_[bn,(wt*255).round()].astype('u1')))
    for k,im in zip(('map','nor','orm'),tx):
        b=io.BytesIO(); im.save(b,'WEBP',quality=q if k=='map' else 82 if k=='nor' else 70,method=6); parts.append((k,np.frombuffer(b.getvalue(),'u1')))
    head={'v':len(p),'t':len(f),'lo':[round(float(x),5) for x in lo],'e':[round(float(x),5) for x in e],'s':{}}; o=0; body=b''
    for k,a in parts: b=a.tobytes(); head['s'][k]=[o,len(b)]; b+=b'\0'*(-len(b)%4); body+=b; o+=len(b)
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(fn,'wb').write(struct.pack('<I',len(h))+h+body)
def reorder(f,n):
    import meshoptimizer as mo; o=np.zeros(f.size,np.uint32); mo.optimize_vertex_cache(o,f.astype(np.uint32).ravel(),f.size,n); return o.reshape(-1,3)
def weld(p,n,f):
    k,first,inv=np.unique(np.round(p/ (np.ptp(p,axis=0).max()*2e-5)).astype(int),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); N=np.zeros((len(k),3)); np.add.at(N,inv,n); N/=np.linalg.norm(N,axis=1,keepdims=True).clip(1e-9); g=inv[f]; g=g[(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2])]; return p[first],N,g,first
