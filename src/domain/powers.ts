/** Daraja oshganda tanlanadigan kuchlar. Yangi kuch qo‘shish uchun shu ro‘yxatga qator va sim.ts da ta’siri yoziladi. */
import type { IStat } from './items'
import type { BlockType } from './types'
export interface Power { id: PowerId; name: string; text: string; max: number; /** Buyumdagidek xususiyat beradi */ st?: Partial<Record<IStat, number>>; /** Faqat shu blok bor o‘yinda chiqadi */ need?: BlockType }
export type PowerId = 'sharp' | 'swift' | 'heart' | 'wind' | 'blades' | 'bolt' | 'drain' | 'wide' | 'frost' | 'luck' | 'cdr' | 'siege' | 'horde' | 'light' | 'yield' | 'night' | 'pull' | 'tower' | 'lead'
export const POWERS: Power[] = [
  { id: 'sharp', name: 'O‘tkir tig‘', text: 'Zarba 25% kuchliroq', max: 6 },
  { id: 'swift', name: 'Chaqqon qo‘l', text: 'Zarbalar 18% tezroq', max: 5 },
  { id: 'heart', name: 'Polvon yurak', text: 'Jon 30% ko‘payadi va to‘ladi', max: 5 },
  { id: 'wind', name: 'Shamol qadam', text: 'Yurish 12% tezroq', max: 4 },
  { id: 'blades', name: 'Aylanma xanjar', text: 'Atrofingizda yana bitta xanjar uchadi', max: 5 },
  { id: 'bolt', name: 'Chaqmoq', text: 'Har uchinchi zarbada chaqmoq sakraydi', max: 4 },
  { id: 'drain', name: 'Jon oluvchi', text: 'Har yengilgan dushman jon qaytaradi', max: 4 },
  { id: 'wide', name: 'Keng qamrov', text: 'Zarba 20% uzoqroqqa yetadi', max: 3 },
  { id: 'frost', name: 'Ayoz', text: 'Zarba dushmanni sekinlatadi', max: 1 },
  { id: 'luck', name: 'Omad', text: 'Ikki karra zarba 12% ko‘proq chiqadi', max: 4 },
  { id: 'cdr', name: 'Tez fikr', text: 'Mahorat 12% tezroq tayyor bo‘ladi', max: 3, st: { cdr: 12 } },
  { id: 'siege', name: 'Devorbuzar', text: 'Minoralarga 30% kuchliroq zarba', max: 4, st: { siege: 30 }, need: 'lanes' },
  { id: 'horde', name: 'Qo‘shin kushandasi', text: 'Qo‘shin va maxluqlarga 25% kuchliroq zarba', max: 4, st: { horde: 25 }, need: 'lanes' },
  { id: 'lead', name: 'Yo‘lboshchi', text: 'Yaqin sheriklar 12% kuchliroq uradi', max: 3, st: { lead: 12 }, need: 'lanes' },
  { id: 'light', name: 'O‘tkir ko‘z', text: 'Qorong‘ida bir katak uzoqroq ko‘rasiz', max: 3, st: { light: 1 }, need: 'dark' },
  { id: 'yield', name: 'Mohir qo‘l', text: 'Daraxt va toshdan 50% ko‘p yig‘asiz', max: 3, st: { yield: 50 }, need: 'gather' },
  { id: 'night', name: 'Tun ovchisi', text: 'Tunda 25% kuchliroq urasiz', max: 4, st: { night: 25 }, need: 'night' },
  { id: 'pull', name: 'Ohanrabo', text: 'Uchqun va sandiq uzoqroqdan o‘zi keladi', max: 3, st: { pull: 1.5 }, need: 'gems' },
  { id: 'tower', name: 'Sarkor', text: 'Minoralar 15% kuchliroq otadi', max: 4, st: { tower: 15 }, need: 'towers' },
]
export const DASH_CD = 2.6
/** Keyingi darajagacha nechta uchqun kerak. */
export const needXp = (every: number, rank: number) => Math.round(every + rank * every * .45)
