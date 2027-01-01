import sys; sys.path.insert(0,'/tmp/g')
from build import *; from concurrent.futures import ProcessPoolExecutor
# id: slug, eng katta kenglik (katakda), balandlik chegarasi, tomonlar (telefon, kompyuter), qo‘shimcha
P={}
def p(id,slug,w,h=9,l=900,hh=5000,**k): P[id]=dict(slug=slug,w=w,h=h,l=l,hh=hh,**k)
p('kuzatuv','roman-watchtower',.86,1.35,1100); p('tosh-minora','medieval-stone-watchtower',.72,1.1,900); p('dumaloq-minora','stone-round-tower',.74,1.5,900); p('elf-minora','fantasy-elven-tower',.62,1.6,900); p('sehr-minora','fantasy-wizard-tower',.7,1.65,1100); p('qora-minora','dark-wizard-tower',.7,1.7,1100); p('minora','stone-minaret-tower',.55,1.8,800)
p('ballista','medieval-siege-ballista',.6,.5,900,3000); p('zambarak','old-iron-cannon',.52,.4,800,3000)
p('kazarma','viking-longhouse',1.1,.95,1200,6000); p('qasr','medieval-stone-castle',1.0,1.1,1500,7000); p('masjid','wazir-khan-mosque',1.05,1.0,1900,8000); p('chodir','a-frame-canvas-tent',.95,.8,700); p('oq-chodir','bell-tent',.95,.8,600)
p('uy','medieval-timber-frame-house',.92,1.15,1300); p('tosh-uy','medieval-house',.95,1.15,1200); p('mexmonxona','medieval-timber-tavern',.9,1.15,1300); p('tegirmon','medieval-windmill',1.0,1.45,1300); p('otov','nomad-yurt-tent',.95,.7,700); p('rasta','wooden-market-stall',.92,.95,700); p('temirchi','medieval-blacksmith-forge',.95,.95,1200); p('yogoch-uy','wooden-log-cabin',.98,.95,1100); p('paxsa-uy','desert-adobe-house',.95,.9,900); p('tashlandiq-uy','abandoned-house',.98,1.1,1400); p('vayrona-bino','destroyed-building-ruins',.98,1.3,1500); p('vayrona-uy','ruined-house',.98,1.05,1300); p('quduq','medieval-stone-well',.66,.85,800)
p('palma','date-palm-tree',1.5,1.75,1100,5000); p('tonka','oak-tree-stump',.55,.4,450,2500); p('kaktus','saguaro-cactus',.6,1.25,450,2500); p('gola','fallen-wooden-log',.85,.4,350,2000)
p('xarsang','brown-karoo-boulder',.72,.5,380,3000); p('kul-tosh','moon-rock',.8,.6,380,3000); p('qizil-tosh','red-quartz-stone',.7,.55,420,3000); p('moxli-tosh','mossy-boulder',.6,.5,320,2000); p('qoya','granite-cliff-rock',.62,.95,650,4000); p('kristall-tosh','amethyst-crystal-cluster',.6,.7,650,3500); p('sehrli-kristall','fantasy-magic-crystal',.58,.85,600,3000)
p('sandiq','closed-wooden-treasure-chest',.55,.45,600,3500); p('xazina','open-gold-treasure-chest',.55,.6,750,4000)
p('fonar','victorian-street-lamp',.3,1.15,500,3000); p('tosh-chiroq','stone-pagoda-lantern',.42,.75,600,3500); p('gulxan','burning-campfire',.62,.5,700,4000)
p('panjara','wooden-post-and-rail-fence',1.02,.55,400,2500); p('tosh-devor','stacked-stone-garden-wall',1.02,.5,400,2500); p('qum-qop','sandbag-wall-barricade',1.0,.5,600,3500)
p('quti','medieval-wooden-supply-crate',.52,.45,350,2500); p('bochka','medieval-wooden-barrel',.42,.52,350,2500); p('qovoq','large-orange-pumpkin',.5,.42,400,2500); p('neft-bochka','red-oil-drum',.36,.5,320,2000)
p('ustunlar','ancient-ruins',1.0,.8,1200,5000); p('ravoq','stone-archway',.95,.95,900,4000); p('qasr-xaroba','castle-ruins',1.0,.95,1300,6000); p('avtobus','rusty-abandoned-bus',1.15,.6,900,5000); p('zang-mashina','rusty-abandoned-car',.8,.4,900,5000)
# Qurollar: metrda uzunligi, tutqichi pastdan qancha (ulush)
W={}
def w(id,slug,L,grip,**k): W[id]=dict(slug=slug,L=L,grip=grip,**k)
w('q-qilich','medieval-longsword',1.02,.12); w('q-bolta','viking-battle-axe',.86,.2); w('q-bolga','medieval-war-hammer',.86,.2); w('q-nayza','medieval-spear',1.95,.42); w('q-kamon','wooden-longbow',1.35,.5); w('q-hassa','magic-crystal-staff',1.65,.5); w('q-chokich','pickaxe',.8,.2); w('q-xanjar','elven-dagger',.48,.18); w('q-choqmor','flanged-mace',.78,.18); w('q-qalqon','knight-heater-shield',.62,.5); w('q-mashala','burning-wooden-torch',.62,.25)
def one(id):
    s=P.get(id) or W[id]; g=glb.load(f"glb/{s['slug']}.glb"); p,n,f=g['p'],g['n'],g['f']; us=np.unique(f); lo,hi=p[us].min(0),p[us].max(0)
    if id in P: k=min(s['w']/max(hi[0]-lo[0],hi[2]-lo[2]),s['h']/(hi[1]-lo[1])); p=(p-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*k; T=(s['l'],s['hh']); sz=(512,1024)
    else:
        ax=int(np.argmax(hi-lo)); 
        if id=='q-qalqon': ax=1
        k=s['L']/(hi[ax]-lo[ax]); p=(p-(lo+hi)/2)*k
        if ax==0: p=np.c_[-p[:,1],p[:,0],p[:,2]];n=np.c_[-n[:,1],n[:,0],n[:,2]]
        elif ax==2: p=np.c_[p[:,0],p[:,2],-p[:,1]];n=np.c_[n[:,0],n[:,2],-n[:,1]]
        p[:,1]+=s['L']*(.5-s['grip']); T=(220,1500); sz=(256,512)
    D=dense(p,n,f,g['u'],g['mats'],g['m'],1200000); k=.03*np.ptp(p,axis=0).max(); D=D+(cKDTree(np.c_[D[0],D[1]*k]),); G=weld(p,n,f)[:3]; o=[lod(id,t,G,T[i],sz[i],i,42,D) for i,t in enumerate('lh')]
    v=o[0][2][0]; return id,[x[:2] for x in o],[os.path.getsize(f'{OUT}/{id}-{t}.bin')//1024 for t in 'lh'],np.round(np.ptp(v,axis=0),2)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as x:
        for r in x.map(one,sys.argv[1:] or list(P)+list(W)): print(*r,flush=True)
