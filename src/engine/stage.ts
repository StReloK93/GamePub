import * as THREE from 'three'
import { clamp } from '../domain/util'
import { Post } from './post'
import { setDetail, U } from './surface'

export type Quality = 'auto' | 'low' | 'mid' | 'high'
export interface Resolved { dpr: number; shadows: boolean; hi: boolean }
export const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820
export function resolveQuality(q: Quality): Resolved {
  if (q === 'auto') q = isPhone() ? 'low' : 'high'
  return { low: { dpr: 1.5, shadows: false, hi: false }, mid: { dpr: 1.75, shadows: false, hi: true }, high: { dpr: 2, shadows: true, hi: true } }[q]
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
  sun = new THREE.DirectionalLight('#ffdcb0', 4)
  sky = new THREE.HemisphereLight('#a9bcd6', '#5a4c42', 1.25)
  /** Ekran silkinishi kuchi (birlikda), o‘zi so‘nadi */
  shake = 0
  onFrame: ((dt: number) => void) | null = null
  failed = ''
  before: (() => void) | null = null
  private host: HTMLElement | null = null; private shade = -1
  private ro = new ResizeObserver(() => this.resize())
  private last = 0; private acc = 0; private frames = 0; private scale = 1; private slow = 0; private raf = 0

  init(q: Quality) {
    if (this.renderer || this.failed) return
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }) }
    catch { this.failed = 'Bu brauzerda 3D grafika (WebGL 2) ishlamayapti. Boshqa brauzerda oching yoki video drayverni yangilang.'; return }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.canvas.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none'
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03
    this.scene.add(this.sun, this.sun.target, this.sky)
    this.setQuality(q)
    this.raf = requestAnimationFrame(this.loop)
  }
  setQuality(q: Quality) {
    this.quality = resolveQuality(q); this.scale = 1; this.postOn = this.quality.shadows; setDetail(this.quality.hi)
    if (!this.renderer) return
    this.renderer.shadowMap.enabled = this.quality.shadows; this.sun.castShadow = this.quality.shadows; this.scene.environment = this.quality.hi ? (this.env ??= skyEnv(this.renderer)) : null
    this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true })
    this.resize()
  }
  mount(el: HTMLElement) { this.host = el; this.shade = -1; el.appendChild(this.canvas); this.ro.disconnect(); this.ro.observe(el); this.resize() }
  unmount(el: HTMLElement) { if (this.host === el) { this.host = null; this.ro.disconnect() } }
  resize() {
    if (!this.host || !this.renderer) return
    this.w = Math.max(1, this.host.clientWidth); this.h = Math.max(1, this.host.clientHeight)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality.dpr) * this.scale)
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
    this.sun.target.position.copy(this.target); this.sun.position.set(this.target.x + Math.sin(this.yaw + this.sunAngle) * 10.3, this.target.y + 16, this.target.z + Math.cos(this.yaw + this.sunAngle) * 10.3)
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
    this.onFrame?.(dt); this.before?.(); this.render()
    this.ms = this.ms * .9 + (performance.now() - t0) * .1
    this.acc += dt; this.frames++
    if (this.acc >= .5) { this.fps = this.frames / this.acc; this.acc = 0; this.frames = 0; this.adapt() }
  }
  /** Kadr tezligi tushsa tiniqlikni biroz kamaytiradi, qotishdan ko‘ra yaxshiroq. */
  private adapt() {
    if (!this.adaptive || !this.onFrame) return
    this.slow = this.fps < 48 ? this.slow + 1 : Math.max(0, this.slow - 1)
    if (this.slow >= 3 && this.postOn) { this.postOn = false; this.slow = 0; return }
    if (this.slow >= 3 && this.scale > .6) { this.scale -= .13; this.slow = 0; this.resize() }
  }
  ray(px: number, py: number) {
    this.place()
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.camera); return r.ray
  }
  /** Ekrandagi siljishni xaritadagi siljishga aylantiradi. */
  pan(dx: number, dy: number, W: number, H: number) {
    const k = this.size / this.h, s = Math.sin(this.yaw), c = Math.cos(this.yaw), sx = -dx * k, sy = -dy * k / Math.sin(this.pitch)
    this.target.x = clamp(this.target.x + sx * c + sy * s, 0, W); this.target.z = clamp(this.target.z - sx * s + sy * c, 0, H)
  }
  light(day: number) {
    const n = 1 - day
    // Kech kirishi: avval oltin rang, keyin ko‘k tun
    const dusk = Math.max(0, 1 - Math.abs(day - .5) * 2.4); U.uNight.value = n
    this.sun.intensity = 4 * day + 2.6 * n; this.sky.intensity = 1.25 * day + 2.4 * n; this.scene.environmentIntensity = .75 * day + .3 * n
    this.sun.color.set('#ffdcb0').lerp(K.set('#8aa6e0'), n).lerp(K.set('#ff9a52'), dusk * .7); this.sky.color.set('#a9bcd6').lerp(K.set('#6478a8'), n); this.sky.groundColor.set('#5a4c42').lerp(K.set('#3a4058'), n)
    U.uMist.value.setRGB(.2, .215, .22).lerp(K.setRGB(.022, .03, .055), n).lerp(K.setRGB(.3, .17, .1), dusk * .5)
    const h = this.host; if (h && Math.abs(this.shade - n) > .01) { this.shade = n; h.style.setProperty('--tun', n.toFixed(2)) }
  }
}
/** Metall aks ettiradigan osmon: tepada bulutli yorug‘lik, ufqda iliq chiziq, pastda to‘q yer. */
function skyEnv(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;void main(){vec3 d=normalize(p);float h=d.y;vec3 c=mix(vec3(.05,.042,.036),vec3(.42,.47,.56),smoothstep(-.12,.5,h));c+=vec3(1.1,.72,.42)*exp(-h*h*28.)*(.35+.65*smoothstep(-.2,1.,d.x));c+=vec3(5.,4.4,3.6)*smoothstep(.86,.97,dot(d,normalize(vec3(-.35,.75,.55))));c+=vec3(1.4,1.6,2.)*smoothstep(.8,.95,dot(d,normalize(vec3(.8,.4,-.45))));gl_FragColor=vec4(c,1.);}` })
  const g = new THREE.SphereGeometry(10, 32, 16); s.add(new THREE.Mesh(g, m)); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .02).texture; p.dispose(); g.dispose(); m.dispose(); return t
}
const K = new THREE.Color()
export const stage = new Stage()
