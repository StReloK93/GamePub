import json,struct,io,numpy as np
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; k=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); sz=np.dtype(t).itemsize*k
        if st and st!=sz: r=np.stack([np.frombuffer(B,t,k,o+st*q) for q in range(a['count'])])
        else: r=np.frombuffer(B,t,k*a['count'],o).reshape(-1,k)
        if a.get('normalized'): r=r/np.iinfo(t).max
        return r
    def img(i):
        if i is None: return None
        t=j['textures'][i['index']]; s=t.get('source',t.get('extensions',{}).get('EXT_texture_webp',{}).get('source')); v=j['bufferViews'][j['images'][s]['bufferView']]; o=v.get('byteOffset',0); return Image.open(io.BytesIO(B[o:o+v['byteLength']]))
    # tugun matritsasi
    def nm(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
        T=np.eye(4); s=n.get('scale',[1,1,1]); q=n.get('rotation',[0,0,0,1]); x,y,z,w=q
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); T[:3,:3]=R*np.array(s); T[:3,3]=n.get('translation',[0,0,0]); return T
    P,N,U,F,M=[],[],[],[],[]; c=0
    def walk(i,m):
        nonlocal c
        n=j['nodes'][i]; m=m@nm(n)
        if 'mesh' in n:
            for q in j['meshes'][n['mesh']]['primitives']:
                a=q['attributes']; p=acc(a['POSITION'])@m[:3,:3].T+m[:3,3]; no=acc(a['NORMAL'])@np.linalg.inv(m[:3,:3]); f=acc(q['indices']).reshape(-1,3).astype(np.int64)
                P.append(p);N.append(no);U.append(acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(p),2)));F.append(f+c);M.append(np.full(len(f),q.get('material',0)));c+=len(p)
        for k in n.get('children',[]): walk(k,m)
    for i in j['scenes'][j.get('scene',0)]['nodes']: walk(i,np.eye(4))
    mats=[]
    for m in j.get('materials',[{}]):
        r=m.get('pbrMetallicRoughness',{}); mats.append(dict(d=img(r.get('baseColorTexture')),n=img(m.get('normalTexture')),o=img(r.get('metallicRoughnessTexture')),c=r.get('baseColorFactor'),m=r.get('metallicFactor'),r=r.get('roughnessFactor'),e=m.get('emissiveFactor'),name=m.get('name')))
    N=np.concatenate(N); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    return dict(p=np.concatenate(P).astype(float),n=N,u=np.concatenate(U).astype(float),f=np.concatenate(F),m=np.concatenate(M),mats=mats)
def splat(p,n,f,u,tex,S=512,view='f',N=900000,box=None,col=None):
    """Ortografik rasm: yuzadan tasodifiy nuqtalar, z-bufer bilan."""
    r=np.random.default_rng(1); a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]; A=np.linalg.norm(np.cross(b-a,c-a),axis=1); t=r.choice(len(f),N,p=A/A.sum()); s=np.sqrt(r.random(N)); v=r.random(N); w=np.stack([1-s,s*(1-v),s*v],1)
    X=(p[f[t]]*w[:,:,None]).sum(1); Q=(n[f[t]]*w[:,:,None]).sum(1)
    if col is not None: C=(col[f[t]]*w[:,:,None]).sum(1)
    else:
        uv=(u[f[t]]*w[:,:,None]).sum(1); T=np.asarray(tex.convert('RGB')); h,k=T.shape[:2]; C=T[(uv[:,1]%1*h).astype(int)%h,(uv[:,0]%1*k).astype(int)%k].astype(float)
    if view=='f': x,y,z,l=X[:,0],X[:,1],X[:,2],Q
    elif view=='b': x,y,z=-X[:,0],X[:,1],-X[:,2]
    elif view=='s': x,y,z=X[:,2]*-1,X[:,1],X[:,0]
    if box is None: lo,hi=p.min(0),p.max(0); ct=(lo+hi)/2; e=max(hi-lo)*.54; box=(ct,e)
    ct,e=box; cx={'f':ct[0],'b':-ct[0],'s':-ct[2]}[view]
    i=((x-cx)/e*.5+.5)*S; k=(.5-(y-ct[1])/e*.5)*S; ok=(i>=0)&(i<S)&(k>=0)&(k<S); i=i[ok].astype(int);k=k[ok].astype(int);z=z[ok];C=C[ok];Q=Q[ok]
    nn={'f':Q[:,2],'b':-Q[:,2],'s':Q[:,0]}[view]; L=.45+.55*np.clip(nn*.8+Q[:,1]*.35,0,1); o=np.argsort(z); im=np.full((S,S,3),225.); im[k[o],i[o]]=(C*L[:,None])[o]
    zb=np.full((S,S),-1e9); zb[k[o],i[o]]=z[o]
    return Image.fromarray(im.clip(0,255).astype(np.uint8)),box,zb
