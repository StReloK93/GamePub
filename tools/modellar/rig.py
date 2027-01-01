import sys,json,os; sys.path.insert(0,'/tmp/g')
import glb,numpy as np
from specs import C
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric
POSE=json.load(open('/tmp/g/pose.json')); BN=['hips','chest','head','armR','foreR','armL','foreL','legR','shinR','legL','shinL','weapon','cape','footR','footL']; B={k:i for i,k in enumerate(BN)}
def rot(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def rig(id):
    s=C[id]; g=glb.load(f"/tmp/g/glb/{s['slug']}.glb"); p,n,f,u=g['p'],g['n'],g['f'],g['u']
    lo,hi=p.min(0),p.max(0); ct=(lo+hi)/2; e=max(hi-lo)*.54
    fx=lambda x:ct[0]+(x/200-1)*e; fy=lambda y:ct[1]-(y/200-1)*e; fz=lambda x:ct[2]-(x/200-1)*e
    X,Y,Z=(p[:,0]-ct[0])/e*200+200,200-(p[:,1]-ct[1])/e*200,200-(p[:,2]-ct[2])/e*200
    cap=lambda x0,y0,x1,y1,r:(lambda t:np.hypot(X-x0-t*(x1-x0),Y-y0-t*(y1-y0))<r)(np.clip(((X-x0)*(x1-x0)+(Y-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2),0,1))
    kill=np.zeros(len(p),bool)
    for q in s.get('cut',[]):
        if q[0]=='base': kill|=Y>q[1]
        elif q[0]=='cap': m=cap(*q[1:6]); kill|=m&((Z>=q[6])&(Z<=q[7]) if len(q)>6 else True)
        else: kill|=(X>q[1])&(X<q[3])&(Y>q[2])&(Y<q[4])&((Z>=q[5])&(Z<=q[6]) if len(q)>5 else True)
    if s.get('sole'):
        # Taglik kesilgan joyda oyoq tagi tekis yopiladi
        yb=ct[1]-(s['sole']/200-1)*e; k=kill&(Y>s['sole']-2); part=k[f].any(1)&(~kill[f]).any(1); ed_=np.max([np.linalg.norm(p[f[:,i]]-p[f[:,(i+1)%3]],axis=1) for i in range(3)],0); mv=np.unique(f[part&(ed_<.02*e*2)]); mv=mv[k[mv]]; p=p.copy(); p[mv,1]=yb; kill=kill.copy(); kill[mv]=False; f=f[~((Y[f]>s['sole']).all(1))]
    f=f[~kill[f].any(1)]
    if kill.any():
        from scipy.sparse import coo_matrix as cm_
        from scipy.sparse.csgraph import connected_components
        _,iv=np.unique(np.round(p,5),axis=0,return_inverse=True); iv=iv.ravel(); g_=iv[f]; nv=iv.max()+1; _,lb=connected_components(cm_((np.ones(len(f)*2),(np.r_[g_[:,0],g_[:,1]],np.r_[g_[:,1],g_[:,2]])),(nv,nv)),directed=False); lf=lb[g_[:,0]]; ar=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1); tot=np.bincount(lf,ar); f=f[tot[lf]>ar.sum()*.0012]
    # Bo‘g‘imlar
    J={}
    for k in 'shL shR elL elR wrL wrR hipL hipR knL knR anL anR nose'.split():
        o=s.get('J',{}).get(k)
        if o: J[k]=[fx(o[0]),fy(o[1])]+([fz(o[2])] if len(o)>2 else [None])
        elif s['slug'] in POSE: J[k]=[POSE[s['slug']][k][0],POSE[s['slug']][k][1],None]
        elif k=='nose': J[k]=[ct[0],hi[1]-.1*(hi[1]-lo[1]),None]
    used=np.unique(f); q=p[used]; y0=q[:,1].min(); H=q[:,1].max()-y0
    a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]; A=np.linalg.norm(np.cross(b-a,c-a),axis=1); r=np.random.default_rng(1); t=r.choice(len(f),500000,p=A/A.sum()); s1=np.sqrt(r.random(len(t))); v=r.random(len(t)); W=np.stack([1-s1,s1*(1-v),s1*v],1); S=(p[f[t]]*W[:,:,None]).sum(1)
    if 'anL' not in s.get('J',{}):
        for k,sg in (('anL',1),('anR',-1)):
            lowf=S[(S[:,1]<y0+.05*H)&((S[:,0]-ct[0])*sg>0)]; J[k]=[float(np.median(lowf[:,0])),y0+.062*H,None]
    for k in J:
        if J[k][2] is None:
            R=.02*H; m=np.hypot(S[:,0]-J[k][0],S[:,1]-J[k][1])<R
            while m.sum()<30: R*=1.4; m=np.hypot(S[:,0]-J[k][0],S[:,1]-J[k][1])<R
            z=S[m,2]
            if s.get('back') : z=z[(200-(z-ct[2])/e*200)<s['back'][0]] if ((200-(z-ct[2])/e*200)<s['back'][0]).any() else z
            J[k][2]=float((np.percentile(z,3)+np.percentile(z,97))/2)
    J={k:np.array(v,float) for k,v in J.items()}
    for a_,b_ in (('sh','L'),):
        pass
    shm=(J['shL']+J['shR'])/2; him=(J['hipL']+J['hipR'])/2; nk=shm.copy(); nk[1]+=max(.02*H,.28*(J['nose'][1]-shm[1]))
    # Voksel ichida geodezik masofa
    h=H/150; o=S.min(0)-3*h; sz=np.ceil((S.max(0)+3*h-o)/h).astype(int); V=np.zeros(sz,bool); I=((S-o)/h).astype(int); V[tuple(I.T)]=1; V=nd.binary_closing(V,iterations=1)|V
    F=np.zeros(sz,int)
    for ax in range(3):
        for i in range(sz[ax]):
            sl=[slice(None)]*3; sl[ax]=i; F[tuple(sl)]+=nd.binary_fill_holes(V[tuple(sl)])
    V|=F>=2; cost=np.where(V,1.,np.inf); idx=nd.distance_transform_edt(~V,return_distances=False,return_indices=True)
    def seg(*P):
        out=[]
        for a,b in zip(P,P[1:]):
            for t in np.linspace(0,1,24): out.append(a+(b-a)*t)
        i=np.clip(((np.array(out)-o)/h).astype(int),0,sz-1); return [tuple(idx[:,x,y,z]) for x,y,z in i]
    L=lambda a,b,t:a+(b-a)*t
    waist=L(him,shm,.3); hand={k:J['wr'+k]+(J['wr'+k]-J['el'+k])*.35 for k in 'LR'}; top=np.array([nk[0],y0+H*.97,J['nose'][2]*.5+nk[2]*.5]); toe={k:np.array([J['an'+k][0],y0+.02*H,J['an'+k][2]+.07*H]) for k in 'LR'}
    segs={0:seg(L(him,J['hipR'],.9),L(him,J['hipL'],.9))+seg(him,waist),1:seg(waist,shm,nk)+seg(L(shm,J['shR'],.72),L(shm,J['shL'],.72))+seg(L(waist,J['shR'],.3),L(shm,J['shR'],.6))+seg(L(waist,J['shL'],.3),L(shm,J['shL'],.6)),2:seg(L(nk,top,.18),top)}
    for k in 'LR': segs|={B['arm'+k]:seg(L(J['sh'+k],J['el'+k],.12),L(J['sh'+k],J['el'+k],.95)),B['fore'+k]:seg(L(J['el'+k],J['wr'+k],.05),hand[k]),B['leg'+k]:seg(L(J['hip'+k],J['kn'+k],.15),L(J['hip'+k],J['kn'+k],.95)),B['shin'+k]:seg(L(J['kn'+k],J['an'+k],.05),J['an'+k]),B['foot'+k]:seg(L(J['an'+k],toe[k],.25),toe[k])}
    Vi=np.clip(((p-o)/h).astype(int),0,sz-1); Vi=idx[:,Vi[:,0],Vi[:,1],Vi[:,2]]; D=np.full((len(p),15),1e3)
    for b,sd in segs.items():
        d,_=MCP_Geometric(cost).find_costs(sd); D[:,b]=np.minimum(1e3,d[Vi[0],Vi[1],Vi[2]])
    lost=(D.min(1)>=1e3)
    if lost.any():
        from scipy.spatial import cKDTree
        ok=np.where(~lost)[0]; D[lost]=D[ok[cKDTree(p[ok]).query(p[lost])[1]]]
    w=1/(D+1.2)**4; w/=w.sum(1,keepdims=True)
    # Silliqlash: bir joydagi nuqtalar bitta hisoblanadi
    _,inv=np.unique(np.round(p,5),axis=0,return_inverse=True); inv=inv.ravel(); m=inv.max()+1
    from scipy.sparse import coo_matrix,diags
    E=np.concatenate([inv[f[:,[0,1]]],inv[f[:,[1,2]]],inv[f[:,[2,0]]]]); M=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(m,m)).tocsr(); M.data[:]=1; dg=np.maximum(1,np.asarray(M.sum(1)).ravel()); M=diags(1/dg)@M
    ww=np.zeros((m,15)); np.add.at(ww,inv,w); ww/=ww.sum(1,keepdims=True)
    for _ in range(5): ww=.5*ww+.5*(M@ww)
    w=ww[inv]
    one=lambda b:np.eye(15)[b]
    if s.get('back'):
        zx,yt,*sl=s['back']; m=(Z>zx+(sl[0]*(Y-yt) if sl else 0))&(Y>yt)&(Y<s.get('capeEnd',400))
        if s.get('wings'): w[m]=one(1)
        else:
            sy=200-(shm[1]-ct[1])/e*200; t=np.clip((Y-sy)/60,0,1)[:,None]; w=np.where(m[:,None],one(1)*(1-t)+one(12)*t,w)
            if s.get('hard'): w[(Z>s['hard'][0])&(Y<s['hard'][1])]=one(1)
    if s.get('green'):
        T_=np.asarray(g['mats'][0]['d'].convert('RGB').resize((512,512))).astype(float); c_=T_[(u[:,1]%1*512).astype(int)%512,(u[:,0]%1*512).astype(int)%512]; sy=200-(shm[1]-ct[1])/e*200; m=(c_[:,1]>c_[:,0]*1.03)&(Y>s['green']); from scipy.spatial import cKDTree as KT; low=m&(Y>150); m|=(KT(p[low]).query(p)[0]<.014*H)&(Y>150); t=np.clip((Y-sy)/60,0,1)[:,None]; w=np.where(m[:,None],one(1)*(1-t)+one(12)*t,w)
        # bitta payvand nuqtadagi qiymatlar bir xil bo‘lsin
        z_=np.zeros((inv.max()+1,15)); np.add.at(z_,inv,w); w=(z_/z_.sum(1,keepdims=True))[inv]
    for q in s.get('noarm',[]):
        m=(X>q[0])&(Y>q[1])&(X<q[2])&(Y<q[3]); w[np.ix_(m,[3,4,5,6])]=0; w[m]+=one(1)*1e-6; w/=w.sum(1,keepdims=True)
    for q in s.get('fix',[]): m=(X>q[1])&(Y>q[2])&(X<q[3])&(Y<q[4])&((Z>=q[5])&(Z<=q[6]) if len(q)>6 else True); w[m]=one(B[q[0]])
    # Ikki suyak: uchinchisining ulushi ayirib tashlanadi, shunda sakrash bo‘lmaydi
    od=np.argsort(-w,1)[:,:3]; v3=np.take_along_axis(w,od,1); v2=v3[:,:2]-v3[:,2:3]; v2=np.maximum(v2,1e-6); v2/=v2.sum(1,keepdims=True); wt=v2[:,1]; bn=od[:,:2].copy(); bn[wt<.02,1]=bn[wt<.02,0]; wt=np.where(wt<.02,0,wt)
    # Tik holat: qo‘l va oyoqlar pastga tushiriladi
    ln=lambda a,b:np.linalg.norm(J[a]-J[b]); av=lambda a,b:(ln(a+'L',b+'L')+ln(a+'R',b+'R'))/2
    sy=(J['shL'][1]+J['shR'][1])/2; ax=(J['shL'][0]-J['shR'][0])/2; lx=max(.035*H,(J['hipL'][0]-J['hipR'][0])/2); mx=(J['shL'][0]+J['shR'][0])/2; hz=him[2]; th,sn=av('hip','kn'),av('kn','an'); ank=.05*H; hy=ank+sn+th; dy=hy-him[1]; ua,fa=av('sh','el'),av('el','wr')*1.12
    T={0:(np.eye(3),him,np.array([0,hy,0]))}; T[1]=(np.eye(3),shm,np.array([0,sy+dy,shm[2]*.25-hz*.25])); T[2]=(np.eye(3),nk,np.array([0,nk[1]+dy,T[1][2][2]+nk[2]-shm[2]])); T[12]=T[1]; dn=np.array([0,-1.,0])
    for k,g_ in (('L',1),('R',-1)):
        a,b,c_=J['sh'+k],J['el'+k],J['wr'+k]; T[B['arm'+k]]=(rot(b-a,dn),a,np.array([g_*ax,sy+dy,0])); T[B['fore'+k]]=(rot(c_-b,dn),b,np.array([g_*ax,sy+dy-ua,0]))
        a,b,c_=J['hip'+k],J['kn'+k],J['an'+k]; T[B['leg'+k]]=(rot(b-a,dn),a,np.array([g_*lx,hy,0])); T[B['shin'+k]]=(rot(c_-b,dn),b,np.array([g_*lx,hy-th,0])); T[B['foot'+k]]=(np.eye(3),c_,np.array([g_*lx,ank,0]))
    T[11]=T[B['foreR']]
    if s.get('mirror'):
        for q in s.get('fix',[]):
            if q[0]=='weapon': T[11]=T[B['foreL']]
    P=np.zeros_like(p);N=np.zeros_like(n)
    for b,(R,a,t) in T.items():
        x=(p-a)@R.T+t; y=n@R.T
        for k,ww_ in ((0,1-wt),(1,wt)): m=bn[:,k]==b; P[m]+=x[m]*ww_[m,None]; N[m]+=y[m]*ww_[m,None]
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    K=s['h']/(P[np.unique(f),1].max()); P*=K; P[:,1]-=min(0,P[np.unique(f),1].min())
    if s.get('mirror'):
        P[:,0]*=-1;N[:,0]*=-1;f=f[:,::-1]; sw={3:5,4:6,5:3,6:4,7:9,8:10,9:7,10:8,13:14,14:13}; bn=np.vectorize(lambda b:sw.get(b,b))(bn)
    MT=dict(hip=hy,neck=nk[1]+dy,shoulder=sy+dy,elbow=sy+dy-ua,hand=sy+dy-ua-fa,armX=ax,legX=lx,knee=hy-th,ground=0); MT={k:round(float(v*K),4) for k,v in MT.items()}; MT.update(hunch=0,wide=s.get('wide',.03),reach=id.startswith('zombi'))
    return dict(p=P,n=N,f=f,u=u,bn=bn,wt=wt,m=MT,mat=g['mats'][0],src=(p,J,g))
if __name__=='__main__':
    from PIL import Image,ImageDraw
    ids=sys.argv[2:] or list(C); Q=260; W=Image.new('RGB',(7*Q*2 if len(ids)>7 else len(ids)*Q*2,-(-len(ids)//7)*Q)); d=ImageDraw.Draw(W); pal=np.array([[200,60,60],[60,160,60],[240,200,60],[40,120,240],[120,220,250],[240,90,200],[250,170,230],[90,60,200],[150,150,250],[240,130,40],[250,210,150],[0,0,0],[130,90,40],[40,60,90],[90,60,40]],float)
    os.makedirs('/tmp/g/rig',exist_ok=True)
    for i,id in enumerate(ids):
        r=rig(id); np.savez(f'/tmp/g/rig/{id}.npz',**{k:r[k] for k in ('p','n','f','u','bn','wt')},m=json.dumps(r['m'])); c=pal[r['bn'][:,0]]*(1-r['wt'][:,None])+pal[r['bn'][:,1]]*r['wt'][:,None]
        us=np.unique(r['f']); g2=r['p'][us]; lo,hi=g2.min(0),g2.max(0); box=((lo+hi)/2,max(hi-lo)*.54); X,Y=i%7*Q*2,i//7*Q
        im,_,_=glb.splat(r['p'],r['n'],r['f'],r['u'],r['mat']['d'],Q,'f',250000,box); W.paste(im,(X,Y)); im,_,_=glb.splat(r['p'],r['n'],r['f'],r['u'],None,Q,'f',250000,box,c); W.paste(im,(X+Q,Y)); d.text((X+4,Y+4),id,fill=(200,0,0),font_size=16); print(id,r['m'],flush=True)
    W.save(f'/tmp/g/{sys.argv[1]}.png')
