import type { ItemDef, SkillId } from './items'
import type { TraitId } from './traits'
export type Race = 'human' | 'elf' | 'orc' | 'robot' | 'skeleton' | 'cat' | 'zombie' | 'rabbit' | 'bear'
export type Hair = 'none' | 'short' | 'spiky' | 'long' | 'tail' | 'mohawk' | 'curly'
export type Beard = 'none' | 'short' | 'long' | 'moustache'
export type Hat = 'none' | 'helmet' | 'horned' | 'hood' | 'wizard' | 'crown' | 'straw' | 'doppi' | 'pirate'
export type Outfit = 'tunic' | 'armor' | 'robe' | 'jacket' | 'bare' | 'chopon'
export type Weapon = 'none' | 'sword' | 'axe' | 'hammer' | 'spear' | 'bow' | 'staff' | 'pickaxe' | 'dagger' | 'club'
export type Offhand = 'none' | 'shield' | 'torch'
export type Back = 'none' | 'cape' | 'backpack' | 'quiver' | 'wings'

/** armor: jismoniy zarbadan, resist: sehrdan himoya (%). bounty: oltin mukofot karrasi. siege: yo‘lidagi binolarni buzadi. */
export interface CharStats { hp: number; speed: number; damage: number; armor: number; resist: number; bounty: number; siege: boolean }
export interface CharacterDef {
  id: string
  name: string
  /** Tayyor model (domain/models.ts). Bo‘sh bo‘lsa personaj quyidagi qismlardan yasaladi */
  model?: string
  race: Race
  hair: Hair
  beard: Beard
  hat: Hat
  outfit: Outfit
  weapon: Weapon
  offhand: Offhand
  back: Back
  /** 1 = odatiy o‘lcham */
  body: { height: number; width: number; head: number }
  colors: { skin: string; hair: string; main: string; second: string; pants: string; metal: string }
  stats: CharStats
  /** Tugma bilan ishlaydigan mahorati (domain/items.ts). Bo‘sh bo‘lsa quroliga qarab */
  skill?: SkillId
  /** Doim ishlaydigan hususiyati (domain/traits.ts). Bo‘sh bo‘lsa o‘ziga xosi */
  trait?: TraitId
}

export type AssetKind = 'tower' | 'castle' | 'house' | 'tree' | 'rock' | 'crystal' | 'chest' | 'lamp' | 'bush' | 'fence' | 'box' | 'ruin'
export type Attack = 'arrow' | 'cannon' | 'ice' | 'bolt'
/** Bir darajadagi kuchi. price: shu darajaga chiqarish narxi. */
export interface TowerLevel { damage: number; range: number; rate: number; price: number }
/** splash: portlash radiusi (to‘p), slow: sekinlatish foizi (muz), chain: nechta dushmanga sakraydi (chaqmoq). next: 2- va 3-daraja. */
export interface TowerStats extends TowerLevel { attack: Attack; splash: number; slow: number; chain: number; next: TowerLevel[] }
/** Binoning bir holatdagi ko‘rinishi: modeli (bo‘sh = o‘zi), o‘lchami, yorqinligi, tutun chiqishi. */
export interface Look { model?: string; size: number; tone: number; smoke: boolean }
export type StateId = 'l2' | 'l3' | 'hurt' | 'dead'
export interface AssetDef {
  id: string
  name: string
  kind: AssetKind
  /** Tayyor model (domain/models.ts). Bo‘sh bo‘lsa shakl va ranglardan yasaladi */
  model?: string
  /** Tayyor modelga tus: rangiga ko‘paytiriladi (qorong‘i qal’a binolari) */
  tone?: string
  /** Shakl variantlari: 0..n */
  form: number
  /** 0..1 oralig‘idagi shakl sozlamalari */
  shape: { a: number; b: number; c: number }
  colors: { main: string; second: string; accent: string }
  tower?: TowerStats
  /** Joni va zirhi (%): minora va devor uchun */
  hp?: number
  armor?: number
  states?: Partial<Record<StateId, Look>>
}

export type Ground = 0 | 1 | 2 | 3 | 4 | 5 | 6
export interface GameMap {
  w: number
  h: number
  ground: number[]
  level: number[]
  items: (string | null)[]
  /** Dushman chiqadigan katak, baza va qahramon joyi. -1 = qo‘yilmagan */
  start: number
  base: number
  spawn: number
  /** Raqib yarmi kuz rangida: qaysi tomonda ekaningiz bir qarashda bilinadi */
  autumn?: boolean; /** Qizil tomonning toshlog‘i kul va cho‘g‘ */ evil?: boolean
  /** Ikki yarmini egri daryo ajratadi (riverZ), to‘g‘ri diagonal emas */ bend?: boolean
  /** Dushman chiqadigan qo‘shimcha darvozalar */
  gates?: number[]
  /** Uch yo‘l jangi: har yo‘lning burilish kataklari (ko‘k uydan qizilga), maxluq uyalari, boshliq uyasi, sandiq chiqadigan joylar */
  /** Kamera qiya emas, to‘g‘ri tomondan qaraydi */
  flat?: boolean
  lanes?: number[][]; camps?: number[]; /** Har uyaning kattaligi: 0 kichik … 3 qadimgi */ sizes?: number[]; pit?: number; runes?: number[]
  /** Redaktorda surilgan jang binolari. Bo‘lmasa odatdagi joyida turadi */ forts?: FortSpot[]
}
/** Jang binosi joyi: minora (1–3 yo‘lda, 4 yurak oldida), kazarma (rax: 0 piyoda, 1 kamonchi) yoki yurak (5). Qo‘rg‘on ichidagida lane −1. */
export interface FortSpot { team: 0 | 1; lane: number; tier: number; rax?: 0 | 1; cell: number }

export type BlockType = 'hero' | 'towers' | 'waves' | 'base' | 'gold' | 'gems' | 'night' | 'seek' | 'lamps' | 'dark' | 'lanes' | 'team' | 'gather' | 'bag' | 'craft' | 'hunger' | 'powers' | 'shop' | 'boss' | 'win' | 'lose'
export type BlockValue = number | string | string[]
export interface Block { id: string; type: BlockType; p: Record<string, BlockValue> }
/** Har karta o‘ziga tegishli hamma narsani o‘zi bilan olib yuradi: binolari va personajlari sozlamalari boshqa kartaga ta’sir qilmaydi. */
export interface Game { id: string; name: string; text?: string; map: GameMap; blocks: Block[]; assets: AssetDef[]; characters: CharacterDef[]; /** Do‘kondagi buyumlar */ items: ItemDef[]; updated: number; /** Eski dasturdan qolgan */ old?: boolean; /** Tanlangan qiyinlik: faqat o‘yin boshlanganda qo‘yiladi */ hard?: { hp: number; dmg: number } }
