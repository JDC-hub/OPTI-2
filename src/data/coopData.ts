/**
 * Shared Co-op Multiplayer & Class Synergy definitions.
 * Kept self-contained (no enums, no extensionless runtime imports) so both
 * Vite/React on the client and Node.js (`node server.ts` / `tsx server.ts`)
 * can import it directly.
 */

export type CoopHeroClass = 'swordsman' | 'mage';
export type CoopAscensionId = 'knight' | 'assassin' | 'cleric' | 'sorcerer';
export type CoopRoleId = CoopAscensionId | CoopHeroClass;
export type CoopBossId =
  | 'coop_sun_pyramid'
  | 'coop_jade_fault'
  | 'coop_sunforge_core'
  | 'coop_nyxor_base'
  | 'coop_nyxor_evo1'
  | 'coop_nyxor_evo2';

export type CoopDifficulty = 'normal' | 'hard' | 'insane';

export interface CoopLaunchIntent {
  bossId: CoopBossId;
  difficulty: CoopDifficulty;
  mode: 'create' | 'join' | 'browse';
  joinCode?: string;
}

export type CoopElement =
  | 'Earth'
  | 'Fire'
  | 'Water'
  | 'Air'
  | 'Light'
  | 'Void'
  | 'Shadow'
  | 'Blight'
  | 'Ash'
  | 'Chaos';

export type CoopSceneTheme = 'terravora_petra' | 'terravora_ziggurat' | 'chaos_spire';
export type CoopBiome = 'meadow' | 'woods' | 'ruins' | 'shrine' | 'spire';
export type CoopEnemyArchetype =
  | 'thrall'
  | 'beast'
  | 'corsair'
  | 'siege'
  | 'rime'
  | 'general'
  | 'harbinger'
  | 'golem'
  | 'sentinel'
  | 'cenotaph';
export type CoopEnemyTier =
  | 'regular'
  | 'elite'
  | 'miniboss'
  | 'boss'
  | 'continent_boss'
  | 'overlord';

export interface ClassSynergyProfile {
  id: CoopRoleId;
  name: string;
  roleTitle: string;
  shortTag: string;
  accentColor: string;
  strength: string;
  weakness: string;
  teamJob: string;
  bestWith: string[];
}

export const CLASS_SYNERGY_PROFILES: Record<CoopRoleId, ClassSynergyProfile> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    roleTitle: 'Vanguard / Tank',
    shortTag: 'TANK',
    accentColor: '#F59E0B',
    strength: 'Highest DEF, exclusive capped shield (38% HP), Taunt, and ally damage intercept.',
    weakness: 'Very low DPS; cannot clear boss enrage timers alone.',
    teamJob: 'Hold boss aggro, soak Tank Busters, and intercept 35% of party AoE damage.',
    bestWith: ['Cleric', 'Sorcerer', 'Assassin'],
  },
  cleric: {
    id: 'cleric',
    name: 'Cleric',
    roleTitle: 'Support / Healer',
    shortTag: 'HEAL',
    accentColor: '#34D399',
    strength: 'Party heals, debuff cleanses, Regen, Light Charge regen, and fallen-ally Revive.',
    weakness: 'Low direct DPS and no shields; fragile under focused boss strikes.',
    teamJob: 'Keep the Knight topped off, cleanse boss corruption, fuel ultimates, and revive downed allies.',
    bestWith: ['Knight', 'Sorcerer', 'Assassin'],
  },
  assassin: {
    id: 'assassin',
    name: 'Assassin',
    roleTitle: 'Striker / Enabler',
    shortTag: 'BREAK',
    accentColor: '#FB7185',
    strength: 'Fast self-buffs, high single-target DPS, heavy Stagger break, Armor Break, and Marked.',
    weakness: 'Low HP/DEF and no shields; falls quickly without aggro control.',
    teamJob: 'Shred boss DEF, apply Marked (+20–26% damage taken), and trigger Stagger Expose (+35% party damage).',
    bestWith: ['Sorcerer', 'Knight', 'Cleric'],
  },
  sorcerer: {
    id: 'sorcerer',
    name: 'Sorcerer',
    roleTitle: 'Artillery / Finisher',
    shortTag: 'BURST',
    accentColor: '#818CF8',
    strength: 'Highest burst DPS and Resonance Detonations (+22% bonus dmg + party Light Charge).',
    weakness: 'Zero shields, zero self-buffs, zero damage reduction, lowest DEF.',
    teamJob: 'Detonate boss debuffs placed by allies and melt bosses during Stagger windows.',
    bestWith: ['Knight', 'Assassin', 'Cleric'],
  },
  swordsman: {
    id: 'swordsman',
    name: 'Swordsman',
    roleTitle: 'Frontline Bruiser',
    shortTag: 'VAN',
    accentColor: '#38BDF8',
    strength: 'Balanced melee strikes and early Armor Break with light threat generation.',
    weakness: 'No dedicated party shield or sustain until class ascension.',
    teamJob: 'Help hold front-line pressure and shred boss armor.',
    bestWith: ['Cleric', 'Mage'],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    roleTitle: 'Arcane Caster',
    shortTag: 'DPS',
    accentColor: '#A78BFA',
    strength: 'Elemental multi-hit spells that detonate debuffs for bonus squad damage.',
    weakness: 'Low HP/DEF until supported by a dedicated tank and healer.',
    teamJob: 'Chain elemental bursts onto debuffed enemies.',
    bestWith: ['Knight', 'Swordsman'],
  },
};

export interface TeamSynergyBonus {
  id: 'iron_and_faith' | 'shadow_and_flame' | 'vanguard_line' | 'sanctified_surge' | 'full_quartet';
  name: string;
  requirement: string;
  summary: string;
  accentColor: string;
  healReceivedPct?: number;
  tauntBonusSec?: number;
  debuffedDmgPct?: number;
  interceptPct?: number;
  healLightBonus?: number;
  allHpPct?: number;
  allDmgPct?: number;
  allLightGainPct?: number;
  allStaggerPct?: number;
}

export const TEAM_SYNERGY_BONUSES: TeamSynergyBonus[] = [
  {
    id: 'iron_and_faith',
    name: 'Iron & Faith',
    requirement: 'Knight + Cleric',
    summary: '+12% party healing received & Knight Taunt/Intercept lasts +1.5s.',
    accentColor: '#34D399',
    healReceivedPct: 12,
    tauntBonusSec: 1.5,
  },
  {
    id: 'shadow_and_flame',
    name: 'Shadow & Flame',
    requirement: 'Assassin + Sorcerer',
    summary: '+18% damage against bosses afflicted by Marked or Armor Break.',
    accentColor: '#FB7185',
    debuffedDmgPct: 18,
  },
  {
    id: 'vanguard_line',
    name: 'Vanguard Line',
    requirement: 'Knight + Assassin or Sorcerer',
    summary: 'Knight skills intercept 35% of incoming AoE damage aimed at allies.',
    accentColor: '#F59E0B',
    interceptPct: 35,
  },
  {
    id: 'sanctified_surge',
    name: 'Sanctified Surge',
    requirement: 'Cleric + Sorcerer',
    summary: 'Cleric heals also grant +8% Light Charge to all living allies.',
    accentColor: '#818CF8',
    healLightBonus: 8,
  },
  {
    id: 'full_quartet',
    name: 'Full Vanguard Quartet',
    requirement: 'Knight + Cleric + Assassin + Sorcerer',
    summary: '+10% Max HP, +10% All Damage, +10% Light Gain & +15% Boss Stagger.',
    accentColor: '#B9D86A',
    allHpPct: 10,
    allDmgPct: 10,
    allLightGainPct: 10,
    allStaggerPct: 15,
  },
];

export function computeActiveTeamSynergies(roles: CoopRoleId[]): TeamSynergyBonus[] {
  const set = new Set<CoopRoleId>(roles);
  const hasKnight = set.has('knight');
  const hasCleric = set.has('cleric');
  const hasAssassin = set.has('assassin');
  const hasSorcerer = set.has('sorcerer');

  const active: TeamSynergyBonus[] = [];
  if (hasKnight && hasCleric) active.push(TEAM_SYNERGY_BONUSES[0]);
  if (hasAssassin && hasSorcerer) active.push(TEAM_SYNERGY_BONUSES[1]);
  if (hasKnight && (hasAssassin || hasSorcerer)) active.push(TEAM_SYNERGY_BONUSES[2]);
  if (hasCleric && hasSorcerer) active.push(TEAM_SYNERGY_BONUSES[3]);
  if (hasKnight && hasCleric && hasAssassin && hasSorcerer) active.push(TEAM_SYNERGY_BONUSES[4]);
  return active;
}

export function getMissingRoleSuggestions(roles: CoopRoleId[]): string[] {
  const set = new Set<CoopRoleId>(roles);
  const tips: string[] = [];
  if (!set.has('knight') && !set.has('swordsman')) {
    tips.push('Add a Knight to hold boss Taunt and intercept AoE bursts.');
  }
  if (!set.has('cleric')) {
    tips.push('Add a Cleric for party heals, cleanses, and fallen-ally Revive.');
  }
  if (!set.has('assassin')) {
    tips.push('Add an Assassin for Armor Break, Marked, and fast Stagger breaks.');
  }
  if (!set.has('sorcerer') && !set.has('mage')) {
    tips.push('Add a Sorcerer for Resonance Detonations and top burst DPS.');
  }
  return tips;
}

export interface CoopEnemyUnitTemplate {
  name: string;
  tier: CoopEnemyTier;
  archetype: CoopEnemyArchetype;
  element: CoopElement;
  hpRatio: number;
  atkRatio: number;
  defRatio: number;
  armorRatio?: number;
  shieldRatio?: number;
  shieldElement?: CoopElement;
  attackIntervalSec?: number;
  isBossUnit?: boolean;
}

export interface CoopWaveDef {
  waveNumber: number;
  label: string;
  enemies: CoopEnemyUnitTemplate[];
}

export interface CoopRewardsPayload {
  gold: number;
  skillEssence: number;
  starShards: number;
  astralOre: number;
  lockstones?: number;
  abyssalPrisms?: number;
  gemDrops?: number;
  gearDungeonId?: 'sun_pyramid' | 'jade_fault_sanctum' | 'obsidian_sunforge_core';
  bossId?: CoopBossId;
  difficulty?: CoopDifficulty;
  partySize?: number;
}

export interface CoopBossDef {
  id: CoopBossId;
  category: 'gear_dungeon' | 'abyssal_maw';
  gearDungeonId?: 'sun_pyramid' | 'jade_fault_sanctum' | 'obsidian_sunforge_core';
  supportedDifficulties?: CoopDifficulty[];
  nyxorFormCode?: 'Base Form' | 'Evo 1' | 'Evo 2';
  name: string;
  title: string;
  regionLabel: string;
  element: CoopElement;
  archetype: CoopEnemyArchetype;
  tier: CoopEnemyTier;
  biome: CoopBiome;
  sceneTheme: CoopSceneTheme;
  chaosRiftOverlay: boolean;
  level: number;
  recommendedCp: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  attackIntervalSec: number;
  enrageSec: number;
  stunCheck?: {
    title: string;
    countdownSec: number;
    baseStun: number;
    cooldownSec: number;
  };
  waves: CoopWaveDef[];
  rewards: CoopRewardsPayload;
}

export const COOP_BOSSES: CoopBossDef[] = [
  {
    id: 'coop_sun_pyramid',
    category: 'gear_dungeon',
    gearDungeonId: 'sun_pyramid',
    supportedDifficulties: ['normal', 'hard'],
    name: 'Pharaoh-Golem Khepri',
    title: 'Great Sun-Stone Pyramid',
    regionLabel: 'Terravora · Gear Dungeon I',
    element: 'Earth',
    archetype: 'golem',
    tier: 'boss',
    biome: 'ruins',
    sceneTheme: 'terravora_petra',
    chaosRiftOverlay: false,
    level: 38,
    recommendedCp: 80000,
    baseHp: 215000,
    baseAtk: 7800,
    baseDef: 5200,
    attackIntervalSec: 3.1,
    enrageSec: 185,
    waves: [
      {
        waveNumber: 1,
        label: 'Pyramid Causeway',
        enemies: [
          { name: 'Terracotta Halberdier', tier: 'elite', archetype: 'sentinel', element: 'Earth', hpRatio: 0.28, atkRatio: 0.56, defRatio: 0.65, armorRatio: 0.16, attackIntervalSec: 3.1 },
          { name: 'Void-Seam Spellblade', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.24, atkRatio: 0.62, defRatio: 0.55, attackIntervalSec: 2.9 },
          { name: 'Void-Dust Stalker', tier: 'regular', archetype: 'beast', element: 'Earth', hpRatio: 0.17, atkRatio: 0.45, defRatio: 0.4, attackIntervalSec: 2.6 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Sun-Stone Sanctuary',
        enemies: [
          { name: 'Pharaoh-Golem Khepri', tier: 'boss', archetype: 'golem', element: 'Earth', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, armorRatio: 0.24, isBossUnit: true },
          { name: 'Void-Seam Spellblade', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.26, atkRatio: 0.58, defRatio: 0.58, attackIntervalSec: 3.2 },
        ],
      },
    ],
    rewards: {
      gold: 7800,
      skillEssence: 290,
      starShards: 18,
      astralOre: 6,
      lockstones: 1,
      gearDungeonId: 'sun_pyramid',
    },
  },
  {
    id: 'coop_jade_fault',
    category: 'gear_dungeon',
    gearDungeonId: 'jade_fault_sanctum',
    supportedDifficulties: ['normal', 'hard'],
    name: 'Archon Karyx',
    title: 'Jade Fault Sanctum',
    regionLabel: 'Terravora · Gear Dungeon II',
    element: 'Void',
    archetype: 'cenotaph',
    tier: 'boss',
    biome: 'shrine',
    sceneTheme: 'terravora_ziggurat',
    chaosRiftOverlay: false,
    level: 55,
    recommendedCp: 205000,
    baseHp: 780000,
    baseAtk: 19500,
    baseDef: 16500,
    attackIntervalSec: 2.95,
    enrageSec: 195,
    waves: [
      {
        waveNumber: 1,
        label: 'Emerald Geode Chasm',
        enemies: [
          { name: 'Jade-Plate Enforcer', tier: 'elite', archetype: 'sentinel', element: 'Earth', hpRatio: 0.28, atkRatio: 0.58, defRatio: 0.72, armorRatio: 0.18, attackIntervalSec: 3.0 },
          { name: 'Obsidian Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.26, atkRatio: 0.64, defRatio: 0.65, shieldRatio: 0.18, shieldElement: 'Void', attackIntervalSec: 3.1 },
          { name: 'Rift-Fissure Acolyte', tier: 'regular', archetype: 'beast', element: 'Void', hpRatio: 0.18, atkRatio: 0.48, defRatio: 0.42, attackIntervalSec: 2.5 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Tectonic Echo Altar',
        enemies: [
          { name: 'Archon Karyx', tier: 'boss', archetype: 'cenotaph', element: 'Void', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, shieldRatio: 0.22, shieldElement: 'Void', isBossUnit: true },
          { name: 'Obsidian Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Earth', hpRatio: 0.27, atkRatio: 0.6, defRatio: 0.68, attackIntervalSec: 3.1 },
        ],
      },
    ],
    rewards: {
      gold: 13500,
      skillEssence: 460,
      starShards: 28,
      astralOre: 12,
      lockstones: 2,
      gearDungeonId: 'jade_fault_sanctum',
    },
  },
  {
    id: 'coop_sunforge_core',
    category: 'gear_dungeon',
    gearDungeonId: 'obsidian_sunforge_core',
    supportedDifficulties: ['normal', 'hard', 'insane'],
    name: 'Sun-Colossus Solkar',
    title: 'Obsidian Sunforge Core',
    regionLabel: 'Terravora · Gear Dungeon III',
    element: 'Ash',
    archetype: 'general',
    tier: 'boss',
    biome: 'ruins',
    sceneTheme: 'terravora_petra',
    chaosRiftOverlay: true,
    level: 68,
    recommendedCp: 315000,
    baseHp: 1450000,
    baseAtk: 31000,
    baseDef: 28500,
    attackIntervalSec: 2.8,
    enrageSec: 210,
    waves: [
      {
        waveNumber: 1,
        label: 'Caldera Basalt Gate',
        enemies: [
          { name: 'Smelter Forgemaster', tier: 'elite', archetype: 'sentinel', element: 'Ash', hpRatio: 0.26, atkRatio: 0.56, defRatio: 0.68, armorRatio: 0.16, attackIntervalSec: 2.9 },
          { name: 'Slag-Cinder Raider', tier: 'regular', archetype: 'beast', element: 'Ash', hpRatio: 0.18, atkRatio: 0.48, defRatio: 0.45, attackIntervalSec: 2.5 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Crucible Approach',
        enemies: [
          { name: 'Sunforge Archon', tier: 'miniboss', archetype: 'siege', element: 'Ash', hpRatio: 0.42, atkRatio: 0.76, defRatio: 0.8, armorRatio: 0.2, isBossUnit: true, attackIntervalSec: 2.9 },
          { name: 'Obsidian Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.25, atkRatio: 0.6, defRatio: 0.65, attackIntervalSec: 3.0 },
        ],
      },
      {
        waveNumber: 3,
        label: 'Obsidian Crucible Throne',
        enemies: [
          { name: 'Sun-Colossus Solkar', tier: 'boss', archetype: 'general', element: 'Ash', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, armorRatio: 0.25, shieldRatio: 0.18, shieldElement: 'Fire', isBossUnit: true },
          { name: 'Obsidian Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.26, atkRatio: 0.62, defRatio: 0.66, attackIntervalSec: 3.1 },
        ],
      },
    ],
    rewards: {
      gold: 19500,
      skillEssence: 680,
      starShards: 42,
      astralOre: 18,
      lockstones: 3,
      gearDungeonId: 'obsidian_sunforge_core',
    },
  },
  {
    id: 'coop_nyxor_base',
    category: 'abyssal_maw',
    nyxorFormCode: 'Base Form',
    name: 'Nyxor (Base Form)',
    title: 'Weaver of the Abyssal Veil',
    regionLabel: 'Abyssal Maw · Base Form',
    element: 'Chaos',
    archetype: 'harbinger',
    tier: 'overlord',
    biome: 'spire',
    sceneTheme: 'chaos_spire',
    chaosRiftOverlay: true,
    level: 78,
    recommendedCp: 750000,
    baseHp: 3100000,
    baseAtk: 56000,
    baseDef: 44000,
    attackIntervalSec: 2.7,
    enrageSec: 225,
    stunCheck: {
      title: 'ABYSSAL ERASURE',
      countdownSec: 9.5,
      baseStun: 100,
      cooldownSec: 12.0,
    },
    waves: [
      {
        waveNumber: 1,
        label: 'Abyssal Maw Surface',
        enemies: [
          { name: 'Veilbound Vanguard', tier: 'miniboss', archetype: 'harbinger', element: 'Void', hpRatio: 0.34, atkRatio: 0.68, defRatio: 0.72, isBossUnit: true, attackIntervalSec: 2.9 },
          { name: 'Abyssal Rift-Wraith', tier: 'elite', archetype: 'cenotaph', element: 'Chaos', hpRatio: 0.22, atkRatio: 0.56, defRatio: 0.58, attackIntervalSec: 2.8 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Veil Breach · Base Form',
        enemies: [
          { name: 'Nyxor (Base Form)', tier: 'overlord', archetype: 'harbinger', element: 'Chaos', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, shieldRatio: 0.25, shieldElement: 'Light', isBossUnit: true },
        ],
      },
    ],
    rewards: {
      gold: 26000,
      skillEssence: 900,
      starShards: 55,
      astralOre: 24,
      abyssalPrisms: 4,
      gemDrops: 1,
    },
  },
  {
    id: 'coop_nyxor_evo1',
    category: 'abyssal_maw',
    nyxorFormCode: 'Evo 1',
    name: 'Nyxor (Evo 1)',
    title: 'Sovereign of the Fracture',
    regionLabel: 'Abyssal Maw · Evo 1',
    element: 'Chaos',
    archetype: 'harbinger',
    tier: 'overlord',
    biome: 'spire',
    sceneTheme: 'chaos_spire',
    chaosRiftOverlay: true,
    level: 90,
    recommendedCp: 875000,
    baseHp: 4250000,
    baseAtk: 68000,
    baseDef: 50000,
    attackIntervalSec: 2.55,
    enrageSec: 235,
    stunCheck: {
      title: 'VEIL ANNIHILATION',
      countdownSec: 8.8,
      baseStun: 115,
      cooldownSec: 10.5,
    },
    waves: [
      {
        waveNumber: 1,
        label: 'Crimson Fracture Line',
        enemies: [
          { name: 'Fracture Harbinger', tier: 'miniboss', archetype: 'harbinger', element: 'Chaos', hpRatio: 0.32, atkRatio: 0.7, defRatio: 0.74, isBossUnit: true, attackIntervalSec: 2.8 },
          { name: 'Obsidian Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.22, atkRatio: 0.58, defRatio: 0.62, attackIntervalSec: 2.8 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Crimson Fracture · Evo 1',
        enemies: [
          { name: 'Nyxor (Evo 1)', tier: 'overlord', archetype: 'harbinger', element: 'Chaos', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, armorRatio: 0.2, shieldRatio: 0.28, shieldElement: 'Light', isBossUnit: true },
        ],
      },
    ],
    rewards: {
      gold: 34000,
      skillEssence: 1150,
      starShards: 70,
      astralOre: 32,
      abyssalPrisms: 6,
      gemDrops: 2,
    },
  },
  {
    id: 'coop_nyxor_evo2',
    category: 'abyssal_maw',
    nyxorFormCode: 'Evo 2',
    name: 'Nyxor (Evo 2)',
    title: 'Apex of the Abyssal Veil',
    regionLabel: 'Abyssal Maw · Evo 2',
    element: 'Chaos',
    archetype: 'harbinger',
    tier: 'overlord',
    biome: 'spire',
    sceneTheme: 'chaos_spire',
    chaosRiftOverlay: true,
    level: 100,
    recommendedCp: 1000000,
    baseHp: 5600000,
    baseAtk: 82000,
    baseDef: 56000,
    attackIntervalSec: 2.4,
    enrageSec: 250,
    stunCheck: {
      title: 'COSMIC OBLITERATION',
      countdownSec: 8.0,
      baseStun: 130,
      cooldownSec: 9.5,
    },
    waves: [
      {
        waveNumber: 1,
        label: 'Light-Realm Threshold',
        enemies: [
          { name: 'Eclipse Vanguard', tier: 'miniboss', archetype: 'harbinger', element: 'Chaos', hpRatio: 0.34, atkRatio: 0.72, defRatio: 0.78, armorRatio: 0.18, isBossUnit: true, attackIntervalSec: 2.7 },
          { name: 'Abyssal Rift-Cenotaph', tier: 'elite', archetype: 'cenotaph', element: 'Void', hpRatio: 0.24, atkRatio: 0.6, defRatio: 0.66, attackIntervalSec: 2.8 },
          { name: 'Veil-Seam Enforcer', tier: 'elite', archetype: 'sentinel', element: 'Chaos', hpRatio: 0.21, atkRatio: 0.56, defRatio: 0.62, attackIntervalSec: 2.9 },
        ],
      },
      {
        waveNumber: 2,
        label: 'Chaos Zenith · Evo 2',
        enemies: [
          { name: 'Nyxor (Evo 2)', tier: 'overlord', archetype: 'harbinger', element: 'Chaos', hpRatio: 1.0, atkRatio: 1.0, defRatio: 1.0, armorRatio: 0.24, shieldRatio: 0.32, shieldElement: 'Light', isBossUnit: true },
        ],
      },
    ],
    rewards: {
      gold: 46000,
      skillEssence: 1500,
      starShards: 95,
      astralOre: 44,
      abyssalPrisms: 9,
      gemDrops: 3,
    },
  },
];

export const COOP_BOSS_MAP: Record<CoopBossId, CoopBossDef> = {
  coop_sun_pyramid: COOP_BOSSES[0],
  coop_jade_fault: COOP_BOSSES[1],
  coop_sunforge_core: COOP_BOSSES[2],
  coop_nyxor_base: COOP_BOSSES[3],
  coop_nyxor_evo1: COOP_BOSSES[4],
  coop_nyxor_evo2: COOP_BOSSES[5],
};

export const LEGACY_COOP_BOSS_MAP: Record<string, CoopBossId> = {
  pelagos_valkor: 'coop_sun_pyramid',
  terravora_bramok: 'coop_jade_fault',
  terravora_abyssal: 'coop_sunforge_core',
};

export const COOP_PARTY_MULTIPLIERS: Record<
  1 | 2 | 3 | 4,
  { hp: number; atk: number; def: number; stun: number; loot: number }
> = {
  1: { hp: 1.0, atk: 1.0, def: 1.0, stun: 1.0, loot: 1.0 },
  2: { hp: 1.85, atk: 1.12, def: 1.06, stun: 1.7, loot: 1.15 },
  3: { hp: 2.65, atk: 1.22, def: 1.12, stun: 2.3, loot: 1.25 },
  4: { hp: 3.45, atk: 1.32, def: 1.18, stun: 2.9, loot: 1.35 },
};

const DUNGEON_COOP_DIFFICULTY_PROFILES: Partial<
  Record<
    CoopBossId,
    Record<
      CoopDifficulty,
      {
        label: string;
        level: number;
        recommendedCp: number;
        hpMult: number;
        atkMult: number;
        defMult: number;
        lootMult: number;
      }
    >
  >
> = {
  coop_sun_pyramid: {
    normal: { label: 'Normal', level: 38, recommendedCp: 80000, hpMult: 1.0, atkMult: 1.0, defMult: 1.0, lootMult: 1.0 },
    hard: { label: 'Hard', level: 48, recommendedCp: 135000, hpMult: 1.48, atkMult: 1.32, defMult: 1.24, lootMult: 1.35 },
    insane: { label: 'Hard', level: 48, recommendedCp: 135000, hpMult: 1.48, atkMult: 1.32, defMult: 1.24, lootMult: 1.35 },
  },
  coop_jade_fault: {
    normal: { label: 'Normal', level: 55, recommendedCp: 205000, hpMult: 1.0, atkMult: 1.0, defMult: 1.0, lootMult: 1.0 },
    hard: { label: 'Hard', level: 64, recommendedCp: 260000, hpMult: 1.44, atkMult: 1.28, defMult: 1.22, lootMult: 1.35 },
    insane: { label: 'Hard', level: 64, recommendedCp: 260000, hpMult: 1.44, atkMult: 1.28, defMult: 1.22, lootMult: 1.35 },
  },
  coop_sunforge_core: {
    normal: { label: 'Normal', level: 68, recommendedCp: 315000, hpMult: 1.0, atkMult: 1.0, defMult: 1.0, lootMult: 1.0 },
    hard: { label: 'Hard', level: 72, recommendedCp: 370000, hpMult: 1.38, atkMult: 1.24, defMult: 1.2, lootMult: 1.35 },
    insane: { label: 'Insane', level: 75, recommendedCp: 450000, hpMult: 1.92, atkMult: 1.5, defMult: 1.38, lootMult: 1.75 },
  },
};

export function resolveCoopDifficulty(boss: CoopBossDef, raw?: unknown): CoopDifficulty {
  if (boss.category !== 'gear_dungeon') return 'normal';
  const supported = boss.supportedDifficulties ?? ['normal'];
  if (raw === 'insane' && supported.includes('insane')) return 'insane';
  if ((raw === 'hard' || raw === 'insane') && supported.includes('hard')) return 'hard';
  return 'normal';
}

export function getCoopDifficultyScaling(boss: CoopBossDef, rawDifficulty: CoopDifficulty = 'normal') {
  const diff = resolveCoopDifficulty(boss, rawDifficulty);
  const preset = DUNGEON_COOP_DIFFICULTY_PROFILES[boss.id]?.[diff];
  if (preset) {
    return {
      difficulty: diff,
      ...preset,
    };
  }
  return {
    difficulty: diff,
    label: boss.nyxorFormCode ?? 'Normal',
    level: boss.level,
    recommendedCp: boss.recommendedCp,
    hpMult: 1.0,
    atkMult: 1.0,
    defMult: 1.0,
    lootMult: 1.0,
  };
}

export function getCoopPartyMultiplier(partySize: number) {
  const clamped = Math.max(1, Math.min(4, Math.round(partySize))) as 1 | 2 | 3 | 4;
  return COOP_PARTY_MULTIPLIERS[clamped];
}

export function getScaledBossHp(
  boss: CoopBossDef,
  partySize: number,
  difficulty: CoopDifficulty = 'normal'
): number {
  const diffScale = getCoopDifficultyScaling(boss, difficulty);
  return Math.round(boss.baseHp * getCoopPartyMultiplier(partySize).hp * diffScale.hpMult);
}

export function getScaledBossAtk(
  boss: CoopBossDef,
  partySize: number,
  difficulty: CoopDifficulty = 'normal'
): number {
  const diffScale = getCoopDifficultyScaling(boss, difficulty);
  return Math.round(boss.baseAtk * getCoopPartyMultiplier(partySize).atk * diffScale.atkMult);
}

export function getScaledBossDef(
  boss: CoopBossDef,
  partySize: number,
  difficulty: CoopDifficulty = 'normal'
): number {
  const diffScale = getCoopDifficultyScaling(boss, difficulty);
  return Math.round(boss.baseDef * getCoopPartyMultiplier(partySize).def * diffScale.defMult);
}

export function getScaledBossStun(boss: CoopBossDef, partySize: number): number {
  const base = boss.stunCheck?.baseStun ?? 100;
  return Math.round(base * getCoopPartyMultiplier(partySize).stun);
}

export function getScaledCoopRewards(
  boss: CoopBossDef,
  partySize: number,
  difficulty: CoopDifficulty = 'normal'
): CoopRewardsPayload {
  const diffScale = getCoopDifficultyScaling(boss, difficulty);
  const mult = getCoopPartyMultiplier(partySize).loot * diffScale.lootMult;
  const clampedSize = Math.max(1, Math.min(4, Math.round(partySize)));
  const bonusLockstones = diffScale.difficulty === 'insane' ? 2 : diffScale.difficulty === 'hard' ? 1 : 0;
  return {
    gold: Math.round(boss.rewards.gold * mult),
    skillEssence: Math.round(boss.rewards.skillEssence * mult),
    starShards: Math.round(boss.rewards.starShards * mult),
    astralOre: Math.round(boss.rewards.astralOre * mult),
    lockstones: boss.rewards.lockstones
      ? Math.max(
          boss.rewards.lockstones,
          Math.round(boss.rewards.lockstones * (clampedSize >= 3 ? 1.5 : 1)) + bonusLockstones
        )
      : undefined,
    abyssalPrisms: boss.rewards.abyssalPrisms
      ? Math.round(boss.rewards.abyssalPrisms * mult)
      : undefined,
    gemDrops: boss.rewards.gemDrops
      ? boss.rewards.gemDrops + (clampedSize >= 3 ? 1 : 0)
      : undefined,
    gearDungeonId: boss.gearDungeonId,
    bossId: boss.id,
    difficulty: diffScale.difficulty,
    partySize: clampedSize,
  };
}

export interface CoopSkillDebuff {
  id: 'armor_break' | 'marked' | 'chained' | 'weaken' | 'burn' | 'poison' | 'frozen';
  value: number;
  durationSec: number;
  chance: number;
}

export interface CoopSkillBuff {
  id: 'aegis' | 'thorns' | 'frenzy' | 'regen';
  value: number;
  durationSec: number;
}

export interface CoopSkillSpec {
  id: string;
  name: string;
  element: CoopElement;
  isUltimate: boolean;
  cooldownSec: number;
  atkPercent: number;
  flatAtk: number;
  hits: number;
  bonusFromDefPct?: number;
  bonusVsStaggeredPct?: number;
  shieldPercent?: number;
  healPercent?: number;
  cleanseCount?: number;
  lightGain?: number;
  bonusCdrSec?: number;
  debuff?: CoopSkillDebuff;
  selfBuff?: CoopSkillBuff;
  stagger: number;
  threatMult?: number;
  tauntSec?: number;
  interceptSec?: number;
  partyHeal?: boolean;
  partyCleanse?: boolean;
  partyRegen?: boolean;
  partyLightGain?: number;
  reviveAlly?: boolean;
}

const s = (spec: CoopSkillSpec): CoopSkillSpec => spec;

export const COOP_SKILL_SPECS: CoopSkillSpec[] = [
  // Base Swordsman
  s({ id: 'sw_earth_cleave', name: 'Bastion Cleave', element: 'Earth', isUltimate: false, cooldownSec: 8, atkPercent: 122, flatAtk: 64, hits: 2, debuff: { id: 'armor_break', value: 20, durationSec: 6, chance: 0.6 }, stagger: 12, threatMult: 1.6, tauntSec: 3 }),
  s({ id: 'sw_fire_edge', name: 'Cinder Edge', element: 'Fire', isUltimate: false, cooldownSec: 4.5, atkPercent: 114, flatAtk: 54, hits: 2, debuff: { id: 'burn', value: 4, durationSec: 6, chance: 0.45 }, stagger: 8 }),
  s({ id: 'sw_water_surge', name: 'Tidecutter', element: 'Water', isUltimate: false, cooldownSec: 5.5, atkPercent: 112, flatAtk: 50, hits: 2, stagger: 9 }),
  s({ id: 'sw_air_flurry', name: 'Gale Flurry', element: 'Air', isUltimate: false, cooldownSec: 6.5, atkPercent: 122, flatAtk: 56, hits: 3, stagger: 10 }),

  // Knight (Tank / Aggro / Intercept / Capped Shield)
  s({ id: 'sw_knight_chains', name: 'Bastion Chains', element: 'Earth', isUltimate: false, cooldownSec: 9, atkPercent: 72, flatAtk: 34, hits: 2, debuff: { id: 'chained', value: 16, durationSec: 6, chance: 0.95 }, selfBuff: { id: 'aegis', value: 12, durationSec: 5.5 }, stagger: 14, threatMult: 2.8, tauntSec: 4.5, interceptSec: 4 }),
  s({ id: 'sw_knight_phalanx', name: 'Iron Phalanx', element: 'Light', isUltimate: false, cooldownSec: 7.5, atkPercent: 76, flatAtk: 36, hits: 2, selfBuff: { id: 'thorns', value: 14, durationSec: 6 }, stagger: 11, threatMult: 2.4, interceptSec: 4.5 }),
  s({ id: 'sw_kn_shield_bash', name: 'Seismic Shield Bash', element: 'Earth', isUltimate: false, cooldownSec: 6, atkPercent: 80, flatAtk: 38, hits: 2, shieldPercent: 8, debuff: { id: 'weaken', value: 18, durationSec: 6, chance: 0.9 }, stagger: 16, threatMult: 2.6, tauntSec: 3.5 }),
  s({ id: 'sw_kn_fault_cleave', name: 'Faultline Cleave', element: 'Earth', isUltimate: false, cooldownSec: 6.5, atkPercent: 86, flatAtk: 40, hits: 2, debuff: { id: 'armor_break', value: 20, durationSec: 6, chance: 0.85 }, stagger: 12, threatMult: 2.0 }),
  s({ id: 'sw_kn_vanguard_thrust', name: 'Bastion Lance', element: 'Light', isUltimate: false, cooldownSec: 7, atkPercent: 78, flatAtk: 38, hits: 2, bonusFromDefPct: 26, stagger: 12, threatMult: 2.4, tauntSec: 3 }),
  s({ id: 'sw_kn_retribution', name: 'Sun-Oath Counter', element: 'Fire', isUltimate: false, cooldownSec: 8, atkPercent: 84, flatAtk: 40, hits: 3, selfBuff: { id: 'thorns', value: 18, durationSec: 6 }, stagger: 11, threatMult: 2.2 }),
  s({ id: 'sw_kn_bastion_wall', name: 'Bulwark of Stone', element: 'Earth', isUltimate: false, cooldownSec: 10.5, atkPercent: 0, flatAtk: 0, hits: 0, shieldPercent: 26, cleanseCount: 1, selfBuff: { id: 'aegis', value: 16, durationSec: 6 }, stagger: 0, threatMult: 3.0, tauntSec: 5, interceptSec: 6 }),
  s({ id: 'sw_kn_war_banner', name: "Warlord's Standard", element: 'Light', isUltimate: false, cooldownSec: 11.5, atkPercent: 0, flatAtk: 0, hits: 0, shieldPercent: 18, lightGain: 15, selfBuff: { id: 'aegis', value: 12, durationSec: 6 }, stagger: 0, threatMult: 2.6, interceptSec: 5.5, partyLightGain: 10 }),
  s({ id: 'sw_knight_ult', name: 'Citadel Unbroken', element: 'Light', isUltimate: true, cooldownSec: 17, atkPercent: 112, flatAtk: 56, hits: 3, shieldPercent: 22, bonusFromDefPct: 32, selfBuff: { id: 'aegis', value: 14, durationSec: 6.5 }, stagger: 24, threatMult: 3.5, tauntSec: 6, interceptSec: 7 }),

  // Assassin (Striker / Debuff / Stagger Enabler)
  s({ id: 'sw_assassin_chains', name: 'Shadow Shackles', element: 'Air', isUltimate: false, cooldownSec: 7.5, atkPercent: 112, flatAtk: 52, hits: 3, debuff: { id: 'armor_break', value: 22, durationSec: 7, chance: 0.9 }, stagger: 18, threatMult: 0.85 }),
  s({ id: 'sw_assassin_blink', name: 'Nightstep Sever', element: 'Fire', isUltimate: false, cooldownSec: 6, atkPercent: 122, flatAtk: 58, hits: 4, debuff: { id: 'marked', value: 20, durationSec: 7, chance: 0.85 }, stagger: 15, threatMult: 0.85 }),
  s({ id: 'sw_as_twin_fang', name: 'Twin Viper Fang', element: 'Air', isUltimate: false, cooldownSec: 4.5, atkPercent: 124, flatAtk: 58, hits: 4, debuff: { id: 'poison', value: 5, durationSec: 6, chance: 0.85 }, stagger: 14, threatMult: 0.85 }),
  s({ id: 'sw_as_artery_slice', name: 'Rift Artery Slice', element: 'Fire', isUltimate: false, cooldownSec: 5.5, atkPercent: 128, flatAtk: 60, hits: 3, debuff: { id: 'armor_break', value: 24, durationSec: 7, chance: 0.9 }, stagger: 16, threatMult: 0.85 }),
  s({ id: 'sw_as_gorge_step', name: 'Canyon Gale Step', element: 'Air', isUltimate: false, cooldownSec: 7, atkPercent: 132, flatAtk: 62, hits: 3, selfBuff: { id: 'frenzy', value: 22, durationSec: 6 }, stagger: 14, threatMult: 0.85 }),
  s({ id: 'sw_as_guillotine', name: 'Fault Guillotine', element: 'Earth', isUltimate: false, cooldownSec: 8.5, atkPercent: 146, flatAtk: 68, hits: 2, bonusVsStaggeredPct: 40, debuff: { id: 'marked', value: 24, durationSec: 7, chance: 0.85 }, stagger: 20, threatMult: 0.9 }),
  s({ id: 'sw_as_smoke_veil', name: 'Ashveil Mirage', element: 'Air', isUltimate: false, cooldownSec: 9, atkPercent: 0, flatAtk: 0, hits: 0, cleanseCount: 1, lightGain: 12, bonusCdrSec: 1, selfBuff: { id: 'frenzy', value: 20, durationSec: 6 }, stagger: 0, threatMult: 0.4 }),
  s({ id: 'sw_as_blood_frenzy', name: 'Crimson Adrenaline', element: 'Fire', isUltimate: false, cooldownSec: 10, atkPercent: 0, flatAtk: 0, hits: 0, lightGain: 15, bonusCdrSec: 1, selfBuff: { id: 'frenzy', value: 28, durationSec: 6 }, stagger: 0, threatMult: 0.5 }),
  s({ id: 'sw_assassin_ult', name: 'Phantom Eclipse', element: 'Fire', isUltimate: true, cooldownSec: 15.5, atkPercent: 176, flatAtk: 88, hits: 5, bonusVsStaggeredPct: 45, debuff: { id: 'marked', value: 26, durationSec: 8, chance: 1 }, stagger: 30, threatMult: 0.95 }),

  // Swordsman Main & Canyon Ultimates
  s({ id: 'sw_light_ult', name: 'Dawnbreaker', element: 'Light', isUltimate: true, cooldownSec: 14, atkPercent: 168, flatAtk: 86, hits: 3, stagger: 22 }),
  s({ id: 'sw_act2_ult', name: 'Tectonic Sovereign', element: 'Earth', isUltimate: true, cooldownSec: 16.5, atkPercent: 162, flatAtk: 80, hits: 4, debuff: { id: 'armor_break', value: 26, durationSec: 7, chance: 1 }, stagger: 26 }),

  // Base Mage
  s({ id: 'mg_earth_spire', name: 'Monolith Spire', element: 'Earth', isUltimate: false, cooldownSec: 6, atkPercent: 116, flatAtk: 60, hits: 2, stagger: 10 }),
  s({ id: 'mg_fire_orb', name: 'Solar Pyre', element: 'Fire', isUltimate: false, cooldownSec: 4.5, atkPercent: 110, flatAtk: 52, hits: 1, debuff: { id: 'burn', value: 4, durationSec: 6, chance: 0.45 }, stagger: 7 }),
  s({ id: 'mg_water_lance', name: 'Glacial Lance', element: 'Water', isUltimate: false, cooldownSec: 8.5, atkPercent: 104, flatAtk: 48, hits: 2, debuff: { id: 'frozen', value: 1, durationSec: 3, chance: 0.42 }, stagger: 12 }),
  s({ id: 'mg_air_vortex', name: 'Tempest Vortex', element: 'Air', isUltimate: false, cooldownSec: 7, atkPercent: 122, flatAtk: 56, hits: 3, stagger: 9 }),

  // Cleric (Party Heal / Cleanse / Regen / Light Fuel / Revive)
  s({ id: 'mg_cleric_sanctuary', name: 'Radiant Sanctuary', element: 'Light', isUltimate: false, cooldownSec: 9, atkPercent: 64, flatAtk: 30, hits: 2, healPercent: 9, selfBuff: { id: 'regen', value: 3, durationSec: 6 }, stagger: 8, threatMult: 0.7, partyHeal: true, partyRegen: true }),
  s({ id: 'mg_cleric_chains', name: 'Penance Chains', element: 'Earth', isUltimate: false, cooldownSec: 7, atkPercent: 70, flatAtk: 32, hits: 2, debuff: { id: 'chained', value: 16, durationSec: 6, chance: 0.95 }, stagger: 11, threatMult: 0.75 }),
  s({ id: 'mg_cl_searing_hymn', name: 'Searing Hymn', element: 'Light', isUltimate: false, cooldownSec: 5, atkPercent: 74, flatAtk: 34, hits: 2, debuff: { id: 'burn', value: 4, durationSec: 6, chance: 0.8 }, stagger: 8, threatMult: 0.75 }),
  s({ id: 'mg_cl_judgement_mace', name: 'Solar Judgement', element: 'Earth', isUltimate: false, cooldownSec: 6.5, atkPercent: 76, flatAtk: 36, hits: 2, debuff: { id: 'weaken', value: 22, durationSec: 6, chance: 0.9 }, stagger: 10, threatMult: 0.75 }),
  s({ id: 'mg_cl_radiant_lance', name: 'Dawnlight Lance', element: 'Light', isUltimate: false, cooldownSec: 8.5, atkPercent: 78, flatAtk: 36, hits: 2, healPercent: 6, lightGain: 12, selfBuff: { id: 'frenzy', value: 16, durationSec: 6 }, stagger: 9, threatMult: 0.75, partyHeal: true, partyLightGain: 8 }),
  s({ id: 'mg_cl_sunfire_purge', name: 'Sunfire Absolution', element: 'Fire', isUltimate: false, cooldownSec: 7.5, atkPercent: 72, flatAtk: 34, hits: 2, cleanseCount: 1, debuff: { id: 'armor_break', value: 20, durationSec: 6, chance: 0.85 }, stagger: 9, threatMult: 0.75, partyCleanse: true }),
  s({ id: 'mg_cl_dawn_aegis', name: 'Benediction of Dawn', element: 'Light', isUltimate: false, cooldownSec: 10.5, atkPercent: 0, flatAtk: 0, hits: 0, healPercent: 14, cleanseCount: 2, selfBuff: { id: 'aegis', value: 18, durationSec: 6 }, stagger: 0, threatMult: 0.6, partyHeal: true, partyCleanse: true }),
  s({ id: 'mg_cl_sanctified_prayer', name: 'Sanctified Choir', element: 'Water', isUltimate: false, cooldownSec: 12, atkPercent: 0, flatAtk: 0, hits: 0, healPercent: 15, lightGain: 18, selfBuff: { id: 'regen', value: 4, durationSec: 8 }, stagger: 0, threatMult: 0.6, partyHeal: true, partyRegen: true, partyLightGain: 14 }),
  s({ id: 'mg_cleric_ult', name: 'Cathedral of Light', element: 'Light', isUltimate: true, cooldownSec: 18, atkPercent: 102, flatAtk: 50, hits: 3, healPercent: 20, cleanseCount: 2, selfBuff: { id: 'regen', value: 4, durationSec: 8 }, stagger: 16, threatMult: 0.7, partyHeal: true, partyCleanse: true, partyRegen: true, partyLightGain: 12, reviveAlly: true }),

  // Sorcerer (Pure Glass-Cannon Burst / Resonance Detonation)
  s({ id: 'mg_sorcerer_freeze', name: 'Permafrost Prison', element: 'Water', isUltimate: false, cooldownSec: 9.5, atkPercent: 132, flatAtk: 64, hits: 3, debuff: { id: 'frozen', value: 1, durationSec: 3, chance: 0.75 }, stagger: 14, threatMult: 0.9 }),
  s({ id: 'mg_sorcerer_meteor', name: 'Crimson Cataclysm', element: 'Fire', isUltimate: false, cooldownSec: 7.5, atkPercent: 144, flatAtk: 68, hits: 4, debuff: { id: 'burn', value: 5, durationSec: 6, chance: 0.85 }, stagger: 12, threatMult: 0.95 }),
  s({ id: 'mg_sr_magma_barrage', name: 'Magma Salvo', element: 'Fire', isUltimate: false, cooldownSec: 5.5, atkPercent: 148, flatAtk: 70, hits: 4, debuff: { id: 'burn', value: 6, durationSec: 6, chance: 0.85 }, stagger: 11, threatMult: 0.95 }),
  s({ id: 'mg_sr_shatterstorm', name: 'Glacial Shatterstorm', element: 'Water', isUltimate: false, cooldownSec: 8.5, atkPercent: 152, flatAtk: 72, hits: 3, debuff: { id: 'frozen', value: 1, durationSec: 3, chance: 0.65 }, stagger: 14, threatMult: 0.9 }),
  s({ id: 'mg_sr_tectonic_rupture', name: 'Tectonic Rupture', element: 'Earth', isUltimate: false, cooldownSec: 9, atkPercent: 162, flatAtk: 76, hits: 2, bonusVsStaggeredPct: 35, debuff: { id: 'armor_break', value: 26, durationSec: 6, chance: 0.9 }, stagger: 16, threatMult: 0.95 }),
  s({ id: 'mg_sr_void_bolt', name: 'Astral Gale Bolt', element: 'Air', isUltimate: false, cooldownSec: 5, atkPercent: 146, flatAtk: 68, hits: 3, debuff: { id: 'marked', value: 22, durationSec: 6, chance: 0.85 }, stagger: 10, threatMult: 0.9 }),
  s({ id: 'mg_sr_mana_ward', name: 'Arcane Prism Lance', element: 'Water', isUltimate: false, cooldownSec: 6.5, atkPercent: 150, flatAtk: 70, hits: 3, stagger: 10, threatMult: 0.95 }),
  s({ id: 'mg_sr_overcharge', name: 'Leyline Supernova', element: 'Fire', isUltimate: false, cooldownSec: 11, atkPercent: 172, flatAtk: 82, hits: 4, stagger: 14, threatMult: 1.0 }),
  s({ id: 'mg_sorcerer_ult', name: 'Sunforge Cataclysm', element: 'Fire', isUltimate: true, cooldownSec: 19, atkPercent: 204, flatAtk: 102, hits: 5, debuff: { id: 'burn', value: 7, durationSec: 6, chance: 1 }, stagger: 24, threatMult: 1.0 }),

  // Mage Main & Canyon Ultimates
  s({ id: 'mg_light_ult', name: 'Astral Nova', element: 'Light', isUltimate: true, cooldownSec: 14, atkPercent: 160, flatAtk: 82, hits: 3, stagger: 20 }),
  s({ id: 'mg_act2_ult', name: 'Astral Convergence', element: 'Earth', isUltimate: true, cooldownSec: 18, atkPercent: 164, flatAtk: 80, hits: 4, debuff: { id: 'weaken', value: 18, durationSec: 6, chance: 1 }, stagger: 24 }),
];

export const COOP_SKILL_MAP: Record<string, CoopSkillSpec> = Object.fromEntries(
  COOP_SKILL_SPECS.map((spec) => [spec.id, spec])
);

export const COOP_RARITY_MULT: Record<string, number> = {
  common: 1.0,
  uncommon: 1.06,
  rare: 1.12,
  epic: 1.19,
  legendary: 1.27,
  mythic: 1.35,
  ancient: 1.4,
  divine: 1.45,
  immortal: 1.48,
};

export function getCoopSkillMult(level: number, rarity: string, stars: number): number {
  const lv = Math.max(1, Math.min(60, Math.round(level)));
  const st = Math.max(0, Math.min(5, Math.round(stars)));
  const rarBase = COOP_RARITY_MULT[rarity] ?? 1.0;
  const ascMult = rarBase + st * 0.025;
  return 1 + (lv - 1) * 0.012 + (ascMult - 1);
}

export function getCoopShieldCapPct(role: CoopRoleId): number {
  if (role === 'knight') return 0.38;
  if (role === 'cleric' || role === 'assassin' || role === 'sorcerer') return 0;
  return 0.2;
}

export const COOP_SHIELD_DURATION_SEC = 5.5;
export const COOP_SHIELD_LOCK_RATIO = 0.85;
export const COOP_TAUNT_COOLDOWN_SEC = 10.0;
export const COOP_REVIVE_COOLDOWN_SEC = 24.0;
export const COOP_GUARD_COOLDOWN_SEC = 6.0;
export const COOP_GUARD_DURATION_SEC = 2.6;

export interface CoopHeroLoadoutPayload {
  clientId: string;
  uid?: string | null;
  displayName: string;
  heroClass: CoopHeroClass;
  heroGender: 'boy' | 'girl';
  ascendedClass: CoopAscensionId | null;
  outfitId: string;
  level: number;
  combatPower: number;
  stats: {
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
    critRate: number;
    critDmg: number;
    defPen: number;
    skillDmgBonus: number;
    dmgRed: number;
    lightGainBonus: number;
  };
  skills: Array<{ id: string; level: number; rarity: string; stars: number }>;
  ultimate: { id: string; level: number; rarity: string; stars: number };
}

export interface CoopActiveEffect {
  id: string;
  label: string;
  value: number;
  remainingSec: number;
  kind: 'buff' | 'debuff';
  color: string;
}

export interface CoopPlayerSnapshot {
  id: string;
  displayName: string;
  heroClass: CoopHeroClass;
  heroGender: 'boy' | 'girl';
  ascendedClass: CoopAscensionId | null;
  role: CoopRoleId;
  outfitId: string;
  level: number;
  combatPower: number;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  alive: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  shieldCap: number;
  shieldSec: number;
  lightGauge: number;
  threat: number;
  guardSec: number;
  guardCdSec: number;
  interceptSec: number;
  tauntCdSec: number;
  reviveCdSec: number;
  focusedEnemyUid: string | null;
  skillIds: string[];
  skillCds: number[];
  effects: CoopActiveEffect[];
  stats: {
    damageDealt: number;
    healingDone: number;
    damageBlocked: number;
    synergiesTriggered: number;
  };
}

export interface CoopBossTelegraph {
  kind: 'strike' | 'tank_buster' | 'seismic_slam' | 'corruption' | 'void_drain';
  label: string;
  targetPlayerId: string | null;
  targetName: string | null;
  remainingSec: number;
  totalSec: number;
}

export interface CoopRoomEnemySnapshot {
  uid: string;
  name: string;
  tier: CoopEnemyTier;
  archetype: CoopEnemyArchetype;
  element: CoopElement;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldElement?: CoopElement;
  armor: number;
  maxArmor: number;
  stagger: number;
  maxStagger: number;
  staggeredSec: number;
  tauntTargetId: string | null;
  tauntTargetName: string | null;
  tauntSec: number;
  telegraph: CoopBossTelegraph | null;
  effects: CoopActiveEffect[];
  isBossUnit: boolean;
}

export interface CoopBossSnapshot {
  id: CoopBossId;
  difficulty: CoopDifficulty;
  name: string;
  title: string;
  element: CoopElement;
  archetype: CoopEnemyArchetype;
  tier: CoopEnemyTier;
  level: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  armor: number;
  maxArmor: number;
  stagger: number;
  maxStagger: number;
  staggeredSec: number;
  tauntTargetId: string | null;
  tauntTargetName: string | null;
  tauntSec: number;
  enraged: boolean;
  enrageRemainingSec: number;
  telegraph: CoopBossTelegraph | null;
  effects: CoopActiveEffect[];
}

export interface CoopStunCheckState {
  active: boolean;
  title: string;
  remainingSec: number;
  maxSec: number;
  stunProgress: number;
  maxStun: number;
}

export interface CoopFxBurst {
  id: string;
  ts: number;
  sourceType: 'player' | 'enemy';
  sourceId: string;
  targetType: 'player' | 'enemy' | 'all';
  targetId?: string;
  text: string;
  kind: 'damage' | 'crit' | 'heal' | 'shield' | 'stagger' | 'stun_break' | 'insta_kill' | 'boss_hit';
  element: CoopElement;
  color: string;
  isUltimate?: boolean;
}

export interface CoopCombatEvent {
  id: string;
  text: string;
  kind: 'damage' | 'heal' | 'shield' | 'synergy' | 'status' | 'boss' | 'system';
  color: string;
  ts: number;
}

export interface CoopChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  role: CoopRoleId;
  text: string;
  ts: number;
}

export interface CoopPublicRoomSummary {
  code: string;
  hostName: string;
  bossId: CoopBossId;
  difficulty: CoopDifficulty;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'active' | 'victory' | 'defeat';
  roles: CoopRoleId[];
}

export interface CoopRoomSnapshot {
  code: string;
  hostId: string;
  isPublic: boolean;
  status: 'lobby' | 'active' | 'victory' | 'defeat';
  bossId: CoopBossId;
  difficulty: CoopDifficulty;
  waveIndex: number;
  totalWaves: number;
  waveLabel: string;
  elapsedSec: number;
  enrageRemainingSec: number;
  enraged: boolean;
  clearId: string | null;
  players: CoopPlayerSnapshot[];
  enemies: CoopRoomEnemySnapshot[];
  boss: CoopBossSnapshot | null;
  stunCheck: CoopStunCheckState | null;
  fxBursts: CoopFxBurst[];
  activeSynergies: TeamSynergyBonus[];
  recentEvents: CoopCombatEvent[];
  chat: CoopChatMessage[];
}

export type ClientToServerMessage =
  | { type: 'room:list' }
  | { type: 'room:create'; bossId: CoopBossId; difficulty?: CoopDifficulty; isPublic: boolean; player: CoopHeroLoadoutPayload }
  | { type: 'room:join'; roomCode: string; player: CoopHeroLoadoutPayload }
  | { type: 'room:leave' }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:setBoss'; bossId: CoopBossId; difficulty?: CoopDifficulty }
  | { type: 'room:setDifficulty'; difficulty: CoopDifficulty }
  | { type: 'room:start' }
  | { type: 'room:returnLobby' }
  | { type: 'room:chat'; text: string }
  | { type: 'combat:cast'; skillIndex: 0 | 1 | 2 | 3 }
  | { type: 'combat:target'; enemyUid: string }
  | { type: 'combat:guard' }
  | { type: 'combat:taunt' }
  | { type: 'combat:revive'; targetPlayerId: string };

export type ServerToClientMessage =
  | { type: 'room:list:update'; rooms: CoopPublicRoomSummary[] }
  | { type: 'room:state'; room: CoopRoomSnapshot }
  | { type: 'room:left' }
  | { type: 'room:chat:append'; message: CoopChatMessage }
  | { type: 'room:error'; message: string };
