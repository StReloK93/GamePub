import json,sys,os,subprocess
from concurrent.futures import ThreadPoolExecutor
L={m['slug']:m for m in json.load(open('/tmp/m/cat.json'))}
def g(s):
    p=f'/tmp/g/glb/{s}.glb'
    if not os.path.exists(p): subprocess.run(['curl','-sS','-m','120','-f','-o',p,L[s]['glbUrl'] if s in L else f'https://mint.gg/examples/library-imports/{s}.glb'])
    return s,os.path.exists(p) and os.path.getsize(p)
with ThreadPoolExecutor(8) as x:
    for r in x.map(g,sys.argv[1:]): print(*r)
