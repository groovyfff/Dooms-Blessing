export type EnemyRank = "mob" | "elite" | "miniboss" | "boss" | "final";
export type AttackPattern = "rush" | "arrow" | "slam" | "flame" | "fan" | "orbit" | "beam" | "nova";

export interface EnemyDefinition {
  id: string;
  name: string;
  title: string;
  rank: EnemyRank;
  hp: number;
  damage: number;
  speed: number;
  range: number;
  cooldown: number;
  pattern: AttackPattern;
  tint: number;
}

export const HERO_ID = "aether-warden";
export const DEMON_ID = "abyssal-aegis";
export const ULTIMATE_CHARGE_SECONDS = 100;
export const ULTIMATE_DURATION_SECONDS = 20;
export const CRITICAL_HIT_CHANCE = 0.07;
export const CRITICAL_HIT_MULTIPLIER = 1.75;

export function playerDamageRoll(baseDamage:number,roll:number):{damage:number;critical:boolean}{
  const critical=roll<CRITICAL_HIT_CHANCE;
  return {damage:baseDamage*(critical?CRITICAL_HIT_MULTIPLIER:1),critical};
}

export const MOBS: readonly EnemyDefinition[] = [
  { id: "halo-wisp", name: "Halo Wisp", title: "Frail Choirling", rank: "mob", hp: 28, damage: 7, speed: 58, range: 32, cooldown: 1150, pattern: "rush", tint: 0xdff8ff },
  { id: "seraph-archer", name: "Seraph Archer", title: "Feathered Marksman", rank: "elite", hp: 48, damage: 10, speed: 43, range: 150, cooldown: 1500, pattern: "arrow", tint: 0xffe9a8 },
  { id: "dominion-guard", name: "Dominion Guard", title: "Hammer of the Gate", rank: "elite", hp: 92, damage: 15, speed: 31, range: 54, cooldown: 1850, pattern: "slam", tint: 0xffd36b },
] as const;

export const MINIBOSSES: readonly EnemyDefinition[] = [
  { id: "pyre-marshal", name: "Pyre Marshal", title: "Keeper of the Burning Oath", rank: "miniboss", hp: 245, damage: 17, speed: 39, range: 72, cooldown: 1450, pattern: "flame", tint: 0xffa13b },
  { id: "brass-herald", name: "Brass Herald", title: "Trumpet of Ruin", rank: "miniboss", hp: 220, damage: 15, speed: 46, range: 160, cooldown: 1350, pattern: "fan", tint: 0xffed9b },
  { id: "ashen-justicar", name: "Ashen Justicar", title: "Blade Beneath the Veil", rank: "miniboss", hp: 275, damage: 20, speed: 35, range: 64, cooldown: 1650, pattern: "rush", tint: 0xe2d4ff },
] as const;

export const STAGE_BOSSES: readonly EnemyDefinition[] = [
  { id: "solar-exarch", name: "Solar Exarch", title: "Last Spear of Morning", rank: "boss", hp: 580, damage: 21, speed: 40, range: 82, cooldown: 1250, pattern: "flame", tint: 0xffc85c },
  { id: "choir-seraph", name: "Choir Seraph", title: "Voice Beyond the Firmament", rank: "boss", hp: 520, damage: 19, speed: 45, range: 178, cooldown: 1120, pattern: "fan", tint: 0xffffd1 },
  { id: "throne-engine", name: "Throne Engine", title: "The Wheel That Judges", rank: "boss", hp: 650, damage: 23, speed: 28, range: 145, cooldown: 1550, pattern: "orbit", tint: 0xe9f7ff },
  { id: "ivory-regent", name: "Ivory Regent", title: "Architect of Perfect Silence", rank: "boss", hp: 610, damage: 22, speed: 37, range: 165, cooldown: 1350, pattern: "beam", tint: 0xf6e6b1 },
] as const;

export const FINAL_PHASE_ONE: EnemyDefinition = {
  id: "hollow-saint", name: "The Hollow Saint", title: "False Saviour of the Tenth Gate", rank: "final", hp: 1050, damage: 25, speed: 39, range: 175, cooldown: 1120, pattern: "beam", tint: 0xf2dcc2,
};
export const FINAL_PHASE_TWO: EnemyDefinition = {
  id: "null-apostate", name: "Null Apostate", title: "Many-Armed End of Grace", rank: "final", hp: 1350, damage: 29, speed: 51, range: 190, cooldown: 900, pattern: "nova", tint: 0xf23b47,
};

export type UpgradeId = "sword" | "shield" | "dodge" | "health" | "healthRegen" | "shieldRegen" | "magic" | "ultimate";
export interface UpgradeDefinition { id: UpgradeId; name: string; description: string; color: number; }
export const UPGRADES: readonly UpgradeDefinition[] = [
  { id: "sword", name: "Tempered Edge", description: "+7% sword damage", color: 0xf1d07a },
  { id: "shield", name: "Aegis Vow", description: "+9% shield endurance", color: 0x72d8ff },
  { id: "dodge", name: "Nightwing Blood", description: "+8% dodge endurance; -0.15s recovery", color: 0xb896ff },
  { id: "health", name: "Living Reliquary", description: "+10 maximum health and heal 10", color: 0xff7e8c },
  { id: "healthRegen", name: "Mercy Unbroken", description: "+0.18 health regeneration per second", color: 0x8ff0bd },
  { id: "shieldRegen", name: "Patient Bulwark", description: "Shield returns 0.45s sooner", color: 0x7be7ff },
  { id: "magic", name: "Forbidden Canticle", description: "+8% E ability damage", color: 0xe29cff },
  { id: "ultimate", name: "Infernal Hourglass", description: "+8% ultimate charge rate", color: 0xff875f },
] as const;

export interface StageRoom { room: number; miniboss?: EnemyDefinition; boss?: EnemyDefinition; }
export class SeededRandom {
  private value: number;
  constructor(seed: number) { this.value = seed >>> 0 || 0xa37e51; }
  next(): number { this.value = (Math.imul(this.value, 1664525) + 1013904223) >>> 0; return this.value / 0x1_0000_0000; }
  pick<T>(values: readonly T[]): T { return values[Math.floor(this.next() * values.length)]; }
}

export function generateStage(seed: number, stage: number): StageRoom[] {
  const rng = new SeededRandom(seed ^ Math.imul(stage, 0x9e3779b1));
  const minibossChance = Math.min(0.48, 0.10 + (stage - 1) * 0.04);
  const rooms: StageRoom[] = [];
  for (let room = 1; room <= 7; room += 1) {
    const result: StageRoom = { room };
    if (room > 1 && room < 7 && rng.next() < minibossChance) {
      result.miniboss = rng.pick(MINIBOSSES);
    }
    if (room === 7) result.boss = stage === 10 ? FINAL_PHASE_ONE : rng.pick(STAGE_BOSSES);
    rooms.push(result);
  }
  return rooms;
}

export function offerUpgrades(seed: number, stage: number): UpgradeDefinition[] {
  const rng = new SeededRandom(seed ^ Math.imul(stage, 0x85ebca6b));
  const pool = [...UPGRADES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function stageScale(stage: number, room: number): { hp: number; damage: number; speed: number } {
  const pressure = (stage - 1) * 7 + (room - 1);
  return {
    hp: 1 + pressure * 0.075,
    damage: 1 + pressure * 0.052,
    speed: Math.min(1.42, 1 + pressure * 0.012),
  };
}
