import * as THREE from 'three'
import { flat, groundCode, ST } from './style'
import { GRASS, PATH, WATER } from '../domain/map'
import { FINE, vnoise, type Relief } from '../domain/relief'
import { hash } from '../domain/util'
import { CARD, cardTexture, groundTexture } from './groundTex'
import { detail, litMaterial, MAT, MIST, styleKey, U } from './surface'

const sat = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, sm = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Yer aralashmasi xaritasi: qayerda yo‘l, qum, qor, tosh, baland o‘t, suv chuqurligi. Rasmning o‘zi shaderda qo‘yiladi. */
export class SoilMap {
  a: THREE.DataTexture; b: THREE.DataTexture; private W = 0; private H = 0
  constructor(private px: number) { this.a = this.make(1, 1); this.b = this.make(1, 1) }
  private make(w: number, h: number) { const t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); t.magFilter = t.minFilter = THREE.LinearFilter; return t }
  update(r: Relief, dirty: Uint8Array) {
    const S = this.px, W = r.W * S, H = r.H * S; if (W !== this.W || H !== this.H) { this.a.dispose(); this.b.dispose(); this.a = this.make(W, H); this.b = this.make(W, H); this.W = W; this.H = H }
    const A = this.a.image.data as Uint8Array, B = this.b.image.data as Uint8Array
    for (let c = 0; c < dirty.length; c++) if (dirty[c]) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const X = c % r.W, Z = (c / r.W) | 0, x = X + (i + .5) / S - r.E, z = Z + (j + .5) / S - r.E, o = ((Z * S + j) * W + X * S + i) * 4, m = r.soil(x, z), e = (vnoise(x * 5, z * 5, 12) - .5) * .22, w = (v: number) => Math.round(sm(.26, .74, v + e * Math.min(1, v * 4)) * 255)
      const y = r.at(x, z), sea = r.sea(x, z), path = m[PATH]
      A[o] = w(path); A[o + 1] = w(m[3]); A[o + 2] = w(m[4]); A[o + 3] = w(m[5]); B[o] = w(m[GRASS])
      // Suv chuqurligi: 128 = qirg‘oq chizig‘i
      B[o + 1] = m[WATER] > .01 ? Math.round(sat(.5 + (sea - y) * 1.6) * 255) : 0
      B[o + 2] = Math.round(sat(.5 + ((r.at(x - .7, z) + r.at(x + .7, z) + r.at(x, z - .7) + r.at(x, z + .7)) / 4 - y) * 2.2) * 255); B[o + 3] = 255 - Math.round(r.fall(x, z) * 255)
    }
    this.a.needsUpdate = this.b.needsUpdate = true
  }
  dispose() { this.a.dispose(); this.b.dispose() }
}

export class Tris {
  p: number[] = []; n: number[] = []; c: number[] = []; uv: number[] = []; w: number[] = []; m: number[] = []; ix: number[] = []
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c?: THREE.Color, k = 1, u = 0, v = 0, sway = 0, mat = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); if (c) this.c.push(c.r * k, c.g * k, c.b * k); this.uv.push(u, v); this.w.push(sway); this.m.push(mat); return this.p.length / 3 - 1 }
  build(o: { color?: boolean; uv?: boolean; sway?: boolean; mat?: boolean }) { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); if (o.color) f('color', this.c, 3); if (o.uv) f('uv', this.uv, 2); if (o.sway) f('aSway', this.w, 1); if (o.mat) f('aMat', this.m, 1); g.setIndex(this.ix); return g }
}
/** Yaxlit yer to‘ri. step: nechta nuqtadan bittasi olinadi; skirt: ulanish joyida tirqish ko‘rinmasligi uchun pastga tushgan yoqa. */
export function groundMesh(r: Relief, x0: number, z0: number, x1: number, z1: number, step: number, skirt = .1) {
  const t = new Tris(), d = step / FINE, nx = Math.round((x1 - x0) / d), nz = Math.round((z1 - z0) / d), e = 1 / FINE
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * d, z = z0 + j * d, y = r.at(x, z), gx = (r.at(x + e, z) - r.at(x - e, z)) / (2 * e), gz = (r.at(x, z + e) - r.at(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); t.vert(x, y, z, -gx / l, 1 / l, -gz / l) }
  const at = (i: number, j: number) => j * (nx + 1) + i, H = (q: number) => t.p[q * 3 + 1]
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), q = at(i + 1, j); if (Math.abs(H(a) - H(c)) < Math.abs(H(b) - H(q))) t.ix.push(a, b, c, a, c, q); else t.ix.push(a, b, q, b, c, q) }
  if (skirt) { const edge: number[] = []; for (let i = 0; i < nx; i++) edge.push(at(i, 0)); for (let j = 0; j < nz; j++) edge.push(at(nx, j)); for (let i = nx; i > 0; i--) edge.push(at(i, nz)); for (let j = nz; j > 0; j--) edge.push(at(0, j)); const lo = edge.map(q => t.vert(t.p[q * 3], H(q) - skirt, t.p[q * 3 + 2], t.n[q * 3], t.n[q * 3 + 1], t.n[q * 3 + 2])); edge.forEach((q, i) => { const k = (i + 1) % edge.length; t.ix.push(q, edge[k], lo[k], q, lo[k], lo[i]) }) }
  return t.build({})
}
/** Suv yuzasi: suv bor joy va uning atrofida tekis parda, qirg‘oqni yerning o‘zi kesadi. */
export function waterMesh(r: Relief, x0: number, z0: number, x1: number, z1: number) {
  const t = new Tris()
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    let near = false; for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (r.ground(x + a, z + b) === WATER) { near = true; break } if (!near) continue
    const y = r.sea(x + .5, z + .5), a = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([X, Z]) => t.vert(X, y, Z, 0, 1, 0)); t.ix.push(a[0], a[1], a[2], a[0], a[2], a[3])
  }
  return t.build({})
}
const C = new Map<string, THREE.Color>(); export const col = (s: string) => { let k = C.get(s); if (!k) C.set(s, k = new THREE.Color(s)); return k }
/** O‘t, gul, qamish va mayda toshlar. Maysa to‘da-to‘da o‘sadi, kataklarga bog‘lanmagan. */
const FALL = ['#ffc46a', '#f0a850', '#ffd88a', '#e8b060']
export function floraMesh(r: Relief, busy: (x: number, z: number) => boolean, hi: boolean, x0: number, z0: number, x1: number, z1: number, thin = 1, garden?: (x: number, z: number) => boolean) {
  const t = new Tris(), peb = new Tris()
  const card = (x: number, z: number, w: number, h: number, a: number, id: number, tint: string, k = 1) => {
    const y = r.at(x, z) - .015, X = Math.cos(a) * w, Z = Math.sin(a) * w, u0 = (id % 4) / 4 + .004, u1 = u0 + .242, v0 = id < 4 ? .504 : .004, v1 = v0 + .492, c = col(tint), lx = (hash(x * 9 + z) - .5) * h * .3, lz = (hash(z * 9 + x) - .5) * h * .3, [gx, gz] = r.slope(x, z), l = Math.hypot(gx, 1, gz), n = [-gx / l, 1 / l, -gz / l] as const
    const q = [t.vert(x - X, y, z - Z, ...n, c, k, u0, v0), t.vert(x + X, y, z + Z, ...n, c, k, u1, v0), t.vert(x + X + lx, y + h, z + Z + lz, ...n, c, k * 1.12, u1, v1, h), t.vert(x - X + lx, y + h, z - Z + lz, ...n, c, k * 1.12, u0, v1, h)]; t.ix.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
  const tuft = (x: number, z: number, w: number, h: number, id: number, tint: string, s: number, k = 1) => { const a = hash(s) * 3.14, n = hi ? 3 : 2; for (let i = 0; i < n; i++) card(x, z, w, h * (1 - i * .08), a + i * 3.14 / n, id, tint, k) }
  const N = hi ? 11 : 8, tints = ['#ffffff', '#efe9d2', '#e2ecd0', '#fff2cf']
  for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) for (let i = 0; i < N; i++) {
    const s = cx * 57.3 + cz * 131.7 + i * 7.9, x = cx + hash(s), z = cz + hash(s + 3.3), r1 = hash(s + 6.1), r2 = hash(s + 8.7); if (busy(x, z)) continue
    const m = r.soil(x, z), wet = m[WATER], tall = m[GRASS], green = m[0], [gx, gz] = r.slope(x, z), steep = Math.hypot(gx, gz), gold = r.fall(x, z) > .5, tint = gold ? FALL[Math.floor(r2 * 4)] : tints[Math.floor(r2 * 4)]
    if (wet > .34 && wet < .56 && m[4] < .2) { if (vnoise(x * .9, z * .9, 31) > .45 && r1 < .5 * thin) tuft(x, z, .13, .36 + r2 * .22, CARD.reed, tint, s); continue }
    if (wet > .3) continue
    if (tall > .42) { if (r1 < thin) { tuft(x, z, .22, .4 + r2 * .22, CARD.tall, tint, s, .92); if (hi) tuft(x + .12, z + .1, .2, .34 + r1 * .2, r2 > .9 ? CARD.dry : CARD.tall, tint, s + 1, .9) } continue }
    // Maysa zichligi yirik dog‘lar bilan o‘zgaradi, tik qiyalikda kamayadi
    const patch = vnoise(x * .55, z * .55, 33), dens = green * (patch * 1.5 - .28 + (garden?.(x, z) ? .15 : 0)) * (1 - sm(.45, .8, steep))
    if (r1 < dens * thin * .85) { const f = garden?.(x, z) ? .9 + hash(s + 11) * .1 : hash(s + 11), id = f > .985 ? CARD.white : f > .97 ? CARD.violet : f > .92 ? CARD.dry : r2 > .5 ? CARD.tuft : CARD.tuft2; tuft(x, z, .13 + r2 * .07, (id >= 4 ? .22 : .16) + r2 * .14 + patch * .09, id, tint, s, .82 + r1 * .2) }
    else if (m[3] > .6 && r1 < .022 * thin) tuft(x, z, .13, .2 + r2 * .08, CARD.dry, tint, s)
    // Toshchalar: yo‘l cheti, tik joy va toshloqda ko‘proq
    const st = .004 + m[5] * .035 + m[3] * .012 + (m[PATH] > .15 && m[PATH] < .5 ? .05 : 0) + sm(.4, .7, steep) * .12
    if (hash(s + 21) < st * (hi ? 1 : .8) * thin) {
      const R = .022 + hash(s + 22) ** 3 * .075, y = r.at(x, z) - R * .25, a0 = hash(s + 23) * 6, k = .8 + r2 * .35, c = col(m[3] > .5 ? '#8a7656' : m[4] > .5 ? '#7f8790' : '#76716a'), h = R * (.7 + r1 * .5), top = peb.vert(x + R * .15, y + h, z, .1, .99, 0, c, k * 1.1, 0, 0, 0, MAT.rock), S = 6, ring = (rr: number, hh: number, kk: number) => Array.from({ length: S }, (_, q) => { const a = a0 + q / S * 6.283, w = rr * (.8 + hash(s + q * 3) * .4), A = Math.cos(a), B = Math.sin(a); return peb.vert(x + A * w, y + hh, z + B * w, A * .8, .6, B * .8, c, k * kk, 0, 0, 0, MAT.rock) }), up = ring(R * .72, h * .72, 1), dn = ring(R, 0, .7)
      for (let q = 0; q < S; q++) { const p = (q + 1) % S; peb.ix.push(top, up[p], up[q], up[q], up[p], dn[q], up[p], dn[p], dn[q]) }
    }
  }
  return { flora: t.build({ color: true, uv: true, sway: true }), stones: peb.build({ color: true, mat: true }) }
}

const CLOUD = 'float cl=texture(uTex,vec3(vW*.021+vec2(uTime*.0035,uTime*.0021),9.)).r*.6+texture(uTex,vec3(vW*.05-vec2(uTime*.004,0.),0.)).r*.4; float sh=mix(1.,.8,smoothstep(.47,.56,cl)*(1.-uNight));'
const tail = (s: { vertexShader: string }) => { s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;') }
const HEAD = 'varying vec2 vW; uniform mediump sampler2DArray uTex; uniform float uTime,uNight; uniform vec3 uHalf,uMist; uniform vec4 uLand; uniform sampler2D uWalk; uniform vec3 uSoilK,uWaterK;\n'
/** Yopiq joyning yeri to‘qroq va soyaroq: ko‘z ochiq yo‘lni darrov topadi. */
const WALK = 'if(uLand.z>.5){ float wk=texture2D(uWalk,(vW+1.)/(uLand.xy+2.)).r; diffuseColor.rgb*=mix(vec3(.4,.43,.42),vec3(1.),smoothstep(.22,.62,wk+(texture(uTex,vec3(vW*.33,9.)).r-.5)*.3)); }'
const FOG = `${MIST}\n#include <opaque_fragment>`
/** Bitta xaritaga tegishli shader qiymatlari. */
export interface SoilU { uA: { value: THREE.Texture | null }; uB: { value: THREE.Texture | null }; uBox: { value: THREE.Vector4 }; /** Qizil tomonning toshlog‘i kul va cho‘g‘ (qora qal’a) */ uEvil: { value: number } }
const SPLAT = 'uniform float uEvil; uniform sampler2D uA,uB; uniform vec4 uBox;\n'
export function groundMaterial(u: SoilU) {
  const hi = detail(), m = litMaterial(), key = styleKey(); m.vertexColors = false
  const G = { value: groundTexture(hi) }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u, { uSoil: G }); tail(s)
    s.vertexShader = 'varying float vUp;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvUp=normal.y;')
    s.fragmentShader = HEAD + SPLAT + `varying float vUp; uniform mediump sampler2DArray uSoil; vec2 gX,gY; float bump;
vec4 pic(vec2 p,float l){ return textureGrad(uSoil,vec3(p,l),gX,gY); }
void lay(float w,vec2 p,float l,inout vec4 acc,inout float top){ if(w<.02) return; vec4 c=pic(p,l); float h=c.a*.55+w*1.25; float k=smoothstep(-.16,.16,h-top)*smoothstep(0.,.12,w); acc=mix(acc,c,k); top=max(top,h*k); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 uv=(vW-uBox.xy)*uBox.zw; vec4 A=texture2D(uA,uv), B=texture2D(uB,uv); vec2 p=vW*.36; gX=dFdx(p)${flat()}; gY=dFdy(p)${flat()};
 float n1=texture(uTex,vec3(vW*.09,0.)).r, n2=texture(uTex,vec3(vW*.31,9.)).r, sum=A.r+A.g+A.b+A.a+B.r;
 vec4 c=vec4(.05,.055,.03,.3); float top=0.; float g=clamp(1.-sum,0.,1.); if(g>.02){ c=pic(p,0.); top=c.a*.55+g*1.25; }
 lay(B.r,p,5.,c,top); { float ly=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(c.rgb,ly*vec3(.98,.9,.36),(1.-B.a)*.82); } lay(A.g,p*.9,2.,c,top); lay(A.b,p*.8,3.,c,top); lay(A.a,p*.8,4.,c,top); if(uEvil>.5){ float st=smoothstep(.3,.7,A.a)*smoothstep(.05,.3,g+A.a), ly=dot(c.rgb,vec3(.3,.59,.11)), evil=st*(1.-B.a), elf=st*B.a;
  if(evil>.01){ vec2 q=vW*.075+(vec2(n1,n2)-.5)*.09; float e=texture(uTex,vec3(q,7.)).r, hot=smoothstep(.47,.6,texture(uTex,vec3(vW*.021+.7,0.)).r+(n2-.5)*.1), cr=smoothstep(.405,.35,e); c.rgb=mix(c.rgb,(ly*.8+.05)*vec3(.62,.52,.66)*(1.-.45*cr),evil); c.rgb+=(vec3(1.25,.26,.04)*cr+vec3(.34,.06,.02)*smoothstep(.47,.38,e))*evil*hot*(.8+.2*sin(uTime*1.3+vW.x*.6)); }
  if(elf>.01){ float t=texture(uTex,vec3(vW*.16,12.)).r; c.rgb=mix(c.rgb,(ly*.5+.3)*mix(vec3(1.02,1.04,.92),vec3(.5,.9,.8),smoothstep(.4,.7,t)),elf*.8); } } ${ST.anime ? '{ vec2 kx=gX, ky=gY; gX*=2.6; gY*=2.6; lay(A.r,p,1.,c,top); gX=kx; gY=ky; }' : 'lay(A.r,p,1.,c,top);'}
${ST.anime ? ` // Yo‘l qumdan to‘qroq va atrofi ingichka hoshiyali: qayerdan yurish bir qarashda bilinadi
 { float pw=smoothstep(.36,.6,A.r); vec3 pc=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.59,.11)))*vec3(1.16,.98,.76),.35); c.rgb=mix(c.rgb,pc*vec3(.74,.62,.55),pw); c.rgb*=1.-.34*smoothstep(.2,.4,A.r)*(1.-smoothstep(.46,.62,A.r)); c.rgb*=mix(vec3(1.),vec3(.96,.96,1.),smoothstep(.4,.7,A.g)); }` : ''}
 // Qirg‘oq va tubda daryo toshlari
 lay(smoothstep(.36,.5,B.g+(n2-.5)*.12),p*.85,6.,c,top);
 // Tik qiyalikda tosh ochilib qoladi
 float cliff=smoothstep(.93,.8,vUp+(n2-.5)*.16); lay(cliff,p*.7,4.,c,top);
 bump=c.a; float warm=smoothstep(.42,.6,n1*.55+n2*.45); c.rgb*=${ST.anime ? 'mix(vec3(.94,.97,.94),vec3(1.08,1.04,.95),warm)' : 'mix(vec3(.8,.9,.8),vec3(1.22,1.1,.84),warm)'};
 // Qirg‘oq nami, pastliklarda soya, tepada yorug‘
 float wet=smoothstep(.36,.5,B.g); c.rgb*=mix(vec3(1.),vec3(.68,.68,.66),wet); c.rgb*=1.-clamp((B.b-.5)*1.7,-.22,.5);
 ${CLOUD} diffuseColor=vec4(c.rgb*uSoilK*sh*${hi ? '1.06' : '1.32'},1.); ${groundCode()} }
${WALK}`).replace('#include <opaque_fragment>', FOG)
    if (hi) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float de=dot(sx,r1); vec3 gr=sign(de)*(dFdx(bump)*r1+dFdy(bump)*r2); normal=normalize(abs(de)*normal-.045*gr); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=.95;')
  }; m.customProgramCacheKey = () => 'ground' + key; return m
}
export function floraMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: cardTexture(), alphaTest: .32, side: THREE.DoubleSide }), key = styleKey(); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); tail(s)
    s.vertexShader = 'attribute float aSway; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float a=uTime*1.5+position.x*1.1+position.z*.7; transformed.xz+=vec2(sin(a)+.5*sin(a*2.3+position.z*5.),cos(a*.8))*aSway*.09; }')
    s.fragmentShader = HEAD + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${CLOUD} diffuseColor.rgb*=uSoilK*sh*${detail() ? '1.16' : '1.34'}; ${groundCode()}\n${WALK}`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', FOG)
  }; m.customProgramCacheKey = () => 'flora' + key; return m
}
/** Suv: to‘lqin, quyosh yaltirashi, sayoz joyda tubi ko‘rinadi, qirg‘og‘ida mayin ko‘pik. */
export function waterMaterial(u: SoilU) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), key = styleKey(); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u); tail(s)
    s.fragmentShader = HEAD + SPLAT + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 float e=(texture2D(uB,(vW-uBox.xy)*uBox.zw).g-.5)*2.; vec2 fl=vec2(uTime*.03,uTime*.017); float n1=texture(uTex,vec3(vW*vec2(.19,.3)+fl,0.)).r, n2=texture(uTex,vec3(vW*vec2(.5,.36)-fl*.8,0.)).r, rp=smoothstep(.38,.62,n1*.5+n2*.5);
 float deep=smoothstep(.1,.95,e); vec3 wc=mix(vec3(.05,.17,.15),vec3(.014,.088,.1),deep)*(.86+.28*rp)*uWaterK; float w=e+(texture(uTex,vec3(vW*.8+uTime*.01,0.)).r-.5)*.16;
 float f=smoothstep(.06,.015,w)+.4*smoothstep(.018,.0,abs(w-.13-.035*sin(uTime*.9+vW.x*2.+vW.y))); diffuseColor.rgb=mix(wc,vec3(.5,.5,.42),clamp(f,0.,1.)*.62); diffuseColor.a=clamp(mix(.34,.84,deep)+f*.2,0.,.95)*smoothstep(-.03,.05,e);`)
      .replace('#include <opaque_fragment>', `{ float r1=texture(uTex,vec3(vW*vec2(.9,1.5)+fl*1.6,9.)).r, r2=texture(uTex,vec3(vW*vec2(1.3,1.)-fl*1.3,9.)).r, day=1.-.7*uNight;
 // Osmon aksi yupqa to‘lqin chiziqlari bo‘lib, quyosh esa uchqun bo‘lib ko‘rinadi
 outgoingLight+=vec3(.07,.1,.105)*(.25+.55*rp+.9*smoothstep(.5,.62,r1*.5+r2*.5))*(.6+.4*day);
 vec2 sc=vW*7.+fl*2.; vec2 ci=floor(sc); vec3 hs=fract(sin(vec3(dot(ci,vec2(12.98,78.23)),dot(ci,vec2(39.3,11.1)),dot(ci,vec2(73.1,52.2))))*43758.5); float tw=max(0.,sin(uTime*(1.+hs.z*2.)+hs.z*40.)); float sp=step(.86,hs.x)*smoothstep(.16,.0,length(fract(sc)-.3-.4*hs.yz))*tw*tw*smoothstep(.45,.6,n1);
 outgoingLight+=vec3(1.5,1.3,1.)*sp*day*smoothstep(.05,.3,e); }\n${FOG}`)
  }; m.customProgramCacheKey = () => 'water' + key; return m
}

/** Yerga yopishib yotadigan belgi: har nuqtasi sirt balandligini oladi. */
export function drape(mesh: THREE.Mesh, r: Relief, x: number, z: number, k = 1, lift = .035) {
  const g = mesh.geometry, p = g.getAttribute('position') as THREE.BufferAttribute, b = (g.userData.flat ??= new Float32Array(p.array)) as Float32Array
  for (let i = 0; i < p.count; i++) { const X = x + b[i * 3] * k, Z = z + b[i * 3 + 2] * k; p.setXYZ(i, X, Math.max(r.at(X, Z), r.sea(X, Z)) + lift, Z) } p.needsUpdate = true; mesh.frustumCulled = false; mesh.position.set(0, 0, 0)
}
