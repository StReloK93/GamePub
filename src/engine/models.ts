import * as THREE from 'three'
import { shallowRef } from 'vue'
import light from 'virtual:light-models'
import type { AssetDef, CharacterDef } from '../domain/types'
import { OFFHAND_MODEL, WEAPON_MODEL } from '../domain/models'

/** Tayyor model: siqilgan nuqtalar va rasmlar. Har id ikki xil: "l" telefon uchun yengil, "h" kompyuter uchun batafsil. */
export interface Model { index: THREE.BufferAttribute; /** To‘da uchun qisqa uchburchaklar ro‘yxati, nuqtalari o‘sha */ far?: Uint16Array; pos: Float32Array; nor: Int8Array; uv: Uint16Array; bone: Float32Array | null; map: THREE.Texture; bump?: THREE.Texture; orm?: THREE.Texture }
/** Yangi model tayyor bo‘lganda oshadi: rasmlar va muharrir shunga qarab yangilanadi. */
export const arrived = shallowRef(0)
const cache = new Map<string, Model | null>(), wait = new Map<string, Promise<void>>()

async function bytes(key: string) {
  const file = async () => { const r = await fetch(`${import.meta.env.BASE_URL}models/${key}.bin`); if (!r.ok) throw new Error(key); const b = await r.arrayBuffer(); if (new Uint8Array(b, 0, 1)[0] === 60) throw new Error(key); return b }
  const own = light[key]; if (own) return Uint8Array.from(atob(own), c => c.charCodeAt(0)).buffer
  return file()
}
async function picture(b: ArrayBuffer, color: boolean) {
  const t = new THREE.Texture(await createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
  t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t
}
async function open(key: string) {
  const buf = await bytes(key), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { v: number; lo: number[]; e: number[]; s: Record<string, [number, number]> }
  const part = (k: string) => { const s = H.s[k]; return buf.slice(4 + n + s[0], 4 + n + s[0] + s[1]) }, q = new Uint16Array(part('p')), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 65535 * H.e[i % 3] + H.lo[i % 3]
  let bone: Float32Array | null = null; if (H.s.b) { bone = new Float32Array(new Uint8Array(part('b'))); for (let i = 2; i < bone.length; i += 3) bone[i] /= 255 }
  const [map, bump, orm] = await Promise.all([picture(part('map'), true), H.s.nor ? picture(part('nor'), false) : undefined, H.s.orm ? picture(part('orm'), false) : undefined])
  cache.set(key, { index: new THREE.BufferAttribute(new Uint16Array(part('i')), 1), far: H.s.j && new Uint16Array(part('j')), pos, nor: new Int8Array(part('n')), uv: new Uint16Array(part('u')), bone, map, bump, orm })
}
function load(id: string, hi: boolean): Promise<void> {
  const key = id + (hi ? '-h' : '-l'); let p = wait.get(key)
  // Batafsili yuklanmasa yengili ishlatiladi, u ham bo‘lmasa o‘zimiz yasagan shakl chiqadi
  if (!p) wait.set(key, p = open(key).catch(async () => { if (hi) { await load(id, false); cache.set(key, cache.get(id + '-l') ?? null) } else cache.set(key, null) }).then(() => { arrived.value++ }))
  return p
}
/** Model tayyor bo‘lsa beradi, bo‘lmasa yuklashni boshlaydi. */
export function model(id: string | undefined, hi: boolean): Model | null {
  if (!id) return null; const m = cache.get(id + (hi ? '-h' : '-l')); if (m === undefined) void load(id, hi); return m ?? null
}
/** Personaj yoki buyumga kerakli hamma modellar. */
export function modelsOf(d: AssetDef | CharacterDef): string[] {
  if (!d.model) return []
  if ('race' in d) return [d.model, WEAPON_MODEL[d.weapon], OFFHAND_MODEL[d.offhand]].filter((x): x is string => !!x)
  const t = topOf(d); return t ? [d.model, t] : [d.model]
}
/** Tomi ochiq minoraning ustidagi qurol. */
export const topOf = (d: AssetDef) => d.model === 'tosh-minora' ? d.tower?.attack === 'arrow' ? 'ballista' : d.tower?.attack === 'cannon' ? 'zambarak' : undefined : undefined
const have = (id: string, hi: boolean) => cache.has(id + (hi ? '-h' : '-l'))
export const isReady = (ds: (AssetDef | CharacterDef)[], hi: boolean) => ds.every(d => modelsOf(d).every(id => have(id, hi)))
export const whenReady = (ds: Iterable<AssetDef | CharacterDef>, hi: boolean) => Promise.all([...new Set([...ds].flatMap(modelsOf))].map(id => load(id, hi)))

/** Har to‘da o‘z nusxasini oladi: biri yopilganda boshqasining xotirasi o‘chib ketmasin. */
export function modelGeo(m: Model, sx = 1, sy = 1) {
  const g = new THREE.BufferGeometry(); let p = m.pos; if (sx !== 1 || sy !== 1) { p = p.slice(); for (let i = 0; i < p.length; i += 3) { p[i] *= sx; p[i + 1] *= sy; p[i + 2] *= sx } }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(m.index.array, 1)); g.computeBoundingSphere(); return g
}
