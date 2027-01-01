import json,glob,os,sys,re
sys.path.insert(0,'/tmp/g'); os.chdir('/tmp/g')
from specs import C; from props import P,W
import numpy as np
R='/home/user/OyinUstaxonasi/'; old=json.load(open(R+'src/domain/modelData.json')); cat={x['slug']:x for x in json.load(open('/tmp/m/cat.json'))}
have={f[:-6] for f in os.listdir(R+'public/models') if f.endswith('-l.bin')}
ch={}
for i in C:
    if i in have: d=json.load(open(f'out/{i}.json')); ch[i]={'h':d['h'],'m':d['m']}
pr={k:v for k,v in old['props'].items() if k in have}
pr|={'xarsang':[.56,.34,.71],'kul-tosh':[.77,.28,.4],'qizil-tosh':[.68,.33,.41],'tonka':[.53,.24,.55]}
print('no size:',[k for k in P if k in have and k not in pr], 'orphans:',[k for k in have if k not in C and k not in P and k not in W])
open(R+'src/domain/modelData.json','w').write('{"chars":{'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in ch.items())+'},\n"props":'+json.dumps(pr,separators=(',',':'))+'}')
ph={'brown-karoo-boulder':'Jenelle van Heerden, Dario Barresi (Poly Haven)','moon-rock':'Poly Haven','red-quartz-stone':'Poly Haven','weathered-boulder':'Jenelle van Heerden (Poly Haven)','tree-stump':'Poly Haven'}
M=[]
for i,s in [(i,x['slug']) for D in (C,P,W) for i,x in D.items() if i in have]:
    c=cat.get(s); M.append({'file':f'{i}-l.bin, {i}-h.bin','slug':s,'name':(c or {}).get('name') or s.replace('-',' ').capitalize(),'madeBy':'Mint (mint.gg)' if c and s not in ph else ph.get(s,'?'),'license':'CC0','page':f'https://mint.gg/free-3d-models/{s}','url':(c or {}).get('glbUrl','')})
json.dump(M,open(R+'public/models/models.json','w'),indent=1,ensure_ascii=False); print(len(M),[m for m in M if '?' in m['madeBy'] or not m['url']])
