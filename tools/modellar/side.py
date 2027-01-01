import sys; sys.path.insert(0,'/tmp/g')
import glb
from PIL import Image,ImageDraw
Z=400;S=sys.argv[2:]; W=Image.new('RGB',(4*Z*1,-(-len(S)//2)*Z)); d=ImageDraw.Draw(W)
for i,s in enumerate(S):
    g=glb.load(f'/tmp/g/glb/{s}.glb'); b=None
    for k,v in enumerate('fs'):
        im,b,_=glb.splat(g['p'],g['n'],g['f'],g['u'],g['mats'][0]['d'],Z,v,600000,b); X,Y=(i%2*2+k)*Z,i//2*Z; W.paste(im,(X,Y))
        for q in range(1,10): d.line([(X+q*40,Y),(X+q*40,Y+Z)],fill=(255,90,90) if q==5 else (170,170,190)); d.line([(X,Y+q*40),(X+Z,Y+q*40)],fill=(170,170,190))
    d.text((i%2*2*Z+5,i//2*Z+5),s,fill=(200,0,0),font_size=16)
W.save(f'/tmp/g/{sys.argv[1]}.png')
