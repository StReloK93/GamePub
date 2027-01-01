/** Tanlov oynasidagi kichik rasmlar: modellarning o‘zini yuklamasdan ko‘rsatish uchun. */
import { KITS } from '../domain/kits'
import { EL } from '../domain/spells'
import { SKILL_ICONS } from './skillIcons'
const all = import.meta.glob<string>('../assets/modellar/*.webp', { eager: true, import: 'default', query: '?inline' })
const gear = import.meta.glob<string>('../assets/jihozlar/*.webp', { eager: true, import: 'default', query: '?inline' })
export const ITEM_ICONS = Object.keys(gear).map(k => k.split('/').at(-1)!.slice(0, -5))
/** Qahramonning o‘z buyumi: mahorati belgisi bo‘rttirilgan medalda. Kuchlisining hoshiyasi oltin. */
const medals = new Map<string, string>()
function medal(id: string) {
  let o = medals.get(id); if (o) return o; const m = /^xos-(.+)-(\d)$/.exec(id), k = m && KITS[m[1]]?.skills[+m[2]]; if (!k) return ''; const c = EL[k.spell?.el ?? 'steel'], top = m[2] === '3', rim = top ? ['#ffe9a6', '#b9862c'] : ['#e3e9e6', '#7c8a86']
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="r" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="${rim[0]}"/><stop offset="1" stop-color="${rim[1]}"/></linearGradient><radialGradient id="g" cx=".5" cy=".3" r=".8"><stop stop-color="${c}" stop-opacity=".62"/><stop offset="1" stop-color="#121a15"/></radialGradient></defs><path d="M50 3 88 17v36c0 22-16 36-38 44C28 89 12 75 12 53V17z" fill="url(#r)"/><path d="M50 10 81 21.500v31c0 18-13 29.500-31 37-18-7.500-31-19-31-37v-31z" fill="#121a15"/><path d="M50 10 81 21.500v31c0 18-13 29.500-31 37-18-7.500-31-19-31-37v-31z" fill="url(#g)"/><g transform="translate(26 23) scale(.094)" color="#fff8e6">${SKILL_ICONS[k.icon]}</g></svg>`
  medals.set(id, o = 'data:image/svg+xml,' + encodeURIComponent(svg)); return o
}
export const itemPicture = (id: string) => gear[`../assets/jihozlar/${id}.webp`] ?? medal(id)
export const picture = (id: string) => all[`../assets/modellar/${id}.webp`] ?? ''
