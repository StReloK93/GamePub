/** Tanlov oynasidagi kichik rasmlar: modellarning o‘zini yuklamasdan ko‘rsatish uchun. */
const all = import.meta.glob<string>('../assets/modellar/*.webp', { eager: true, import: 'default', query: '?inline' })
const gear = import.meta.glob<string>('../assets/jihozlar/*.webp', { eager: true, import: 'default', query: '?inline' })
export const ITEM_ICONS = Object.keys(gear).map(k => k.split('/').at(-1)!.slice(0, -5))
export const itemPicture = (id: string) => gear[`../assets/jihozlar/${id}.webp`] ?? ''
export const picture = (id: string) => all[`../assets/modellar/${id}.webp`] ?? ''
