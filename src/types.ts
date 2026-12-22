export type GameStage = 'title' | 'mix' | 'pan' | 'bake' | 'plate';

export type MixTool = 'none' | 'mix' | 'milk' | 'egg' | 'whisk';

export type PanTool = 'none' | 'oil' | 'towel';

export type BakeTool = 'ladle' | 'spatula';

export type HeatLevel = 0 | 1 | 2 | 3; // 0: 消火, 1: 弱火, 2: 中火, 3: 強火

export type BatterArchetype =
  | 'empty'
  | 'normal'
  | 'egg_only'
  | 'milk_only'
  | 'mix_only'
  | 'no_egg'
  | 'watery'
  | 'thick';

export interface CookingState {
  // Stage 1: Mixing
  mixAmount: number; // ideal ~1.0 (0..2.2)
  milkAmount: number; // ideal ~1.0 (0..2.2)
  eggInBowl: number; // 0 or 1 (ideal 1)
  eggRemaining: number; // starts at 1
  isTwinEgg: boolean; // rare double-yolk egg!
  eggDroppedOnDesk: boolean;
  eggShellInBowl: boolean;
  mixSpilledOnDesk: number;
  milkSpilledOnDesk: number;
  mixProgress: number; // 0..1 (ideal >= 0.8)
  whiskStrokes: number;

  // Stage 2: Cast-Iron Skillet
  heatLevel: HeatLevel;
  panTemp: number; // Celsius, starts 25
  maxPanTemp: number;
  oilAmount: number; // ideal 0.25..0.55 (0..1.8)
  oilSpilledOnStove: number;
  oilFilmQuality: number; // 0..1 (formed by oil + heating 165-210C)
  heatedToOilPoint: boolean;
  cooledOnTowel: boolean;
  cooledProperly: boolean; // heated to oil point, then cooled to 130-165C
  oilFlareUp: boolean;

  // Stage 3: Baking
  pouredAmount: number; // 0..1.5 (ideal 0.65..1.15)
  pouredOutsidePan: number;
  pourOffsetX: number;
  pourOffsetZ: number;
  hasPancakeOnPan: boolean;
  isFlipped: boolean; // false = side A down, true = side B down
  sideACook: number; // 0=raw, 1.0=perfect golden, 1.6=burnt, 2.2+=charcoal
  sideBCook: number;
  internalCook: number; // 0..1.5
  riseAmount: number; // 0..1 visual puffiness
  bubbleProgress: number; // 0..1 surface bubbles
  flipCount: number;
  earlyFlipSplat: boolean;
  stuckDamage: number; // 0..1 when flipped with no oil
  landedOnDesk: boolean;
  cookTime: number;

  // Stage 4: Plating
  butterAdded: boolean;
  butterCount: number;
  syrupAdded: boolean;
  syrupDrawPoints: number;
}

export interface DishEvaluation {
  id: string;
  title: string;
  subtitle: string;
  rank: 'S' | 'A' | 'B' | 'C' | '珍';
  stars: number; // 0..5 (supports half stars or integer)
  review: string;
  scores: {
    browning: number; // 0..100
    fluffiness: number; // 0..100
    balance: number; // 0..100
    ironSkill: number; // 0..100
  };
  tags: string[];
  isSuccess: boolean;
}

export interface AlbumEntry {
  id: string;
  title: string;
  rank: DishEvaluation['rank'];
  stars: number;
  hint: string;
  description: string;
  discovered: boolean;
  discoveredAt?: string;
}

export function createInitialCookingState(): CookingState {
  return {
    mixAmount: 0,
    milkAmount: 0,
    eggInBowl: 0,
    eggRemaining: 1,
    isTwinEgg: false,
    eggDroppedOnDesk: false,
    eggShellInBowl: false,
    mixSpilledOnDesk: 0,
    milkSpilledOnDesk: 0,
    mixProgress: 0,
    whiskStrokes: 0,

    heatLevel: 0,
    panTemp: 25,
    maxPanTemp: 25,
    oilAmount: 0,
    oilSpilledOnStove: 0,
    oilFilmQuality: 0,
    heatedToOilPoint: false,
    cooledOnTowel: false,
    cooledProperly: false,
    oilFlareUp: false,

    pouredAmount: 0,
    pouredOutsidePan: 0,
    pourOffsetX: 0,
    pourOffsetZ: 0,
    hasPancakeOnPan: false,
    isFlipped: false,
    sideACook: 0,
    sideBCook: 0,
    internalCook: 0,
    riseAmount: 0,
    bubbleProgress: 0,
    flipCount: 0,
    earlyFlipSplat: false,
    stuckDamage: 0,
    landedOnDesk: false,
    cookTime: 0,

    butterAdded: false,
    butterCount: 0,
    syrupAdded: false,
    syrupDrawPoints: 0,
  };
}

export function classifyBatter(state: CookingState): BatterArchetype {
  const hasMix = state.mixAmount >= 0.04;
  const hasMilk = state.milkAmount >= 0.04;
  const hasEgg = state.eggInBowl >= 1;

  if (!hasMix && !hasMilk && !hasEgg) return 'empty';
  if (!hasMix && !hasMilk && hasEgg) return 'egg_only';
  if (!hasMix && hasMilk && !hasEgg) return 'milk_only';
  if (hasMix && !hasMilk && !hasEgg) return 'mix_only';
  if (!hasEgg && hasMix && hasMilk) return 'no_egg';
  if (!hasMix && hasMilk && hasEgg) return 'egg_only'; // egg+milk = sweet omelet / French toast liquid

  const ratio = state.milkAmount / Math.max(0.15, state.mixAmount);
  if (ratio > 1.75) return 'watery';
  if (ratio < 0.42) return 'thick';
  return 'normal';
}
