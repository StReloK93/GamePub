import * as THREE from 'three'
import { clamp } from '../domain/util'
import { Post } from './post'
import { gradeFor, LINE, ST, sunLum, zone, ZONES } from './style'
import { setDetail, U } from './surface'

export type Quality = 'auto' | 'low' | 'mid' | 'high'
export interface Resolved { dpr: number; shadows: boolean; hi: boolean }
export const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 820
export function resolveQuality(q: Quality): Resolved {
  if (q === 'auto') q = isPhone() ? 'low' : 'high'
  return { low: { dpr: 1.75, shadows: false, hi: false }, mid: { dpr: 2, shadows: false, hi: true }, high: { dpr: 2, shadows: true, hi: true } }[q]
}

/** Butun dastur uchun bitta WebGL oynasi. Sahifalar uni o‘z joyiga ko‘chirib oladi. */
class Stage {
  canvas = document.createElement('canvas')
  renderer!: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -60, 120)
  target = new THREE.Vector3()
  size = 6; yaw = Math.PI / 4; pitch = .66
  /** Quyosh yo‘nalishi, kameraga nisbatan */
  sunAngle = -1.2
  w = 1; h = 1
  quality: Resolved = resolveQuality('auto')
  adaptive = true
  fps = 60; ms = 0; private env: THREE.Texture | null = null; private post: Post | null = null; private postOn = false
  sun = new THREE.DirectionalLight('#ffd9a0', 4.7)
  sky = new THREE.HemisphereLight('#9fb4c4', '#5c5236', 1.1)
  /** Ekran silkinishi kuchi (birlikda), o‘zi so‘nadi */
  shake = 0
  /** To‘liq ekranli oyna ortida rasm chizilmaydi: telefon qizimaydi, oyna silliq suriladi */ still = false; /** Pastki panel xaritani yopmasligi uchun pastga qo‘shimcha surish */ slack = 0
  onFrame: ((dt: number) => void) | null = null
  failed = ''
  before: (() => void) | null = null
  private host: HTMLElement | null = null; private shade = -1
  private ro = new ResizeObserver(() => this.resize())
  private last = 0; private acc = 0; private frames = 0; private scale = 1; private slow = 0; private good = 0; private good0 = false; private top = 1; private warm = 8; private raf = 0

  init(q: Quality) {
    if (this.renderer || this.failed) return
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }) }
    catch { this.failed = 'Bu brauzerda 3D grafika (WebGL 2) ishlamayapti. Boshqa brauzerda oching yoki video drayverni yangilang.'; return }
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.canvas.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none'
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03
    this.scene.add(this.sun, this.sun.target, this.sky)
    this.setQuality(q)
    this.raf = requestAnimationFrame(this.loop)
  }
  setQuality(q: Quality) {
    this.asked = q; this.quality = resolveQuality(q); this.scale = this.top = 1; this.slow = this.good = 0; this.warm = 8; this.postOn = this.quality.shadows; setDetail(this.quality.hi); LINE.on = true
    if (!this.renderer) return
    gradeFor(this.renderer, this.quality.hi)
    this.renderer.shadowMap.enabled = this.quality.shadows; this.sun.castShadow = this.quality.shadows; this.scene.environment = this.quality.hi ? (this.env ??= skyEnv(this.renderer)) : null
    this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true })
    this.resize()
  }
  /** Uslub almashdi: sahnalar o‘zini qayta quradi, bu yerda faqat umumiy rang ishlovi. */
  setAnime(on: boolean) { if (ST.anime === on) return; ST.anime = on; this.setQuality(this.asked) }
  private asked: Quality = 'auto'
  mount(el: HTMLElement) { this.host = el; this.shade = -1; LINE.on = true; this.warm = 8; this.slow = 0; el.appendChild(this.canvas); this.ro.disconnect(); this.ro.observe(el); this.resize() }
  unmount(el: HTMLElement) { if (this.host === el) { this.host = null; this.ro.disconnect() } }
  resize() {
    if (!this.host || !this.renderer) return
    this.w = Math.max(1, this.host.clientWidth); this.h = Math.max(1, this.host.clientHeight)
    LINE.res.value.set(this.w, this.h); this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality.dpr) * this.scale)
    this.renderer.setSize(this.w, this.h, false)
    if (this.raf) this.render()
  }
  /** Ko‘rinadigan balandlik "size" birlik bo‘ladi; tor ekranda eni sig‘ishi uchun minW beriladi. */
  view(x: number, y: number, z: number, size: number) { this.target.set(x, y, z); this.size = size }
  dir(out = new THREE.Vector3()) { return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)) }
  place() {
    const a = this.w / this.h, s = this.size / 2, c = this.camera
    c.left = -s * a; c.right = s * a; c.top = s; c.bottom = -s
    c.position.copy(this.target).addScaledVector(this.dir(), 40); c.lookAt(this.target); if (this.shake > .002) { const q = performance.now() * .05; c.position.x += Math.sin(q * 1.3) * this.shake; c.position.y += Math.sin(q * 1.9 + 1) * this.shake; c.position.z -= Math.sin(q * 1.3) * this.shake } c.updateProjectionMatrix(); c.updateMatrixWorld()
    const r = Math.min(16, s * Math.max(a, 1) * 1.25 + 1), sh = this.sun.shadow.camera
    this.sun.target.position.copy(this.target); this.sun.position.set(this.target.x + Math.sin(this.yaw + this.sunAngle) * 13, this.target.y + (ST.anime ? 17 : 13.4), this.target.z + Math.cos(this.yaw + this.sunAngle) * 13)
    if (sh.right !== r) { sh.left = sh.bottom = -r; sh.right = sh.top = r; sh.near = 1; sh.far = 45; sh.updateProjectionMatrix() }
  }
  render() {
    this.place(); U.uHalf.value.copy(this.sun.position).sub(this.sun.target.position).normalize().transformDirection(this.camera.matrixWorldInverse); U.uHalf.value.z += 1; U.uHalf.value.normalize()
    if (this.postOn) (this.post ??= new Post()).render(this.renderer, this.scene, this.camera); else this.renderer.render(this.scene, this.camera)
  }
  private loop = (ts: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(.1, (ts - this.last) / 1000); this.last = ts
    if (document.hidden) return
    if (!this.host) { this.before?.(); return }
    const t0 = performance.now(); U.uTime.value = (U.uTime.value + dt) % 3600
    this.onFrame?.(dt); this.before?.(); if (!this.still) this.render()
    this.ms = this.ms * .9 + (performance.now() - t0) * .1
    this.acc += dt; this.frames++
    if (this.acc >= .5) { this.fps = this.frames / this.acc; this.acc = 0; this.frames = 0; this.adapt() }
  }
  /** Kadr tezligi tushsa tiniqlikni biroz kamaytiradi, qotishdan ko‘ra yaxshiroq. */
  private adapt() {
    if (!this.adaptive || !this.onFrame || this.still) return
    // Sahna endi ochilganda telefon doim qoqiladi: bu hisobga olinmaydi, aks holda rasm bekorga xira bo‘lib qolardi
    if (this.warm > 0) { this.warm--; return }
    this.slow = this.fps < 45 ? this.slow + 1 : Math.max(0, this.slow - 1); this.good = this.fps > 54 ? this.good + 1 : 0
    if (this.slow >= 4) { this.slow = 0; if (this.postOn) this.postOn = false; else if (this.scale > .7) { if (this.good0) this.top = this.scale - .1; this.good0 = false; this.scale -= .1; this.resize() } else if (this.fps < 32) LINE.on = false; return }
    // Yengillashsa tiniqlik va kontur qaytadi; qaytarganda yana qoqilsa, boshqa urinmaydi
    if (this.good >= 12) { this.good = 0; if (!LINE.on) LINE.on = true; else if (this.scale < this.top) { this.scale = Math.min(this.top, this.scale + .1); this.good0 = true; this.resize() } }
  }
  ray(px: number, py: number) {
    this.place()
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.camera); return r.ray
  }
  /** Ekrandagi siljishni xaritadagi siljishga aylantiradi. */
  pan(dx: number, dy: number, W: number, H: number) {
    const k = this.size / this.h, s = Math.sin(this.yaw), c = Math.cos(this.yaw), sx = -dx * k, sy = -dy * k / Math.sin(this.pitch)
    this.target.x = clamp(this.target.x + sx * c + sy * s, 0, W); this.target.z = clamp(this.target.z - sx * s + sy * c, 0, H + this.slack)
  }
  light(day: number) {
    const n = 1 - day
    // Kech kirishi: avval oltin rang, keyin ko‘k tun
    const dusk = Math.max(0, 1 - Math.abs(day - .5) * 2.4); U.uNight.value = n
    const k = this.quality.hi ? 1 : 1.75
    this.sun.intensity = (this.quality.hi ? 5.6 : 6.4) * day + 3.2 * n; this.sky.intensity = 1.55 * k * day + 3 * (k + 1) / 2 * n; this.scene.environmentIntensity = .95 * day + .4 * n
    this.sun.color.set(this.quality.hi ? '#ffd9a0' : '#ffe9cc').lerp(K.set('#8aa6e0'), n).lerp(K.set('#ff9a52'), dusk * .7); this.sky.color.set('#b4c8d8').lerp(K.set('#6478a8'), n); this.sky.groundColor.set('#75694a').lerp(K.set('#3a4058'), n)
    U.uMist.value.setRGB(.27, .32, .24).lerp(K.setRGB(.06, .085, .15), n).lerp(K.setRGB(.3, .17, .1), dusk * .5)
    if (ST.anime) {
      const hi = this.quality.hi, q = (hi ? 1.62 : 2.75) / 2
      this.sun.color.set('#fff1da').lerp(K.set('#8aa6e0'), n).lerp(K.set('#ff9a52'), dusk * .7); this.sun.intensity = 6.2 * day + 3.6 * n; this.sky.color.set('#bcdcff').lerp(K.set('#6478a8'), n); this.sky.groundColor.set('#8f9468').lerp(K.set('#3a4058'), n)
      this.sky.intensity = 2.1 * (hi ? .62 : 1.75) * day + 3.4 * q * n; this.scene.environmentIntensity = .77 * day + .4 * n; U.uMist.value.setRGB(.36, .52, .62).lerp(K.setRGB(.07, .1, .2), n).lerp(K.setRGB(.42, .24, .15), dusk * .5)
      U.uLit.value.set(1.8, 1.7, 1.5).lerp(V.set(.7, .82, 1.32), n).lerp(V.set(1.9, 1.35, .95), dusk * .6); U.uDim.value.set(.4, .42, .72).lerp(V.set(.2, .25, .52), n).lerp(V.set(.42, .34, .6), dusk * .6); U.uSunL.value = sunLum(this.sun)
    }
    const Z = ZONES[zone], zs = 1 + (Z.sun - 1) * day; this.sun.intensity *= zs; this.sky.intensity *= 1 + (Z.sky - 1) * day; if (ST.anime) { U.uLit.value.multiplyScalar(zs); U.uSunL.value = sunLum(this.sun) }
    const h = this.host; if (h && Math.abs(this.shade - n) > .01) { this.shade = n; h.style.setProperty('--tun', n.toFixed(2)) }
  }
}
/** Metall aks ettiradigan osmon: tepada bulutli yorug‘lik, ufqda iliq chiziq, pastda to‘q yer. */
function skyEnv(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;void main(){vec3 d=normalize(p);float h=d.y;vec3 c=mix(vec3(.05,.042,.036),vec3(.42,.47,.56),smoothstep(-.12,.5,h));c+=vec3(1.1,.72,.42)*exp(-h*h*28.)*(.35+.65*smoothstep(-.2,1.,d.x));c+=vec3(5.,4.4,3.6)*smoothstep(.86,.97,dot(d,normalize(vec3(-.35,.75,.55))));c+=vec3(1.4,1.6,2.)*smoothstep(.8,.95,dot(d,normalize(vec3(.8,.4,-.45))));gl_FragColor=vec4(c,1.);}` })
  const g = new THREE.SphereGeometry(10, 32, 16); s.add(new THREE.Mesh(g, m)); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .02).texture; p.dispose(); g.dispose(); m.dispose(); return t
}
const K = new THREE.Color(), V = new THREE.Vector3()
export const stage = new Stage()
