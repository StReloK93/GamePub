/** Daraja oshganda tanlanadigan kuchlar. Yangi kuch qo‘shish uchun shu ro‘yxatga qator va sim.ts da ta’siri yoziladi. */
export interface Power { id: PowerId; name: string; text: string; max: number }
export type PowerId = 'sharp' | 'swift' | 'heart' | 'wind' | 'blades' | 'bolt' | 'drain' | 'wide' | 'frost' | 'luck'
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
]
export const DASH_CD = 2.6, SPIN_CD = 7
/** Keyingi darajagacha nechta uchqun kerak. */
export const needXp = (every: number, rank: number) => Math.round(every + rank * every * .45)
