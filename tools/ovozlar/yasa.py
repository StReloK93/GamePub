"""Ovoz fayllarini public/sounds/ ga tayyorlaydi: kesadi, tenglashtiradi, bir kanalli yengil mp3 qiladi.
Manbalar (README, "Ovozlar") alohida yuklanadi: python3 yasa.py <oculus-ogg papkasi> <kenney papkasi> <musiqa papkasi>"""
import subprocess, sys, glob, os
O, K, M = sys.argv[1:4]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/sounds')
def f(p):
    for d in (O, K, M):
        r = sorted(glob.glob(f'{d}/**/{p}*', recursive=True))
        if r: return r[0]
    raise SystemExit('topilmadi: ' + p)
def go(name, srcs, dur, start=0., rate=1., lp=0, kb=48, gain=-3, fade=.12):
    a = []; [a.extend(['-ss', str(start), '-i', f(s)]) for s in srcs]
    ch = ''.join(f'[{i}:a]aresample=44100,asetrate={int(44100*rate)},aresample=44100,aformat=channel_layouts=mono[a{i}];' for i in range(len(srcs)))
    ch += ''.join(f'[a{i}]' for i in range(len(srcs))) + f'amix=inputs={len(srcs)}:normalize=0' + (f',lowpass=f={lp}' if lp else '') + f',silenceremove=start_periods=1:start_threshold=-46dB,atrim=0:{dur},afade=t=out:st={max(0,dur-fade)}:d={fade}'
    p = subprocess.run(['ffmpeg', '-v', 'info', '-hide_banner', *a, '-filter_complex', ch + ',volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    peak = float(p.split('max_volume:')[1].split()[0])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *a, '-filter_complex', ch + f',volume={gain-peak}dB', '-ar', '32000', '-ac', '1', '-b:a', f'{kb}k', '-map_metadata', '-1', f'{OUT}/{name}.mp3'], check=True)
for i, n in enumerate(['01', '03', '05']): go(f'hit{i+1}', [f'FGHTImpt_PunchRegular_OS_{n}'], .42)
for i, n in enumerate(['TrollDeath_OS_01', 'OgreHurt_OS_02', 'TrollHurt_OS_02']): go(f'die{i+1}', ['CREAHmn_' + n], .9)
for i, n in enumerate('123'): go(f'shoot{i+1}', [f'WHSH_WhooshSmall_OS_0{n}'], .25); go(f'swing{i+1}', [f'WHSH_WhooshMedium_OS_0{n}'], .3); go(f'step{i+1}', [f'FEETHmn_ShoeGrassRun_OS_0{n}'], .3)
go('boom', ['WOODImpt_LargeWoodDrop', 'impactSoft_heavy_001'], 1.3, rate=.62, lp=2600, fade=.5)
go('bolt', ['MAGSpel_MagicSpell_OS_01'], .75, fade=.35); go('coin', ['OBJCoin_CoinDrop'], .7)
go('build', ['impactWood_heavy_001', 'impactPlank_medium_002'], .6); go('base', ['WOODImpt_LargeWoodDrop', 'impactWood_heavy_003'], 1.2, rate=.8, fade=.3); go('ruin', ['WOODImpt_LargeWoodDrop'], 1.4, rate=.7, fade=.4)
for i, n in enumerate(['000', '002']): go(f'chop{i+1}', [f'impactWood_medium_{n}'], .3)
go('pick', ['VEGELeaf_MovementThroughBushes_OS_01'], .45, start=.6, fade=.2); go('eat', ['footstep_snow_001'], .4)
go('found', ['UIClick_MagicalBack'], 1.1, fade=.4); go('wave', ['MUSCStngr_MarchingSnare'], 2.6, fade=.7); go('level', ['MUSCStngr_LevelUpOrchestral_OS_01'], 1.9, fade=.4)
go('power', ['UIMisc_Powerup_OS_01'], 1.4, fade=.4); go('boss', ['CREAHmn_GiantLaugh_OS_01'], 3.4, fade=.5); go('dash', ['SWSH_Swoosh_OS_01'], .5); go('spin', ['SWSH_Swoosh_OS_03'], .7)
go('heart', ['UIClick_MagicalConfirm'], 1.1, fade=.4); go('xp', ['pluck_001'], .2); go('win', ['MUSCStngr_VictoryOrchestral_OS_02'], 3.9, fade=.4); go('lose', ['MUSCStngr_LossOrchestral_OS_02'], 3.9, fade=.5)
go('click', ['UIClick_WoodConfirm'], .3); go('no', ['UIClick_WoodBack'], .3)
go('kunduz', ['AMBForst_Forest_LOOP'], 24, start=4, kb=40, gain=-6, fade=1.5); go('tun', ['AMBForst_Night_LOOP'], 20, start=4, kb=40, gain=-6, fade=1.5)
for n, s in {'mus-bosh': 'beautiful_forest', 'mus-tinch': 'calm_fireplace', 'mus-jang': 'hope_orchestral', 'mus-tun': 'night_tune3'}.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f('*' + s), '-map', '0:a', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-20:TP=-3', '-ar', '32000', '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', f'{OUT}/{n}.mp3'], check=True)
