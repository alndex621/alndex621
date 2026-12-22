export type AbilityKey = 'Z' | 'X' | 'C' | 'V' | 'F';
export type EquipmentSlot = 1 | 2 | 3 | 4; // 1: Fighting Style, 2: Fruit, 3: Sword, 4: Gun
export type SlotCategory = 'style' | 'fruit' | 'sword' | 'gun';

export type FruitId = 'ice' | 'dark' | 'flame' | 'light' | 'lightning' | 'kitsune' | 'pain';
export type StyleId =
  | 'godhuman'
  | 'superhuman'
  | 'electric_claw'
  | 'sanguine_art'
  | 'dark_step_v2'
  | 'sharkman_karate';
export type SwordId =
  | 'cursed_dual_katana'
  | 'true_triple_katana'
  | 'soul_cane'
  | 'midnight_blade'
  | 'buddy_sword';
export type GunId = 'skull_guitar' | 'kabucha' | 'venom_bow' | 'acidium_rifle';
export type RaceId = 'mink' | 'human';

export type VfxKind =
  | 'projectile'
  | 'beam'
  | 'aoe_burst'
  | 'slash'
  | 'dash_attack'
  | 'pillar'
  | 'flight'
  | 'vortex';

export interface AbilityDef {
  key: AbilityKey;
  name: string;
  description: string;
  cooldown: number; // seconds
  energyCost: number;
  damage: number;
  range: number;
  radius: number;
  color: string;
  accentColor: string;
  vfx: VfxKind;
  knockback?: number; // negative = vortex pull toward target/caster
  dashDistance?: number;
  duration?: number;
  multiHit?: number;
  stunMs?: number;
  freezeMs?: number;
  breakInstinct?: boolean;
  lifestealPct?: number;
}

export interface EquipmentDef<T extends string = string> {
  id: T;
  name: string;
  category: SlotCategory;
  rarity: 'Mítica' | 'Lendária' | 'Épica' | 'Rara';
  mastery: 600;
  color: string;
  accentColor: string;
  summary: string;
  m1Name: string;
  m1ComboHits: number;
  m1Damage: number;
  m1Range: number;
  m1Cooldown: number;
  abilities: AbilityDef[];
}

export interface RaceDef {
  id: RaceId;
  name: string;
  color: string;
  accentColor: string;
  summary: string;
  speedMultiplier: number;
  dashMultiplier: number;
  damageMultiplier: number;
  energyRegenMultiplier: number;
  damageReduction: number;
  perks: string[];
}

export interface IslandDef {
  id: string;
  name: string;
  subtitle: string;
  center: { x: number; z: number };
  radius: number;
  plateauHeight: number;
  beachColor: string;
  groundColor: string;
  rockColor: string;
  accentColor: string;
  spawnPoint: { x: number; y: number; z: number };
  theme: 'harbor' | 'ice' | 'volcano' | 'kitsune' | 'colosseum';
}

export interface NpcTemplate {
  id: string;
  name: string;
  islandId: string;
  role: 'enemy' | 'boss' | 'guide' | 'dummy';
  maxHp: number;
  damage: number;
  color: string;
  accentColor: string;
  offset: { x: number; z: number };
  patrolRadius: number;
  scale: number;
  dialogue?: string;
}

export const MAX_LEVEL = 2600;
export const MAX_MASTERY = 600;
export const MAX_JUMPS = 10;
export const BASE_MAX_HP = 12800;
export const BASE_MAX_ENERGY = 12800;
export const MAX_OBS_DODGES = 8;

export const FRUITS: EquipmentDef<FruitId>[] = [
  {
    id: 'ice',
    name: 'Ice',
    category: 'fruit',
    rarity: 'Rara',
    mastery: 600,
    color: '#38bdf8',
    accentColor: '#e0f2fe',
    summary: 'Congela inimigos com Ice Trident e permite deslizar sobre o mar.',
    m1Name: 'Ice Trident',
    m1ComboHits: 4,
    m1Damage: 720,
    m1Range: 10.5,
    m1Cooldown: 0.3,
    abilities: [
      { key: 'Z', name: 'Ice Spears', description: 'Saraivada de lanças glaciais que congelam o alvo.', cooldown: 4.5, energyCost: 220, damage: 1850, range: 40, radius: 3.8, color: '#38bdf8', accentColor: '#f0f9ff', vfx: 'projectile', knockback: 6, multiHit: 3, stunMs: 900, freezeMs: 900 },
      { key: 'X', name: 'Ice Surge', description: 'Onda glacial frontal que congela e empurra o inimigo.', cooldown: 6.5, energyCost: 300, damage: 2350, range: 28, radius: 7.5, color: '#0ea5e9', accentColor: '#bae6fd', vfx: 'pillar', knockback: 12, stunMs: 1250, freezeMs: 1250 },
      { key: 'C', name: 'Ice Bird', description: 'Fênix de gelo veloz que congela no contato.', cooldown: 8.5, energyCost: 420, damage: 2850, range: 46, radius: 6.5, color: '#7dd3fc', accentColor: '#ffffff', vfx: 'projectile', knockback: 14, stunMs: 1550, freezeMs: 1550 },
      { key: 'V', name: 'Glacial Epoch', description: 'Congelamento em área colossal quebrando Haki da Observação.', cooldown: 13, energyCost: 680, damage: 3950, range: 16, radius: 19, color: '#0284c7', accentColor: '#e0f2fe', vfx: 'aoe_burst', knockback: 16, multiHit: 2, stunMs: 1900, freezeMs: 1900, breakInstinct: true },
      { key: 'F', name: 'Ice Skating', description: 'Desliza em alta velocidade sobre terra e oceano.', cooldown: 4.5, energyCost: 170, damage: 600, range: 24, radius: 4, color: '#bae6fd', accentColor: '#38bdf8', vfx: 'flight', dashDistance: 30, duration: 1.0 },
    ],
  },
  {
    id: 'dark',
    name: 'Dark',
    category: 'fruit',
    rarity: 'Rara',
    mastery: 600,
    color: '#6d28d9',
    accentColor: '#a78bfa',
    summary: 'Controle gravitacional absoluto com puxões e atordoamento longo.',
    m1Name: 'Void Strike',
    m1ComboHits: 4,
    m1Damage: 740,
    m1Range: 10,
    m1Cooldown: 0.33,
    abilities: [
      { key: 'Z', name: 'Dark Rocks', description: 'Dispara rochas envoltas em escuridão que prendem o alvo.', cooldown: 4.5, energyCost: 240, damage: 1950, range: 38, radius: 4.5, color: '#5b21b6', accentColor: '#a78bfa', vfx: 'projectile', knockback: 4, multiHit: 2, stunMs: 750 },
      { key: 'X', name: 'Black Spiral', description: 'Vórtice sombrio que puxa inimigos para o centro.', cooldown: 7, energyCost: 340, damage: 2450, range: 28, radius: 12, color: '#4c1d95', accentColor: '#c4b5fd', vfx: 'vortex', knockback: -14, stunMs: 1000 },
      { key: 'C', name: 'Black Hole', description: 'Buraco negro expansivo que suga e paralisa alvos próximos.', cooldown: 9.5, energyCost: 460, damage: 3000, range: 22, radius: 15, color: '#3b0764', accentColor: '#8b5cf6', vfx: 'vortex', knockback: -18, multiHit: 2, stunMs: 1450 },
      { key: 'V', name: 'Dark Bomb', description: 'Esfera colossal de trevas que explode quebrando Haki.', cooldown: 14, energyCost: 700, damage: 4150, range: 24, radius: 19, color: '#1e1b4b', accentColor: '#a78bfa', vfx: 'aoe_burst', knockback: 20, stunMs: 1750, breakInstinct: true },
      { key: 'F', name: 'Dark Step', description: 'Teleporte curto em névoa sombria.', cooldown: 4.2, energyCost: 180, damage: 500, range: 28, radius: 4, color: '#7c3aed', accentColor: '#0f172a', vfx: 'dash_attack', dashDistance: 32 },
    ],
  },
  {
    id: 'flame',
    name: 'Flame',
    category: 'fruit',
    rarity: 'Épica',
    mastery: 600,
    color: '#f97316',
    accentColor: '#fef08a',
    summary: 'Alto dano explosivo de fogo, voo contínuo e esfera solar Entei.',
    m1Name: 'Fire Fist',
    m1ComboHits: 4,
    m1Damage: 760,
    m1Range: 11,
    m1Cooldown: 0.3,
    abilities: [
      { key: 'Z', name: 'Fire Bullets', description: 'Rajada de balas de fogo explosivas.', cooldown: 4, energyCost: 220, damage: 1950, range: 42, radius: 4.2, color: '#f97316', accentColor: '#fde047', vfx: 'projectile', knockback: 8, multiHit: 3 },
      { key: 'X', name: 'Burning Blast', description: 'Rajada flamejante rápida em formato de punho.', cooldown: 6.2, energyCost: 320, damage: 2550, range: 40, radius: 6, color: '#fb923c', accentColor: '#ffffff', vfx: 'beam', knockback: 18 },
      { key: 'C', name: 'Fire Column', description: 'Explode uma coluna/vórtice vulcânico sob o alvo.', cooldown: 8, energyCost: 430, damage: 3000, range: 28, radius: 10, color: '#ea580c', accentColor: '#fed7aa', vfx: 'pillar', knockback: 16, multiHit: 2 },
      { key: 'V', name: 'Flame Destroyer', description: 'Invoca o meteoro solar gigante que quebra Haki.', cooldown: 12.5, energyCost: 660, damage: 4300, range: 24, radius: 20, color: '#dc2626', accentColor: '#fde047', vfx: 'aoe_burst', knockback: 24, breakInstinct: true },
      { key: 'F', name: 'Fire Flight', description: 'Voo contínuo propulsado por chamas.', cooldown: 3.8, energyCost: 160, damage: 650, range: 30, radius: 4.5, color: '#f97316', accentColor: '#fef08a', vfx: 'flight', dashDistance: 36, duration: 1.2 },
    ],
  },
  {
    id: 'light',
    name: 'Light',
    category: 'fruit',
    rarity: 'Lendária',
    mastery: 600,
    color: '#facc15',
    accentColor: '#fffbeb',
    summary: 'Velocidade da luz com Light Spear, lasers precisos e voo ultrarrápido.',
    m1Name: 'Light Spear',
    m1ComboHits: 4,
    m1Damage: 790,
    m1Range: 12,
    m1Cooldown: 0.26,
    abilities: [
      { key: 'Z', name: 'Light Ray', description: 'Laser dourado instantâneo que quebra Haki.', cooldown: 3.8, energyCost: 220, damage: 2100, range: 54, radius: 3.8, color: '#facc15', accentColor: '#ffffff', vfx: 'beam', knockback: 10, breakInstinct: true },
      { key: 'X', name: 'Barrage of Light', description: 'Chuva rápida de feixes de luz em área.', cooldown: 6, energyCost: 320, damage: 2600, range: 34, radius: 8.5, color: '#eab308', accentColor: '#fef9c3', vfx: 'pillar', knockback: 12, multiHit: 3 },
      { key: 'C', name: 'Reflection Kick', description: 'Avança na velocidade da luz e detona o alvo.', cooldown: 7.5, energyCost: 390, damage: 2950, range: 36, radius: 6.5, color: '#fde047', accentColor: '#ffffff', vfx: 'dash_attack', dashDistance: 32, knockback: 16, stunMs: 750 },
      { key: 'V', name: 'Sky Beam Barrage', description: 'Chuva celestial de raios dourados quebrando Haki.', cooldown: 12, energyCost: 650, damage: 4200, range: 28, radius: 19, color: '#f59e0b', accentColor: '#fef08a', vfx: 'aoe_burst', knockback: 18, multiHit: 3, breakInstinct: true },
      { key: 'F', name: 'Light Flight', description: 'Voo retilíneo ultrarrápido em forma de feixe.', cooldown: 3.5, energyCost: 150, damage: 550, range: 36, radius: 4, color: '#fef08a', accentColor: '#facc15', vfx: 'flight', dashDistance: 48, duration: 1.0 },
    ],
  },
  {
    id: 'lightning',
    name: 'Lightning',
    category: 'fruit',
    rarity: 'Lendária',
    mastery: 600,
    color: '#06b6d4',
    accentColor: '#cffafe',
    summary: 'Descargas elétricas instantâneas com alto atordoamento e quebra de Haki.',
    m1Name: 'Power Streak',
    m1ComboHits: 4,
    m1Damage: 810,
    m1Range: 11.5,
    m1Cooldown: 0.28,
    abilities: [
      { key: 'Z', name: 'Lightning Dragon', description: 'Lança um dragão elétrico serpenteante que atordoa.', cooldown: 4, energyCost: 230, damage: 2150, range: 48, radius: 4.5, color: '#22d3ee', accentColor: '#ffffff', vfx: 'projectile', knockback: 11, stunMs: 800 },
      { key: 'X', name: 'Sky Thunder', description: 'Tempestade de pilares elétricos que quebram Haki.', cooldown: 6.5, energyCost: 340, damage: 2700, range: 34, radius: 9, color: '#06b6d4', accentColor: '#ecfeff', vfx: 'pillar', knockback: 13, multiHit: 2, stunMs: 1100, breakInstinct: true },
      { key: 'C', name: 'Thunderball Destruction', description: 'Esfera colossal de plasma elétrico em área.', cooldown: 8.5, energyCost: 440, damage: 3150, range: 36, radius: 12, color: '#0891b2', accentColor: '#67e8f9', vfx: 'aoe_burst', knockback: 16, stunMs: 1400, breakInstinct: true },
      { key: 'V', name: 'Deity Thunder', description: 'Super raio capaz de devastar toda a arena.', cooldown: 13, energyCost: 690, damage: 4500, range: 26, radius: 21, color: '#0284c7', accentColor: '#cffafe', vfx: 'aoe_burst', knockback: 22, stunMs: 1600, breakInstinct: true },
      { key: 'F', name: 'Lightning Flash', description: 'Teletransporte elétrico instantâneo.', cooldown: 3.2, energyCost: 160, damage: 700, range: 30, radius: 5, color: '#67e8f9', accentColor: '#06b6d4', vfx: 'dash_attack', dashDistance: 36 },
    ],
  },
  {
    id: 'kitsune',
    name: 'Kitsune',
    category: 'fruit',
    rarity: 'Mítica',
    mastery: 600,
    color: '#3b82f6',
    accentColor: '#f0abfc',
    summary: 'Combo de 5 golpes de chamas azuis espirituais e Transformação em Raposa.',
    m1Name: 'Blue Flame Slashes',
    m1ComboHits: 5,
    m1Damage: 880,
    m1Range: 12.5,
    m1Cooldown: 0.24,
    abilities: [
      { key: 'Z', name: 'Accursed Enchantment', description: 'Dispara chamas espirituais azuis que quebram Haki.', cooldown: 3.8, energyCost: 240, damage: 2300, range: 46, radius: 4.8, color: '#3b82f6', accentColor: '#c084fc', vfx: 'projectile', knockback: 10, multiHit: 3, breakInstinct: true },
      { key: 'X', name: 'Tails of Burning Agony', description: 'Avanço em zigue-zague com garras de fogo azul e stun.', cooldown: 6, energyCost: 340, damage: 2900, range: 26, radius: 8.5, color: '#6366f1', accentColor: '#93c5fd', vfx: 'slash', knockback: 14, multiHit: 2, stunMs: 800 },
      { key: 'C', name: 'Fox Fire Disruption', description: 'Orbe explosivo de fogo-fátuo azul com alto alcance.', cooldown: 7.8, energyCost: 450, damage: 3350, range: 28, radius: 14, color: '#2563eb', accentColor: '#e879f9', vfx: 'aoe_burst', knockback: 16, stunMs: 900, breakInstinct: true },
      { key: 'V', name: 'Transformation', description: 'Transforma em Kitsune azul: velocidade extrema, caudas e dano ampliado (V para alternar).', cooldown: 3.5, energyCost: 300, damage: 1800, range: 20, radius: 18, color: '#4f46e5', accentColor: '#f0abfc', vfx: 'aoe_burst', knockback: 18, stunMs: 950 },
      { key: 'F', name: 'Tailed Spirit', description: 'Disparada veloz envolta em fogo espiritual.', cooldown: 3.4, energyCost: 160, damage: 750, range: 34, radius: 4.8, color: '#60a5fa', accentColor: '#d946ef', vfx: 'flight', dashDistance: 44, duration: 1.1 },
    ],
  },
  {
    id: 'pain',
    name: 'Pain',
    category: 'fruit',
    rarity: 'Lendária',
    mastery: 600,
    color: '#f43f5e',
    accentColor: '#fecdd3',
    summary: 'Ondas de choque em formato de pata com empurrão massivo e Ursus Shock.',
    m1Name: 'Pain Slap',
    m1ComboHits: 4,
    m1Damage: 800,
    m1Range: 12,
    m1Cooldown: 0.29,
    abilities: [
      { key: 'Z', name: 'Heavy Pain', description: 'Dispara uma pata de pressão que empurra e atordoa.', cooldown: 4.2, energyCost: 230, damage: 2100, range: 48, radius: 4.8, color: '#fb7185', accentColor: '#fff1f2', vfx: 'projectile', knockback: 18, stunMs: 650 },
      { key: 'X', name: 'Shockwave', description: 'Feixe contínuo de ondas de choque que quebra Haki.', cooldown: 6.5, energyCost: 340, damage: 2650, range: 36, radius: 8, color: '#f43f5e', accentColor: '#fecdd3', vfx: 'beam', knockback: 24, multiHit: 2, breakInstinct: true },
      { key: 'C', name: 'Ursus Shock', description: 'Comprime e detona uma bomba gigante de pressão.', cooldown: 8.8, energyCost: 470, damage: 3600, range: 24, radius: 19, color: '#e11d48', accentColor: '#ffe4e6', vfx: 'aoe_burst', knockback: 28, stunMs: 1050, breakInstinct: true },
      { key: 'V', name: 'Pain Ghost', description: 'Detonação espiritual de dor acumulada em pilares.', cooldown: 13, energyCost: 680, damage: 4400, range: 26, radius: 18, color: '#be123c', accentColor: '#fda4af', vfx: 'pillar', knockback: 22, multiHit: 2, stunMs: 1250 },
      { key: 'F', name: 'Paw Flight', description: 'Repulsão aérea instantânea para longe.', cooldown: 3.6, energyCost: 165, damage: 550, range: 32, radius: 4, color: '#fda4af', accentColor: '#f43f5e', vfx: 'dash_attack', dashDistance: 38 },
    ],
  },
];

export const FIGHTING_STYLES: EquipmentDef<StyleId>[] = [
  {
    id: 'godhuman',
    name: 'Godhuman',
    category: 'style',
    rarity: 'Mítica',
    mastery: 600,
    color: '#fbbf24',
    accentColor: '#fef3c7',
    summary: 'O estilo mais temido do PvP: combos divinos e quebra de guarda.',
    m1Name: 'Divine Combo',
    m1ComboHits: 4,
    m1Damage: 860,
    m1Range: 8.5,
    m1Cooldown: 0.23,
    abilities: [
      { key: 'Z', name: 'Soaring Beast', description: 'Avança em espiral golpeando e atordoando o alvo.', cooldown: 4.8, energyCost: 220, damage: 2300, range: 26, radius: 6.5, color: '#f59e0b', accentColor: '#fef3c7', vfx: 'dash_attack', dashDistance: 26, knockback: 14, stunMs: 800 },
      { key: 'X', name: 'Heaven and Earth', description: 'Onda de choque radial massiva quebrando Haki.', cooldown: 6.8, energyCost: 340, damage: 2850, range: 16, radius: 14, color: '#fbbf24', accentColor: '#ffffff', vfx: 'aoe_burst', knockback: 20, breakInstinct: true },
      { key: 'C', name: 'Sixth Realm Gun', description: 'Soco linear de longo alcance com explosão dourada.', cooldown: 8.8, energyCost: 460, damage: 3700, range: 38, radius: 7.5, color: '#d97706', accentColor: '#fde68a', vfx: 'beam', knockback: 24, stunMs: 1100, breakInstinct: true },
    ],
  },
  {
    id: 'superhuman',
    name: 'Superhuman',
    category: 'style',
    rarity: 'Lendária',
    mastery: 600,
    color: '#ef4444',
    accentColor: '#fecaca',
    summary: 'Clássico veloz com rajadas diretas e Conqueror Gun devastador.',
    m1Name: 'Mach Strikes',
    m1ComboHits: 4,
    m1Damage: 770,
    m1Range: 8,
    m1Cooldown: 0.24,
    abilities: [
      { key: 'Z', name: 'Beast Owl Punch', description: 'Investida veloz com sequência de socos.', cooldown: 4.5, energyCost: 200, damage: 2100, range: 22, radius: 6, color: '#ef4444', accentColor: '#fee2e2', vfx: 'dash_attack', dashDistance: 22, knockback: 12, multiHit: 2, stunMs: 600 },
      { key: 'X', name: 'Thunder Clap', description: 'Onda de choque radial que joga inimigos longe.', cooldown: 6.5, energyCost: 300, damage: 2500, range: 18, radius: 12, color: '#f87171', accentColor: '#ffffff', vfx: 'aoe_burst', knockback: 18 },
      { key: 'C', name: 'Conqueror Gun', description: 'Onda sônica frontal brutal que quebra Haki.', cooldown: 8.5, energyCost: 420, damage: 3300, range: 36, radius: 7, color: '#dc2626', accentColor: '#fca5a5', vfx: 'beam', knockback: 24, breakInstinct: true },
    ],
  },
  {
    id: 'electric_claw',
    name: 'Electric Claw',
    category: 'style',
    rarity: 'Lendária',
    mastery: 600,
    color: '#38bdf8',
    accentColor: '#bae6fd',
    summary: 'Velocidade felina com garras elétricas e alto stun.',
    m1Name: 'Volt Claws',
    m1ComboHits: 4,
    m1Damage: 810,
    m1Range: 9.5,
    m1Cooldown: 0.21,
    abilities: [
      { key: 'Z', name: 'Lightning Thrust', description: 'Dash elétrico veloz direto até o alvo.', cooldown: 4.2, energyCost: 210, damage: 2150, range: 26, radius: 6, color: '#38bdf8', accentColor: '#ffffff', vfx: 'dash_attack', dashDistance: 28, knockback: 12, stunMs: 600 },
      { key: 'X', name: 'Lightning Rampage', description: 'Sequência veloz de garras elétricas frontais.', cooldown: 6.2, energyCost: 310, damage: 2650, range: 24, radius: 8.5, color: '#0ea5e9', accentColor: '#e0f2fe', vfx: 'slash', knockback: 14, multiHit: 3, stunMs: 900 },
      { key: 'C', name: 'Thunderclap and Flash', description: 'Impacto elétrico em pilares quebrando Haki.', cooldown: 8.5, energyCost: 430, damage: 3400, range: 20, radius: 14, color: '#0284c7', accentColor: '#7dd3fc', vfx: 'pillar', knockback: 16, stunMs: 1250, breakInstinct: true },
    ],
  },
  {
    id: 'sanguine_art',
    name: 'Sanguine Art',
    category: 'style',
    rarity: 'Mítica',
    mastery: 600,
    color: '#e11d48',
    accentColor: '#fda4af',
    summary: 'Estilo carmesim que puxa o inimigo e drena vida real ao acertar.',
    m1Name: 'Crimson Strikes',
    m1ComboHits: 4,
    m1Damage: 870,
    m1Range: 9.5,
    m1Cooldown: 0.23,
    abilities: [
      { key: 'Z', name: 'Bloodbane Drain', description: 'Puxa o alvo e rouba vida com um feixe escarlate.', cooldown: 5, energyCost: 230, damage: 2350, range: 30, radius: 6.5, color: '#e11d48', accentColor: '#fda4af', vfx: 'beam', knockback: -10, stunMs: 900, lifestealPct: 0.28 },
      { key: 'X', name: 'Scarlet Tear', description: 'Garras carmesim rápidas com cura ao atingir.', cooldown: 6.8, energyCost: 340, damage: 2950, range: 24, radius: 11, color: '#be123c', accentColor: '#fecdd3', vfx: 'slash', knockback: 14, multiHit: 2, lifestealPct: 0.14 },
      { key: 'C', name: 'Devourer of Worlds', description: 'Vórtice sombrio escarlate que suga alvos e quebra Haki.', cooldown: 9, energyCost: 470, damage: 3700, range: 28, radius: 14, color: '#9f1239', accentColor: '#fb7185', vfx: 'vortex', knockback: -14, multiHit: 2, stunMs: 1050, breakInstinct: true },
    ],
  },
  {
    id: 'dark_step_v2',
    name: 'Dark Step V2',
    category: 'style',
    rarity: 'Lendária',
    mastery: 600,
    color: '#fb923c',
    accentColor: '#fde047',
    summary: 'Death Step com chutes flamejantes e explosão Maximum Overheat.',
    m1Name: 'Inferno Kicks',
    m1ComboHits: 4,
    m1Damage: 790,
    m1Range: 8.5,
    m1Cooldown: 0.22,
    abilities: [
      { key: 'Z', name: 'Vermillion Driving', description: 'Chute veloz em brasa que arremessa o inimigo.', cooldown: 4.3, energyCost: 210, damage: 2150, range: 24, radius: 6, color: '#ea580c', accentColor: '#fde047', vfx: 'dash_attack', dashDistance: 25, knockback: 16 },
      { key: 'X', name: 'Whirling Cascade', description: 'Giro em ciclone de fogo atingindo todos ao redor.', cooldown: 6.2, energyCost: 310, damage: 2650, range: 16, radius: 11.5, color: '#f97316', accentColor: '#fef08a', vfx: 'vortex', knockback: 10, multiHit: 2 },
      { key: 'C', name: 'Rocket Kick', description: 'Pilar descendente flamejante que quebra Haki.', cooldown: 8.2, energyCost: 420, damage: 3350, range: 22, radius: 12, color: '#c2410c', accentColor: '#fed7aa', vfx: 'pillar', knockback: 18, stunMs: 900, breakInstinct: true },
      { key: 'V', name: 'Maximum Overheat', description: 'Explosão de chamas demoníacas ao redor do corpo.', cooldown: 11, energyCost: 520, damage: 3650, range: 14, radius: 16, color: '#dc2626', accentColor: '#fde047', vfx: 'aoe_burst', knockback: 16, breakInstinct: true },
    ],
  },
  {
    id: 'sharkman_karate',
    name: 'Sharkman Karate',
    category: 'style',
    rarity: 'Lendária',
    mastery: 600,
    color: '#0d9488',
    accentColor: '#99f6e4',
    summary: 'Ondas de pressão aquática rápidas e ótimo controle de área.',
    m1Name: 'Water Palm',
    m1ComboHits: 4,
    m1Damage: 800,
    m1Range: 9,
    m1Cooldown: 0.23,
    abilities: [
      { key: 'Z', name: 'Twelve Water Palms', description: 'Avança em barragem de palmas aquáticas.', cooldown: 4.5, energyCost: 210, damage: 2200, range: 22, radius: 8, color: '#0d9488', accentColor: '#99f6e4', vfx: 'dash_attack', dashDistance: 20, knockback: 10, multiHit: 3 },
      { key: 'X', name: 'Pressure Vortex', description: 'Tubarão de água sob pressão que prende e quebra Haki.', cooldown: 6.2, energyCost: 310, damage: 2650, range: 36, radius: 6.5, color: '#14b8a6', accentColor: '#ccfbf1', vfx: 'beam', knockback: 14, stunMs: 750, breakInstinct: true },
      { key: 'C', name: 'Great Sea Spear', description: 'Vórtice marinho que puxa inimigos e golpea rápido.', cooldown: 8.5, energyCost: 430, damage: 3450, range: 26, radius: 13.5, color: '#0f766e', accentColor: '#5eead4', vfx: 'vortex', knockback: -12, multiHit: 2, stunMs: 1000 },
    ],
  },
];

export const SWORDS: EquipmentDef<SwordId>[] = [
  {
    id: 'cursed_dual_katana',
    name: 'Cursed Dual Katana',
    category: 'sword',
    rarity: 'Mítica',
    mastery: 600,
    color: '#ef4444',
    accentColor: '#c084fc',
    summary: 'Katanas duplas amaldiçoadas com tornado rubro e corte X devastador.',
    m1Name: 'Dual Katana Slash',
    m1ComboHits: 4,
    m1Damage: 920,
    m1Range: 10.5,
    m1Cooldown: 0.22,
    abilities: [
      { key: 'Z', name: 'Revolving Ravager', description: 'Gira criando um tornado rubro e preto que suga e atordoa.', cooldown: 5, energyCost: 240, damage: 2500, range: 24, radius: 11, color: '#ef4444', accentColor: '#c084fc', vfx: 'vortex', knockback: -8, multiHit: 2, stunMs: 750 },
      { key: 'X', name: 'Slayer of Goliath', description: 'Avança lançando um corte em X sombrio que quebra Haki.', cooldown: 7, energyCost: 360, damage: 3350, range: 32, radius: 7.5, color: '#9333ea', accentColor: '#f87171', vfx: 'dash_attack', dashDistance: 32, knockback: 18, stunMs: 1000, breakInstinct: true },
    ],
  },
  {
    id: 'true_triple_katana',
    name: 'True Triple Katana',
    category: 'sword',
    rarity: 'Mítica',
    mastery: 600,
    color: '#10b981',
    accentColor: '#d1fae5',
    summary: 'Três lâminas lendárias unidas com furacão esmeralda gigante.',
    m1Name: 'Triple Blade Slash',
    m1ComboHits: 4,
    m1Damage: 900,
    m1Range: 10.5,
    m1Cooldown: 0.24,
    abilities: [
      { key: 'Z', name: 'Wolf Fang Rush', description: 'Avanço veloz estilo teleporte cortando tudo à frente.', cooldown: 4.8, energyCost: 230, damage: 2400, range: 28, radius: 9, color: '#10b981', accentColor: '#a7f3d0', vfx: 'dash_attack', dashDistance: 28, knockback: 14 },
      { key: 'X', name: 'Dragon Hurricane', description: 'Tornado verde gigante que puxa alvos e quebra Haki.', cooldown: 7.2, energyCost: 350, damage: 3250, range: 28, radius: 13.5, color: '#059669', accentColor: '#ecfdf5', vfx: 'vortex', knockback: -14, multiHit: 2, stunMs: 1200, breakInstinct: true },
    ],
  },
  {
    id: 'soul_cane',
    name: 'Soul Cane',
    category: 'sword',
    rarity: 'Épica',
    mastery: 600,
    color: '#67e8f9',
    accentColor: '#f8fafc',
    summary: 'Espada clássica de stun com Soul Beam congelante e Soul Slashes.',
    m1Name: 'Frost Cane',
    m1ComboHits: 4,
    m1Damage: 740,
    m1Range: 10,
    m1Cooldown: 0.27,
    abilities: [
      { key: 'Z', name: 'Soul Beam', description: 'Feixe fino branco-ciano que congela o alvo no contato.', cooldown: 4.5, energyCost: 200, damage: 2000, range: 36, radius: 5, color: '#67e8f9', accentColor: '#f0f9ff', vfx: 'beam', knockback: 6, stunMs: 1100, freezeMs: 1100 },
      { key: 'X', name: 'Soul Slashes', description: 'Saraivada rápida de cortes espectrais que atordoam.', cooldown: 6.8, energyCost: 300, damage: 2550, range: 24, radius: 9.5, color: '#22d3ee', accentColor: '#ffffff', vfx: 'slash', knockback: 8, multiHit: 3, stunMs: 1350 },
    ],
  },
  {
    id: 'midnight_blade',
    name: 'Midnight Blade',
    category: 'sword',
    rarity: 'Lendária',
    mastery: 600,
    color: '#2563eb',
    accentColor: '#93c5fd',
    summary: 'Lâmina da meia-noite com puxão quântico e finalização giratória.',
    m1Name: 'Lunar Edge',
    m1ComboHits: 4,
    m1Damage: 810,
    m1Range: 10,
    m1Cooldown: 0.24,
    abilities: [
      { key: 'Z', name: 'Portal Opening', description: 'Corte lunar que puxa inimigos para um vórtice azul.', cooldown: 4.6, energyCost: 220, damage: 2250, range: 30, radius: 8.5, color: '#2563eb', accentColor: '#bfdbfe', vfx: 'vortex', knockback: -12, stunMs: 850 },
      { key: 'X', name: 'Crescent Dash', description: 'Avança puxando e finaliza com giro explosivo.', cooldown: 6.5, energyCost: 320, damage: 2800, range: 30, radius: 8, color: '#1d4ed8', accentColor: '#dbeafe', vfx: 'dash_attack', dashDistance: 30, knockback: -8, stunMs: 700 },
    ],
  },
  {
    id: 'buddy_sword',
    name: 'Buddy Sword',
    category: 'sword',
    rarity: 'Lendária',
    mastery: 600,
    color: '#ec4899',
    accentColor: '#fbcfe8',
    summary: 'Espada real rosa-elétrica com alcance extremo de raio.',
    m1Name: 'Royal Slash',
    m1ComboHits: 4,
    m1Damage: 830,
    m1Range: 11,
    m1Cooldown: 0.25,
    abilities: [
      { key: 'Z', name: 'Heat Slash', description: 'Corte rosa veloz de longo alcance com stun curto.', cooldown: 4.5, energyCost: 220, damage: 2300, range: 44, radius: 5.5, color: '#ec4899', accentColor: '#fce7f3', vfx: 'projectile', knockback: 14, stunMs: 650 },
      { key: 'X', name: 'Lightning Wave', description: 'Relâmpago magenta atravessando a arena e quebrando Haki.', cooldown: 6.8, energyCost: 340, damage: 3050, range: 50, radius: 6.5, color: '#db2777', accentColor: '#ffffff', vfx: 'beam', knockback: 22, stunMs: 750, breakInstinct: true },
    ],
  },
];

export const GUNS: EquipmentDef<GunId>[] = [
  {
    id: 'skull_guitar',
    name: 'Skull Guitar',
    category: 'gun',
    rarity: 'Mítica',
    mastery: 600,
    color: '#2dd4bf',
    accentColor: '#a855f7',
    summary: 'Guitarra espectral com Soul Shaker e a lendária onda El Diablo.',
    m1Name: 'Soul Note',
    m1ComboHits: 4,
    m1Damage: 720,
    m1Range: 44,
    m1Cooldown: 0.34,
    abilities: [
      { key: 'Z', name: 'Soul Shaker', description: 'Feixe sônico que quebra Haki e atordoa.', cooldown: 4.5, energyCost: 210, damage: 2100, range: 48, radius: 6.5, color: '#2dd4bf', accentColor: '#c084fc', vfx: 'beam', knockback: 16, stunMs: 850, breakInstinct: true },
      { key: 'X', name: 'El Diablo', description: 'Onda musical colossal que paralisa e quebra Haki.', cooldown: 7.2, energyCost: 340, damage: 2850, range: 28, radius: 15, color: '#14b8a6', accentColor: '#e879f9', vfx: 'aoe_burst', knockback: 18, stunMs: 1400, breakInstinct: true },
    ],
  },
  {
    id: 'kabucha',
    name: 'Kabucha',
    category: 'gun',
    rarity: 'Lendária',
    mastery: 600,
    color: '#fb923c',
    accentColor: '#fde047',
    summary: 'Estilingue gigante com fênix explosiva e empurrão de vento extremo.',
    m1Name: 'Slingshot Shot',
    m1ComboHits: 4,
    m1Damage: 680,
    m1Range: 48,
    m1Cooldown: 0.36,
    abilities: [
      { key: 'Z', name: 'Blazing Phoenix', description: 'Fênix flamejante explosiva que incendeia a área.', cooldown: 4.2, energyCost: 190, damage: 2000, range: 52, radius: 6.5, color: '#f97316', accentColor: '#fef08a', vfx: 'projectile', knockback: 20, multiHit: 2 },
      { key: 'X', name: 'Dragon Tempest', description: 'Rajada de vento colossal que empurra e quebra Haki.', cooldown: 6.5, energyCost: 290, damage: 2450, range: 46, radius: 10, color: '#fb923c', accentColor: '#ffffff', vfx: 'beam', knockback: 30, stunMs: 700, breakInstinct: true },
    ],
  },
  {
    id: 'venom_bow',
    name: 'Venom Bow',
    category: 'gun',
    rarity: 'Lendária',
    mastery: 600,
    color: '#a855f7',
    accentColor: '#bef264',
    summary: 'Arco venenoso com tripla flecha que quebra Haki e nuvem tóxica.',
    m1Name: 'Toxic Arrow',
    m1ComboHits: 4,
    m1Damage: 710,
    m1Range: 50,
    m1Cooldown: 0.3,
    abilities: [
      { key: 'Z', name: 'Venomous Spit', description: 'Três flechas venenosas que quebram Haki.', cooldown: 4.2, energyCost: 200, damage: 2100, range: 54, radius: 5.5, color: '#a855f7', accentColor: '#d9f99d', vfx: 'projectile', knockback: 10, multiHit: 2, breakInstinct: true },
      { key: 'X', name: 'Serpent Bite', description: 'Nuvem tóxica que prende e atordoa o inimigo.', cooldown: 7, energyCost: 320, damage: 2700, range: 34, radius: 12.5, color: '#9333ea', accentColor: '#bef264', vfx: 'aoe_burst', knockback: 8, multiHit: 2, stunMs: 1000 },
    ],
  },
  {
    id: 'acidium_rifle',
    name: 'Acidium Rifle',
    category: 'gun',
    rarity: 'Épica',
    mastery: 600,
    color: '#84cc16',
    accentColor: '#ecfccb',
    summary: 'Rifle químico com Spiky Bomb e fumaça ácida corrosiva.',
    m1Name: 'Acid Shot',
    m1ComboHits: 4,
    m1Damage: 730,
    m1Range: 52,
    m1Cooldown: 0.34,
    abilities: [
      { key: 'Z', name: 'Spiky Bomb', description: 'Bomba química explosiva que quebra Haki.', cooldown: 4, energyCost: 200, damage: 2050, range: 56, radius: 5.5, color: '#84cc16', accentColor: '#f7fee7', vfx: 'projectile', knockback: 12, breakInstinct: true },
      { key: 'X', name: 'Acidic Smoke', description: 'Nuvem de ácido corrosivo com dano contínuo.', cooldown: 6.8, energyCost: 310, damage: 2650, range: 38, radius: 12, color: '#65a30d', accentColor: '#d9f99d', vfx: 'aoe_burst', knockback: 10, multiHit: 3 },
    ],
  },
];

export const RACES: RaceDef[] = [
  {
    id: 'mink',
    name: 'Mink',
    color: '#38bdf8',
    accentColor: '#e0f2fe',
    summary: 'Velocidade felina, orelhas e cauda místicas, dash mais longo e regeneração rápida.',
    speedMultiplier: 1.28,
    dashMultiplier: 1.35,
    damageMultiplier: 1.0,
    energyRegenMultiplier: 1.3,
    damageReduction: 0.05,
    perks: ['+28% Velocidade', '+35% Alcance de Dash', '+30% Energia'],
  },
  {
    id: 'human',
    name: 'Human',
    color: '#f59e0b',
    accentColor: '#fef3c7',
    summary: 'Força equilibrada, maior dano bruto em combos e resistência superior em combate.',
    speedMultiplier: 1.05,
    dashMultiplier: 1.0,
    damageMultiplier: 1.2,
    energyRegenMultiplier: 1.05,
    damageReduction: 0.14,
    perks: ['+20% Dano de Ataque', '+14% Defesa', 'Combos Focados'],
  },
];

export const ISLANDS: IslandDef[] = [
  {
    id: 'harbor',
    name: 'Porto Alvorada',
    subtitle: 'Ilha Inicial · Arena e Docas',
    center: { x: 0, z: 0 },
    radius: 56,
    plateauHeight: 3.2,
    beachColor: '#e9d2a1',
    groundColor: '#5ea155',
    rockColor: '#6d7c8a',
    accentColor: '#f59e0b',
    spawnPoint: { x: 0, y: 4.5, z: 18 },
    theme: 'harbor',
  },
  {
    id: 'ice',
    name: 'Fortaleza de Gelo',
    subtitle: 'Norte · Picos Glaciais',
    center: { x: -112, z: -92 },
    radius: 44,
    plateauHeight: 5.5,
    beachColor: '#cfe8f5',
    groundColor: '#90c8e8',
    rockColor: '#486d8a',
    accentColor: '#38bdf8',
    spawnPoint: { x: -96, y: 7, z: -76 },
    theme: 'ice',
  },
  {
    id: 'volcano',
    name: 'Vulcão Rubro',
    subtitle: 'Leste · Cratera de Lava',
    center: { x: 118, z: -84 },
    radius: 44,
    plateauHeight: 6.0,
    beachColor: '#4f3a34',
    groundColor: '#3b3337',
    rockColor: '#292226',
    accentColor: '#f97316',
    spawnPoint: { x: 98, y: 7.5, z: -68 },
    theme: 'volcano',
  },
  {
    id: 'kitsune',
    name: 'Santuário Kitsune',
    subtitle: 'Sul · Templo das Cerejeiras',
    center: { x: 0, z: -158 },
    radius: 46,
    plateauHeight: 5.0,
    beachColor: '#e8d7bc',
    groundColor: '#6aa468',
    rockColor: '#665c6e',
    accentColor: '#ec4899',
    spawnPoint: { x: 0, y: 6.5, z: -136 },
    theme: 'kitsune',
  },
  {
    id: 'colosseum',
    name: 'Ilha do Coliseu Imperial',
    subtitle: 'Colossal · Arena PvP Suprema (sem NPCs)',
    center: { x: 0, z: 335 },
    radius: 240,
    plateauHeight: 4.5,
    beachColor: '#e6d3b1',
    groundColor: '#c9b38c',
    rockColor: '#7a6f62',
    accentColor: '#eab308',
    spawnPoint: { x: 0, y: 6.2, z: 192 },
    theme: 'colosseum',
  },
];

export const NPC_TEMPLATES: NpcTemplate[] = [
  {
    id: 'npc_dummy_1',
    name: 'Boneco de Treino',
    islandId: 'harbor',
    role: 'dummy',
    maxHp: 50000,
    damage: 0,
    color: '#d97706',
    accentColor: '#fef3c7',
    offset: { x: -12, z: -4 },
    patrolRadius: 0,
    scale: 1.05,
  },
  {
    id: 'npc_pirate_1',
    name: 'Corsário da Alvorada',
    islandId: 'harbor',
    role: 'enemy',
    maxHp: 14000,
    damage: 520,
    color: '#dc2626',
    accentColor: '#1f2937',
    offset: { x: 18, z: -14 },
    patrolRadius: 10,
    scale: 1.05,
  },
  {
    id: 'npc_pirate_2',
    name: 'Espadachim do Porto',
    islandId: 'harbor',
    role: 'enemy',
    maxHp: 15500,
    damage: 580,
    color: '#2563eb',
    accentColor: '#f8fafc',
    offset: { x: -20, z: -18 },
    patrolRadius: 10,
    scale: 1.05,
  },
  {
    id: 'npc_guide',
    name: 'Capitã Helena',
    islandId: 'harbor',
    role: 'guide',
    maxHp: 99999,
    damage: 0,
    color: '#f59e0b',
    accentColor: '#0f172a',
    offset: { x: 6, z: 6 },
    patrolRadius: 0,
    scale: 1.0,
    dialogue: 'Tudo já está no Nível 2600 e Maestria 600! Use Z/X/C/V/F e combos M1 no Coliseu Imperial para duelos PvP gigantes.',
  },
  {
    id: 'npc_ice_boss',
    name: 'Guardião Glacial',
    islandId: 'ice',
    role: 'boss',
    maxHp: 32000,
    damage: 900,
    color: '#0ea5e9',
    accentColor: '#e0f2fe',
    offset: { x: 0, z: 0 },
    patrolRadius: 12,
    scale: 1.55,
  },
  {
    id: 'npc_volcano_boss',
    name: 'Senhor das Brasas',
    islandId: 'volcano',
    role: 'boss',
    maxHp: 36000,
    damage: 1050,
    color: '#ea580c',
    accentColor: '#fde047',
    offset: { x: 0, z: 4 },
    patrolRadius: 12,
    scale: 1.6,
  },
  {
    id: 'npc_kitsune_boss',
    name: 'Samurai Celestial',
    islandId: 'kitsune',
    role: 'boss',
    maxHp: 40000,
    damage: 1120,
    color: '#6366f1',
    accentColor: '#f0abfc',
    offset: { x: 0, z: 6 },
    patrolRadius: 12,
    scale: 1.6,
  },
];

/**
 * Returns Blox Fruits-style stun duration (ms) for crowd-control abilities.
 */
export function getAbilityStunMs(equipId: string, key: AbilityKey | 'M1'): number {
  if (key === 'M1') {
    if (equipId === 'skull_guitar') return 260;
    return 0;
  }
  const all: EquipmentDef[] = [...FRUITS, ...FIGHTING_STYLES, ...SWORDS, ...GUNS];
  const eq = all.find((item) => item.id === equipId);
  const ab = eq?.abilities.find((a) => a.key === key);
  return ab?.stunMs ?? 0;
}

export function getFruit(id: FruitId): EquipmentDef<FruitId> {
  return FRUITS.find((f) => f.id === id) || FRUITS[0];
}
export function getStyle(id: StyleId): EquipmentDef<StyleId> {
  return FIGHTING_STYLES.find((s) => s.id === id) || FIGHTING_STYLES[0];
}
export function getSword(id: SwordId): EquipmentDef<SwordId> {
  return SWORDS.find((s) => s.id === id) || SWORDS[0];
}
export function getGun(id: GunId): EquipmentDef<GunId> {
  return GUNS.find((g) => g.id === id) || GUNS[0];
}
export function getRace(id: RaceId): RaceDef {
  return RACES.find((r) => r.id === id) || RACES[0];
}

export function getGroundHeightAt(x: number, z: number): number {
  let maxY = 0; // sea level
  for (const isl of ISLANDS) {
    const dx = x - isl.center.x;
    const dz = z - isl.center.z;
    const dist = Math.hypot(dx, dz);
    if (dist < isl.radius) {
      const t = dist / isl.radius;
      // Smooth plateau with natural coastal beach slope
      let h = isl.plateauHeight;
      if (t > 0.72) {
        const beachT = (t - 0.72) / 0.28;
        const smooth = beachT * beachT * (3 - 2 * beachT);
        h = isl.plateauHeight * (1 - smooth);
      } else {
        // Subtle rolling terrain on plateau
        h += Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.35;
      }
      if (isl.id === 'harbor') {
        // Flatten central plaza around fountain
        if (dist < 18) h = isl.plateauHeight;
      }
      if (isl.id === 'colosseum') {
        // Completely flat colossal arena floor inside the 3x larger amphitheater
        if (dist < 178) h = isl.plateauHeight;
      }
      if (h > maxY) maxY = h;
    }
  }
  return maxY;
}
