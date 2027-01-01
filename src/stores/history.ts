import { reactive, watch } from 'vue'
import { clone } from '../domain/util'

interface Step<T> { id: string; v: T }
const kept = new Map<string, { past: Step<unknown>[]; next: Step<unknown>[] }>()
/** Personaj va buyum tahriri uchun orqaga va oldinga. Ketma-ket tez o‘zgarishlar (surgich) bitta qadam bo‘ladi. Sahifadan chiqib qaytganda ham saqlanadi. */
export function useHistory<T extends { id: string }>(key: string, cur: () => T, find: (id: string) => T | undefined, open: (id: string) => void) {
  if (!kept.has(key)) kept.set(key, reactive({ past: [], next: [] }))
  const h = kept.get(key)! as { past: Step<T>[]; next: Step<T>[] }; let was = clone(cur()), at = 0, quiet = false
  watch(cur, v => {
    if (v.id !== was.id || quiet) { quiet = false; was = clone(v); at = 0; return }
    if (JSON.stringify(v) === JSON.stringify(was)) return
    const t = Date.now(); if (t - at > 700) { h.past.push({ id: v.id, v: was }); if (h.past.length > 80) h.past.shift(); h.next = [] } at = t; was = clone(v)
  }, { deep: true })
  function move(from: Step<T>[], to: Step<T>[]) {
    let s = from.pop(); while (s && !find(s.id)) s = from.pop(); if (!s) return
    const x = find(s.id)! as T & Record<string, unknown>; to.push({ id: s.id, v: clone(x) }); quiet = JSON.stringify(x) !== JSON.stringify(s.v) && cur().id === s.id
    for (const k of Object.keys(x)) if (!(k in s.v)) delete x[k]
    Object.assign(x, clone(s.v)); open(s.id)
  }
  return { h, back: () => move(h.past, h.next), forth: () => move(h.next, h.past) }
}
