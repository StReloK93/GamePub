import * as THREE from 'three'
import { reactive } from 'vue'

/** Ko‘rinish sozlamalari. Qiymatlar do‘kondan keladi (main.ts), rasm va sahnalar shu yerdan o‘qiydi. */
export const ST = reactive({ /** Jiddiy anime: keskin soya, qora kontur, sodda yer */ anime: true, /** Oyoq ostidagi jamoa halqasi */ rings: true, /** Boshi ustidagi jon chiziqlari */ bars: true })
export type Role = 'unit' | 'tower' | 'nature'
const f = (n: number) => n.toFixed(3), LUM = 'vec3(.3,.59,.11)'

/** Anime ranglari: soya va yorug‘ tomon rangi hamda quyosh kuchi (stage.light va rasm chizuvchi to‘ldiradi). uSoilK, uWaterK: yer va suv rangi. */
export const AU = { uLit: { value: new THREE.Vector3(1.8, 1.7, 1.5) }, uDim: { value: new THREE.Vector3(.4, .42, .72) }, uSunL: { value: 1.87 }, uSoilK: { value: new THREE.Vector3(1, 1, 1) }, uWaterK: { value: new THREE.Vector3(1, 1, 1) } }
export const A_HEAD = 'uniform vec3 uLit,uDim; uniform float uSunL;\n'
export const sunLum = (l: THREE.DirectionalLight) => (l.color.r * .3 + l.color.g * .59 + l.color.b * .11) * l.intensity / Math.PI
/** Yorug‘lik hisoblangach uni ikki-uch bo‘lak rangga aylantiradi. Chegara quyosh kuchiga nisbatan: tunda ham soya yo‘qolmaydi. */
export function celCode(r: Role) {
  if (!ST.anime) return ''
  const k = r === 'nature' ? .82 : r === 'tower' ? 1.02 : 1.12
  return `{ float al=max(dot(diffuseColor.rgb,${LUM}),.004), dl=dot(reflectedLight.directDiffuse,${LUM})/al/max(uSunL,.01); float c1=smoothstep(.33,.375,dl), c2=smoothstep(.8,.83,dl);
 vec3 a=pow(max(diffuseColor.rgb,0.),vec3(${r === 'unit' ? '.78' : '.86'})); float l=dot(a,${LUM}); a=max(vec3(0.),mix(vec3(l),a,1.22))*mix(1.,.7,smoothstep(.4,.95,l)); outgoingLight=a*mix(uDim,uLit,c1)*(1.+.2*c2)*${f(k)}; ${r === 'nature' ? '' : `float r0=1.-max(normal.z,0.); outgoingLight+=uLit*vec3(.55,.57,.58)*smoothstep(.7,.74,r0)*smoothstep(.05,.2,normal.y+normal.x*-.3)*.4;`} }`
}
/** Yer va o‘t: bosiqroq rang, och qum to‘qroq (oq zirhli qahramon ajralib tursin), mayda dog‘larsiz (pastroq mip pog‘onasi) */
export const groundCode = () => ST.anime ? `diffuseColor.rgb*=mix(vec3(1.02,.88,1.),vec3(.8,.9,.86),smoothstep(-.02,.03,diffuseColor.g*.84-diffuseColor.r)); { float gl=dot(diffuseColor.rgb,${LUM}); diffuseColor.rgb=max(vec3(0.),mix(vec3(gl),diffuseColor.rgb,1.06))*mix(1.,.66,smoothstep(.16,.5,gl)); }` : ''
export const flat = (k = 4) => ST.anime ? `*${f(k)}` : ''
export const mapCode = () => ST.anime ? THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, .5 )') : '#include <map_fragment>'

/** Yakuniy rang ishlovi material ichida, qo‘shimcha chizishsiz. Materiallar yaratilishidan oldin chaqiriladi. */
const chunk = THREE.ShaderChunk.tonemapping_pars_fragment
export function gradeFor(r: THREE.WebGLRenderer, hi: boolean) {
  if (!ST.anime) { THREE.ShaderChunk.tonemapping_pars_fragment = chunk; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.34; soil.setScalar(1); setZone(zone); AU.uWaterK.value.setScalar(1); return }
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/, `vec3 CustomToneMapping(vec3 color){
 float gk=max(0.,color.g-max(color.r,color.b)); color+=vec3(-.02,.02,0.)*gk*2.; color=ACESFilmicToneMapping(max(color,0.));
 color=sqrt(color); color=(color-.5)*${hi ? '1.17' : '1.13'}+.51; float l=dot(color,${LUM}); color=mix(vec3(l),color,${hi ? '1.12' : '1.03'}); color*=mix(vec3(.97,1.,1.05),vec3(1.02,1.01,.98),smoothstep(.15,.75,l)); color=clamp(color,0.,1.); return color*color; }`)
  r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.08 * (hi ? 1.14 : 1)
  soil.set(.62, .74, .56).multiplyScalar(hi ? 1 : 1.75); AU.uWaterK.value.set(.6, 1.5, 2); setZone(zone)
}
/** Har o‘lkaning o‘z yorug‘ligi: maysada to‘liq, och qum va qorda bosiqroq, aks holda ko‘zni oladi. ground — yer rangi, sun — quyosh, sky — soya tomoni. */
export type Zone = 'grass' | 'sand' | 'snow' | 'stone'
export const ZONES: Record<Zone, { ground: [number, number, number]; sun: number; sky: number }> = { grass: { ground: [1, 1, 1], sun: 1, sky: 1 }, sand: { ground: [.47, .43, .52], sun: .92, sky: .95 }, snow: { ground: [.68, .62, .8], sun: .93, sky: 1 }, stone: { ground: [.6, .58, .68], sun: .96, sky: 1 } }
export let zone: Zone = 'grass'; const soil = new THREE.Vector3(1, 1, 1)
export function setZone(z: Zone) { zone = z; const g = ZONES[z].ground; AU.uSoilK.value.set(soil.x * g[0], soil.y * g[1], soil.z * g[2]) }

/** Kontur uchun ekran o‘lchami (CSS piksel) va hamma konturni birdan o‘chirish: kadr tezligi tushsa stage o‘chiradi. */
export const LINE = { res: { value: new THREE.Vector2(1, 1) }, on: true }
const HEAD = `attribute vec3 aBone; attribute vec4 aFx; uniform highp sampler2D uBones;
mat3x4 bn(float b,int f){int x=int(b+.5)*3;return mat3x4(texelFetch(uBones,ivec2(x,f),0),texelFetch(uBones,ivec2(x+1,f),0),texelFetch(uBones,ivec2(x+2,f),0));}\n`
const POSE = `int fr=int(aFx.x+.5);mat3x4 B=bn(aBone.x,fr);if(aBone.z>.001)B=B*(1.-aBone.z)+bn(aBone.y,fr)*aBone.z;
if(aFx.w>.01){int f2=int(aFx.z+.5);mat3x4 b2=bn(aBone.x,f2);if(aBone.z>.001)b2=b2*(1.-aBone.z)+bn(aBone.y,f2)*aBone.z;B=B*(1.-aFx.w)+b2*aFx.w;} p=vec4(position,1.)*B;n=vec4(normal,0.)*B;`
/** Kontur: o‘sha shakl teskari tomoni bilan biroz kattaroq chiziladi. uK — qalinligi (0..1). */
export function hullMaterial(bones?: THREE.Texture, color = '#120d1c') {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uRes: LINE.res, uK: { value: 1 }, uC: { value: new THREE.Color(color) }, uBones: { value: bones ?? null } },
    vertexShader: (bones ? HEAD : '') + `uniform vec2 uRes; uniform float uK; void main(){ vec3 p=position,n=normal; ${bones ? POSE : ''} mat4 m=modelViewMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
vec4 c=projectionMatrix*m*vec4(p,1.); vec2 d=(m*vec4(n,0.)).xy; c.xy+=d/max(length(d),.0001)*min(1.,length(d)*4.)*${color === '#120d1c' ? '3.5' : '5.'}*uK/uRes*c.w; c.z+=.0004; gl_Position=c; }`,
    fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })
}
/** Yakka turgan narsa (rasm, konstruktor) uchun kontur: narsaning ichiga qo‘shiladi. */
let one: THREE.ShaderMaterial | null = null
export function addHull(o: THREE.Mesh) { if (ST.anime) { const h = o instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(o.geometry, one ??= hullMaterial(), 0) : new THREE.Mesh(o.geometry, one ??= hullMaterial()); if (h instanceof THREE.InstancedMesh) { h.instanceMatrix = (o as THREE.InstancedMesh).instanceMatrix; h.count = (o as THREE.InstancedMesh).count; h.frustumCulled = false } o.add(h) } return o }
