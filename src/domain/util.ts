export const uid = () => Math.random().toString(36).slice(2, 9)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))
export type Rng = () => number
/** Bir xil urug‘ bilan har doim bir xil natija beradigan tasodifiy son. */
export const rng = (seed: number): Rng => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const pick = <T>(r: Rng, a: readonly T[]) => a[Math.floor(r() * a.length)]
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

/** Rangni bosiq, tabiiy bo‘yoqqa yaqinlashtiradi: jiddiy ko‘rinishning asosi. */
export function mute(h: string, sat = .6, dark = .82) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), m = (hi + lo) / 2, k = m > .25 ? dark : 1
  return '#' + [r, g, b].map(v => Math.round(clamp((m + (v - m) * sat) * k, 0, 1) * 255).toString(16).padStart(2, '0')).join('')
}
export const muteAll = <T extends Record<string, string>>(c: T): T => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, mute(v)])) as T
