import sys,json,glob,os; sys.path.insert(0,'/tmp/g')
import glb,numpy as np,mediapipe as mp
from mediapipe.tasks.python import vision,BaseOptions
from PIL import Image,ImageDraw
det=vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path='/tmp/m/pose.task'),min_pose_detection_confidence=.1,min_pose_presence_confidence=.1))
W=['medieval-longsword','viking-battle-axe','medieval-war-hammer','medieval-spear','wooden-longbow','wizard-staff','magic-crystal-staff']
S=sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob('/tmp/g/glb/*.glb')); S=[s for s in S if s not in W]
J=dict(nose=0,shL=11,shR=12,elL=13,elR=14,wrL=15,wrR=16,hipL=23,hipR=24,knL=25,knR=26,anL=27,anR=28)
R=json.load(open('pose.json')) if os.path.exists('pose.json') else {}
C=7;Z=380;sh=Image.new('RGB',(C*Z,-(-len(S)//C)*Z))
for i,s in enumerate(S):
    g=glb.load(f'glb/{s}.glb'); im,box,_=glb.splat(g['p'],g['n'],g['f'],g['u'],g['mats'][0]['d'],640)
    r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.asarray(im).copy())); d=ImageDraw.Draw(im); ct,e=box
    if r.pose_landmarks:
        L=r.pose_landmarks[0]; q={}
        for k,n in J.items():
            x,y=L[n].x,L[n].y; q[k]=[float(ct[0]+(x*2-1)*e),float(ct[1]-(y*2-1)*e),round(L[n].visibility,2)]
        R[s]=q; P={k:(L[n].x*640,L[n].y*640) for k,n in J.items()}
        for a,b in ['shL elL','elL wrL','shR elR','elR wrR','shL shR','hipL hipR','hipL knL','knL anL','hipR knR','knR anR','shL hipL','shR hipR']and[t.split() for t in ['shL elL','elL wrL','shR elR','elR wrR','shL shR','hipL hipR','hipL knL','knL anL','hipR knR','knR anR','shL hipL','shR hipR']]: d.line([P[a],P[b]],fill=(255,0,200) if a[-1]=='L' else (0,160,255),width=4)
    d.text((8,8),s+('' if r.pose_landmarks else ' TOPILMADI'),fill=(200,0,0),font_size=22); sh.paste(im.resize((Z,Z)),(i%C*Z,i//C*Z))
json.dump(R,open('pose.json','w')); sh.save('pose.png'); print(sh.size)
