import * as THREE from 'three'
import { A_HEAD, AU, celCode, mapCode, ST, type Role } from './style'

/** Sirt turlari. Har biri bitta rangsiz naqsh: rang modeldan keladi, naqsh shu yerdan. */
export const MAT = { plain: 0, brick: 1, wood: 2, leaf: 3, metal: 4, roof: 5, cloth: 6, rock: 7, hair: 8, gem: 9, skin: 10, glow: 11, tile: 12, mail: 13, leather: 14, /** Shoxcha rasmlari: qora joyi qirqib tashlanadi */ leaves: 15, needles: 16 } as const
export type Mat = (typeof MAT)[keyof typeof MAT]
const S = 128, LAYERS = 17

/** Chetlari ulanadigan silliq shovqin. */
export function noise(size: number, cells: number, seed: number) {
  const g = new Float32Array(cells * cells); let a = seed * 7919 + 13; for (let i = 0; i < g.length; i++) { a = (Math.imul(a, 1103515245) + 12345) | 0; g[i] = ((a >>> 8) & 0xffff) / 65535 }
  const o = new Float32Array(size * size), f = cells / size, s = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const X = x * f, Y = y * f, i = X | 0, j = Y | 0, u = s(X - i), v = s(Y - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells; o[y * size + x] = (g[j * cells + i] * (1 - u) + g[j * cells + i1] * u) * (1 - v) + (g[j1 * cells + i] * (1 - u) + g[j1 * cells + i1] * u) * v }
  return o
}
/** Toshlar orasidagi yoriqqa masofa (0 = yoriq) va toshning o‘z raqami. */
export function stones(size: number, cells: number, seed: number) {
  const px: number[] = [], py: number[] = []; let a = seed * 104729 + 7; const r = () => { a = (Math.imul(a, 1103515245) + 12345) | 0; return ((a >>> 8) & 0xffff) / 65535 }
  for (let i = 0; i < cells * cells; i++) { px.push(.15 + r() * .7); py.push(.15 + r() * .7) }
  const edge = new Float32Array(size * size), id = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = x / size * cells, Y = y / size * cells, i = X | 0, j = Y | 0; let d1 = 9, d2 = 9, k = 0
    for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const q = ((j + b + cells) % cells) * cells + (i + c + cells) % cells, d = Math.hypot(i + c + px[q] - X, j + b + py[q] - Y); if (d < d1) { d2 = d1; d1 = d; k = q } else if (d < d2) d2 = d }
    edge[y * size + x] = d2 - d1; id[y * size + x] = (k * .618034) % 1
  }
  return { edge, id }
}
function noiseId(n: number) { const s = Math.sin(n * 91.7 + 3.1) * 4375.85; return s - Math.floor(s) }
/** Bargli shoxcha: markazdan sochilgan barglar, har birining o‘z yorug‘ligi bor. */
const sprigs: number[][] = Array.from({ length: 34 }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i + .5) / 34) * 49, q = noiseId(i * 3 + 1); return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r, a + (q - .5) * 2.4, 12 + q * 7, .5 + noiseId(i * 5 + 2) * .5] })
function sprig(x: number, y: number) { let v = 0; for (const [cx, cy, a, l, b] of sprigs) { const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > 380) continue; const u = (dx * Math.cos(a) + dy * Math.sin(a)) / l, w = (-dx * Math.sin(a) + dy * Math.cos(a)) / (l * .46), e = u * u + Math.abs(w) ** 1.6 * (1 + u * .5); if (e < 1) v = b * (Math.abs(w) < .1 ? .82 : 1) * (.86 + w * .12) } return v }
/** Archa shoxi: pastdan yuqoriga qarab torayadigan ninalar. */
function needle(x: number, y: number) { const t = y / 127, c = x - 63.5; if (Math.abs(c) < 2.2 * (1 - t) + .8) return .42; const wd = 58 * Math.sin(Math.min(1, t * 1.6 + .12) * 1.5708) * (1 - t ** 2.4) , k = Math.abs(c) / Math.max(1, wd), q = (y - Math.abs(c) * .75 + (c > 0 ? 3 : 0) + 256) % 7; return k < 1 - .25 * noiseId(Math.floor((y - Math.abs(c) * .75 + 256) / 7) + (c > 0 ? 40 : 0)) && q < 4.6 - k * 1.8 ? .55 + .4 * k + .12 * noiseId(Math.floor(y / 3)) : 0 }
const mod = (a: number, b: number) => ((a % b) + b) % b, sat = (v: number) => Math.max(0, Math.min(1, v))
function paint() {
  const big = noise(S, 4, 1), mid = noise(S, 12, 2), fine = noise(S, 40, 3), dot = noise(S, 64, 4), st = stones(S, 5, 5), lf = stones(S, 9, 6), d = new Uint8Array(S * S * LAYERS)
  const F: ((x: number, y: number, i: number) => number)[] = [
    (_x, _y, i) => .5 + (mid[i] - .5) * .1 + (fine[i] - .5) * .1,
    (x, y, i) => { const h = 16, w = 32, r = Math.floor(y / h), X = mod(x + (r % 2) * 16, S), bx = X % w, by = y % h, e = Math.min(bx, w - bx, by, h - by), id = noiseId(r * 7 + Math.floor(X / w)); return e < 1.4 ? .27 : .43 + id * .17 + (fine[i] - .5) * .16 + (by > h - 4 ? .05 : by < 4 ? -.05 : 0) },
    (x, y, i) => { const w = 32, bx = x % w, id = noiseId(Math.floor(x / w) + 3), g = Math.sin((x + mid[mod(y >> 2, S) * S + x] * 9) * 1.1 + id * 9) * .05; return bx < 1.6 ? .29 : .47 + id * .1 + g + (fine[mod(y >> 3, S) * S + x] - .5) * .2 + (big[i] - .5) * .08 },
    (_x, _y, i) => { const e = lf.edge[i], k = lf.id[i]; return .34 + sat(e * 1.5) * .22 + k * .16 + (fine[i] - .5) * .1 },
    (x, y, i) => .5 + (fine[mod(y, S) * S + (x >> 3)] - .5) * .09 + (dot[i] - .5) * .03 + (big[i] - .5) * .1,
    (x, y, i) => { const h = 16, w = 16, r = Math.floor(y / h), X = mod(x + (r % 2) * 8, S), bx = (X % w) / w - .5, by = (y % h) / h, c = by - .32 + bx * bx * 1.25, id = noiseId(r * 11 + Math.floor(X / w)); return (c < 0 ? .3 : .42 + id * .13 + by * .12) + (fine[i] - .5) * .08 },
    (x, y, i) => .5 + ((x + y) % 4 < 2 ? .008 : -.008) + (fine[i] - .5) * .05 + (big[i] - .5) * .1 + Math.sin(x * .1963 + big[mod(y >> 1, S) * S + x] * 7) * .075,
    (_x, _y, i) => { const e = st.edge[i]; return (e < .05 ? .33 : .44 + st.id[i] * .1) + (mid[i] - .5) * .16 + (fine[i] - .5) * .16 },
    (x, y, i) => .5 + Math.sin(x * .8 + mid[mod(y >> 3, S) * S + x] * 7) * .07 + (fine[mod(y >> 4, S) * S + x] - .5) * .2 + (big[i] - .5) * .06,
    (_x, _y, i) => .5 + (st.id[i] - .5) * .2 + (big[i] - .5) * .16,
    (_x, _y, i) => .5 + (big[i] - .5) * .06 + (dot[i] - .5) * .03,
    (_x, _y, i) => .5 + (mid[i] - .5) * .08,
    // Koshin: sakkiz qirrali yulduzlar to‘ri. Chiziqlar och rangda chiqadi.
    (x, y) => { const u = Math.abs((x % 32) / 32 - .484), v = Math.abs((y % 32) / 32 - .484), e = Math.min(Math.max(u, v), (u + v) * .707) - .3; return Math.abs(e) < .034 || Math.hypot(u, v) < .085 || (Math.min(u, v) < .02 && e > .03) ? 1 : .02 },
    // Zirh to‘r: mayda halqalar
    (x, y) => { const r = Math.floor(y / 8), u = ((x + (r % 2) * 8) % 16) / 8 - .94, v = (y % 8) / 5 - .7, q = Math.hypot(u, v); return .36 + .3 * Math.exp(-((q - .72) ** 2) * 22) },
    // Teri: burmalar va tirnalishlar
    (_x, _y, i) => .5 + (mid[i] - .5) * .26 + (fine[i] - .5) * .1 + (dot[i] - .5) * .06,
    sprig, needle,
  ]
  for (let l = 0; l < LAYERS; l++) { let sum = 0; const v = new Float32Array(S * S); for (let i = 0; i < S * S; i++) sum += v[i] = F[l](i % S, (i / S) | 0, i); const k = l > 14 ? 1 : .5 / (sum / (S * S)); for (let i = 0; i < S * S; i++) d[l * S * S + i] = sat(v[i] * k) * 255 }
  return d
}

let tex: THREE.DataArrayTexture | null = null
const texture = () => {
  if (!tex) { tex = new THREE.DataArrayTexture(paint(), S, S, LAYERS); tex.format = THREE.RedFormat; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true }
  return tex
}
/** Hamma sirtlar uchun umumiy qiymatlar: vaqt, tun, quyosh yaltirashi. */
export const U = { uTime: { value: 0 }, uNight: { value: 0 }, uHalf: { value: new THREE.Vector3(0, 0, 1) }, /** Xarita eni, bo‘yi, tuman bormi */ uLand: { value: new THREE.Vector4(1, 1, 0, 0) }, uMist: { value: new THREE.Color().setRGB(.17, .21, .16) }, /** Qayerda yurish mumkin: 1 — ochiq, 0 — yopiq yoki xaritadan tashqari */ uWalk: { value: null as THREE.Texture | null }, uTex: { get value() { return texture() } }, ...AU }

/** Xaritadan uzoqlashgan sari yer tumanga singib ketadi: dunyoning cheti ko‘rinmaydi. */
export const MIST = `if(uLand.z>.5){ vec2 mq=max(max(-vW,vW-uLand.xy),0.); float md=length(mq); float mf=smoothstep(.4,8.,md+(texture(uTex,vec3(vW*.03+uTime*.002,9.)).r-.5)*8.*smoothstep(0.,3.,md)); outgoingLight=mix(outgoingLight,uMist,mf); }`
const F_HEAD = A_HEAD + 'varying vec2 vLeaf,vW; uniform vec4 uLand; uniform vec3 uMist; uniform float uTime; varying vec3 vTP; varying vec3 vTN; varying float vMat; uniform mediump sampler2DArray uTex; uniform float uNight; uniform vec3 uHalf;\n'
const F_COLOR = `#include <color_fragment>
vec3 raw=diffuseColor.rgb; vec3 tn=abs(vTN); vec2 tuv=tn.y>.72?vTP.xz:(tn.x>tn.z?vTP.zy:vTP.xy); float mt=floor(vMat+.5);
float tx=texture(uTex,mt>14.5?vec3(vLeaf,mt):vec3(tuv*REP*(mt==13.?2.:1.),mt)).r; LEAFCUT if(mt==12.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.82,.62),smoothstep(.35,.75,tx)*.8); else diffuseColor.rgb*=mix(1.,.3+1.4*tx,mt==11.?0.:mt>14.5?.8:PAT); if(mt!=11.){ float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lu)*vec3(1.05,1.,.93),diffuseColor.rgb,mt>14.5?.85:mt==4.?.5:mt==12.?.8:mt==10.?.66:SAT)*(mt==16.?vec3(1.02,1.,.76):mt==15.?vec3(1.1,1.04,.56):vec3(1.))*(mt==4.?.62:mt==9.?.6:mt==10.?.82:mt==3.||mt>14.5?.62:mt==1.||mt==7.?.6:.7);
 // Kir va eskirish: pastda ko‘proq, do‘ng joylarda dog‘
 if(mt!=10.&&mt<14.5){ float gm=texture(uTex,vec3(tuv*REP*.37+.3,7.)).r; diffuseColor.rgb*=mix(1.,smoothstep(.2,.62,gm)*.5+.62,.75); } }
diffuseColor.rgb*=mix(vec3(.5,.47,.45),vec3(1.),smoothstep(-.02,GROUND,vTP.y));
`
const F_BUMP = `#include <normal_fragment_maps>
{ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float de=dot(sx,r1); vec3 gr=sign(de)*(dFdx(tx)*r1+dFdy(tx)*r2); normal=normalize(abs(de)*normal-(mt==1.||mt==5.||mt==7.?.05:mt==4.||mt==10.?.006:.032)*gr); }
`
const F_ROUGH = `#include <roughnessmap_fragment>
roughnessFactor=mt==4.?.34+.36*(1.-tx):mt==13.?.42:mt==9.?.12:mt==12.?.3:mt==10.?.62:mt==14.?.58:mt==8.?.55:mt==5.?.75:.92;
`
const F_METAL = `#include <metalnessmap_fragment>
metalnessFactor=mt==4.?.92:mt==13.?.75:0.;
`
const F_OUT = `{ float sh=mt==4.?1.1:mt==13.?.6:mt==14.?.2:mt==9.?.95:mt==8.?.16:mt==12.?.4:mt==5.||mt==2.?.1:.05, po=mt==12.?30.:mt==9.?46.:mt==4.?22.:12., day=1.-.75*uNight;
outgoingLight+=mix(vec3(1.),diffuseColor.rgb,mt==4.?.45:.15)*pow(max(dot(normal,uHalf),0.),po)*sh*day*SPEC; float ri=1.-max(normal.z,0.); outgoingLight+=mix(vec3(1.,.82,.6),vec3(.35,.48,.9),uNight)*ri*ri*RIM*smoothstep(-.35,.6,normal.y+normal.x*-.35)*(mt==3.?.35:1.)*(.25+diffuseColor.rgb);
if(mt==11.) outgoingLight=diffuseColor.rgb*(1.02+.5*uNight); else if(mt==9.) outgoingLight+=diffuseColor.rgb*(.12+.4*uNight); }
#include <opaque_fragment>`
interface Opt { rep?: number; pat?: number; rim?: number; ground?: number; sway?: number; hi?: boolean; /** Bargli: shoxcha rasmi qirqiladi */ leafy?: boolean; /** Tumanda yo‘qolib boradi */ mist?: boolean; /** Rang to‘yinganligi: jiddiy, bosiq ko‘rinish uchun 1 dan past */ sat?: number; /** Anime uslubida: nima ekani */ role?: Role }
/** Material shaderiga naqsh, yaltirash va chet yorug‘ligini qo‘shadi. */
export function dress(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, o: Opt) {
  Object.assign(s.uniforms, U)
  s.vertexShader = 'attribute float aMat; attribute vec2 aUv; varying vec2 vLeaf,vW; varying vec3 vTP; varying vec3 vTN; varying float vMat; uniform float uTime;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvTP=position;vTN=normal;vMat=aMat;vLeaf=aUv;'+(o.mist?'\n{ vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xz; }':'vW=vec2(0.);'))
  if (o.sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ float w=max(position.y-.15,0.), ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z*.9; transformed.xz+=vec2(sin(uTime*1.5+ph)+.4*sin(uTime*3.7+ph*2.+position.x*4.),cos(uTime*1.2+ph))*w*${o.sway.toFixed(3)}; }
#endif`)
  const rep = (o.rep ?? 1.5).toFixed(3), gr = (o.ground ?? .75).toFixed(3)
  s.fragmentShader = F_HEAD + s.fragmentShader.replace('#include <color_fragment>', F_COLOR.replace('REP', rep).replace('GROUND', gr).replace('PAT', (o.pat ?? .7).toFixed(2)).replaceAll('REP', rep).replace('LEAFCUT', o.leafy ? 'if(mt>14.5&&tx<.2) discard;' : '').replaceAll('SAT', (o.sat ?? .58).toFixed(2))).replace('#include <opaque_fragment>', F_OUT.replace('RIM', (o.rim ?? .1).toFixed(2)).replace('SPEC', o.hi ? '0.' : '1.').replace('#include <opaque_fragment>', (ST.anime ? `if(mt!=11.) ${celCode(o.role ?? 'nature')}` : '') + (o.mist ? MIST : '') + '\n#include <opaque_fragment>'))
  if (o.leafy) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
  if (o.hi) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', F_BUMP).replace('#include <roughnessmap_fragment>', F_ROUGH).replace('#include <metalnessmap_fragment>', F_METAL)
}
let HI = false
/** Kuchli qurilmada sirtlar bo‘rtma ko‘rinadi. */
export const setDetail = (hi: boolean) => { HI = hi }
export const detail = () => HI
/** Kompyuterda haqiqiy metall va g‘adir-budur sirt (PBR), telefonda yengil material. */
export const litMaterial = () => HI ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 }) : new THREE.MeshLambertMaterial({ vertexColors: true })
/** Anime uslubida kompyuterda ham yengil material: soya baribir keskin bo‘laklarga ajratiladi. */
export const softMaterial = () => ST.anime ? new THREE.MeshLambertMaterial({ vertexColors: true }) : litMaterial()
/** Shader nusxalari kaliti: sifat yoki uslub almashsa qayta tuziladi */
export const styleKey = () => (HI ? 'h' : 'l') + (ST.anime ? 'a' : '')
/** Yaxlit devorlar: g‘ishti yirik, rangi to‘yingan */
export function wallMaterial() { const m = softMaterial(), hi = HI && !ST.anime, key = styleKey(); m.onBeforeCompile = s => dress(s, { rep: .62, pat: .85, sat: .95, hi, mist: true }); m.customProgramCacheKey = () => 'wall' + key; return m }
export function propMaterial(sway = 0, leafy = false) {
  const m = softMaterial(), hi = HI && !ST.anime, key = styleKey(); if (leafy) m.side = THREE.DoubleSide
  m.onBeforeCompile = s => dress(s, { sway, hi, leafy, mist: true }); m.customProgramCacheKey = () => 'prop' + sway + key + leafy; return m
}
/** Tayyor modelning materiali: rang va g‘adir-budurlik rasmdan keladi. */
export function modelMaterial(m: { map: THREE.Texture; bump?: THREE.Texture; orm?: THREE.Texture }) {
  return HI && !ST.anime ? new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.bump ?? null, normalScale: new THREE.Vector2(1, -1), roughnessMap: m.orm ?? null, metalnessMap: m.orm ?? null, roughness: m.orm ? 1 : .85, metalness: m.orm ? 1 : 0 }) : new THREE.MeshLambertMaterial({ map: m.map })
}
/** glow: yorug‘ joylari o‘zi nur sochadi (olov, chiroq, kristall). */
export function dressModel(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, o: { mist?: boolean; glow?: number; rim?: number; role?: Role }) {
  Object.assign(s.uniforms, U)
  s.vertexShader = 'varying vec2 vW; varying float vH;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvH=position.y;' + (o.mist ? '{ vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xz; }' : 'vW=vec2(0.);'))
  s.fragmentShader = A_HEAD + 'varying vec2 vW; varying float vH; uniform vec4 uLand; uniform vec3 uMist; uniform float uTime,uNight; uniform mediump sampler2DArray uTex;\n' + s.fragmentShader.replace('#include <map_fragment>', mapCode() + '\nvec3 raw=diffuseColor.rgb; diffuseColor.rgb*=mix(vec3(.62,.58,.55),vec3(1.),smoothstep(-.02,.42,vH));')
    .replace('#include <opaque_fragment>', `{ float ri=1.-max(normal.z,0.); outgoingLight+=mix(vec3(1.,.86,.66),vec3(.35,.48,.9),uNight)*ri*ri*${(o.rim ?? .1).toFixed(2)}*smoothstep(-.35,.6,normal.y+normal.x*-.35)*(.3+diffuseColor.rgb); ${celCode(o.role ?? 'nature')} ${o.glow ? `outgoingLight=mix(outgoingLight,raw*(1.15+.5*uNight),smoothstep(.45,.8,max(raw.r,max(raw.g,raw.b)))*${o.glow.toFixed(2)});` : ''} }\n${o.mist ? MIST : ''}\n#include <opaque_fragment>`)
}
export function modelPropMaterial(m: Parameters<typeof modelMaterial>[0], glow = 0, role: Role = 'nature') {
  const t = modelMaterial(m), key = styleKey(); t.onBeforeCompile = s => dressModel(s, { mist: true, glow, role }); t.customProgramCacheKey = () => 'mprop' + key + glow + role; return t
}
/** Bargli daraxtning soyasi ham barg shaklida tushadi. */
export function leafDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => {
    s.uniforms.uTex = U.uTex; s.vertexShader = 'attribute vec2 aUv; attribute float aMat; varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=vec3(aUv,aMat);')
    s.fragmentShader = 'uniform mediump sampler2DArray uTex; varying vec3 vL;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if(vL.z>14.5&&texture(uTex,vL).r<.2) discard;')
  }; m.customProgramCacheKey = () => 'leafdepth'; return m
}
