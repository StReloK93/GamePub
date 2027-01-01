import sys; sys.path.insert(0,'/tmp/g')
import numpy as np,glb,json,struct,io; from PIL import Image,ImageDraw
def rd(fn):
    b=open(fn,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); B=b[4+n:]; g=lambda k,t:np.frombuffer(B[h['s'][k][0]:sum(h['s'][k])],t)
    r=dict(p=g('p','<u2').reshape(-1,3)/65535*h['e']+h['lo'],n=g('n','i1').reshape(-1,4)[:,:3]/127.,u=g('u','<u2').reshape(-1,2)/65535.,f=g('i','<u2').reshape(-1,3).astype(int),map=Image.open(io.BytesIO(g('map','u1').tobytes())))
    if 'b' in h['s']: r['b']=g('b','u1').reshape(-1,3)
    if 'nor' in h['s']: r['nor']=Image.open(io.BytesIO(g('nor','u1').tobytes()))
    return r
if __name__=='__main__':
    o,Q,*ids=sys.argv[1:]; Q=int(Q); C=max(1,1800//(Q*2)); W=Image.new('RGB',(C*2*Q,-(-len(ids)//C)*Q)); d=ImageDraw.Draw(W)
    for i,id in enumerate(ids):
        box=None
        for k,t in enumerate('hl'):
            r=rd(f'/tmp/g/out/{id}-{t}.bin'); im,box,_=glb.splat(r['p'],r['n'],r['f'],r['u'],r['map'],Q,'f',int(Q*Q*4),box); W.paste(im,((i%C*2+k)*Q,i//C*Q))
        d.text((i%C*2*Q+5,i//C*Q+5),id,fill=(200,0,0),font_size=16)
    W.save(f'/tmp/g/{o}.png')
