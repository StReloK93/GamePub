export type Race = 'human' | 'elf' | 'orc' | 'robot' | 'skeleton' | 'cat' | 'zombie' | 'rabbit' | 'bear'
export type Hair = 'none' | 'short' | 'spiky' | 'long' | 'tail' | 'mohawk' | 'curly'
export type Beard = 'none' | 'short' | 'long' | 'moustache'
export type Hat = 'none' | 'helmet' | 'horned' | 'hood' | 'wizard' | 'crown' | 'straw' | 'doppi' | 'pirate'
export type Outfit = 'tunic' | 'armor' | 'robe' | 'jacket' | 'bare' | 'chopon'
export type Weapon = 'none' | 'sword' | 'axe' | 'hammer' | 'spear' | 'bow' | 'staff' | 'pickaxe' | 'dagger' | 'club'
export type Offhand = 'none' | 'shield' | 'torch'
export type Back = 'none' | 'cape' | 'backpack' | 'quiver' | 'wings'

export interface CharacterDef {
  id: string
  name: string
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
  stats: { hp: number; speed: number; damage: number }
}

export type AssetKind = 'tower' | 'castle' | 'house' | 'tree' | 'rock' | 'crystal' | 'chest' | 'lamp' | 'bush' | 'fence' | 'box' | 'ruin'
export type Attack = 'arrow' | 'cannon' | 'ice' | 'bolt'
export interface TowerStats { attack: Attack; damage: number; range: number; rate: number; price: number }
export interface AssetDef {
  id: string
  name: string
  kind: AssetKind
  /** Shakl variantlari: 0..n */
  form: number
  /** 0..1 oralig‘idagi shakl sozlamalari */
  shape: { a: number; b: number; c: number }
  colors: { main: string; second: string; accent: string }
  tower?: TowerStats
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
}

export type BlockType = 'hero' | 'towers' | 'waves' | 'base' | 'gold' | 'gems' | 'night' | 'seek' | 'team' | 'gather' | 'bag' | 'craft' | 'hunger' | 'powers' | 'boss' | 'win' | 'lose'
export type BlockValue = number | string | string[]
export interface Block { id: string; type: BlockType; p: Record<string, BlockValue> }
export interface Game { id: string; name: string; map: GameMap; blocks: Block[]; updated: number }
