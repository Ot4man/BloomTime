export const CLEAN_CAMPUS_IMAGE_PATH = '/assets/campus/youcode-campus-storybook-empty.jpg';
export const WORLD_WIDTH = 1376;
export const WORLD_HEIGHT = 768;

export type TerrainType = 'GRASS' | 'PATH' | 'BUILDING' | 'RESTRICTED';
export type PlantCategory = 'FLOWER' | 'TREE' | 'DECORATION';

export type PlantId =
  | 'daisy'
  | 'tulip'
  | 'lavender'
  | 'rose'
  | 'sunflower'
  | 'orchid'
  | 'lily'
  | 'hydrangea'
  | 'poppy'
  | 'lotus'
  | 'oak'
  | 'olive'
  | 'lemon'
  | 'apple'
  | 'cherry'
  | 'japanese_maple'
  | 'willow'
  | 'fountain'
  | 'bench'
  | 'lantern'
  | 'pond'
  | 'butterfly'
  | 'stone_path'
  | 'fence'
  | 'mushroom'
  | 'flower_pot';

export interface PlantDefinition {
  id: PlantId;
  name: string;
  category: PlantCategory;
  xpCost: number;
  footprint: 1 | 2;
  description: string;
  accentColor: string;
  starterCount: number;
  lockedInPhase1: boolean;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface IsoBasis {
  originX: number;
  originY: number;
  ux: number; // column vector x
  uy: number; // column vector y
  vx: number; // row vector x
  vy: number; // row vector y
}

/**
 * Calibrated symmetric isometric basis aligned to the hand-painted storybook
 * YouCode Youssoufia campus (1376 x 768). Parallel to the upper-left and
 * upper-right stone perimeter walls so diamond tiles wrap cleanly around
 * all 360 degrees of the campus lawn.
 */
export const CAMPUS_ISO_BASIS: IsoBasis = {
  originX: 708,
  originY: 96,
  ux: 26,
  uy: 11.2,
  vx: -26,
  vy: 11.2,
};

export const GRID_COLS = 28;
export const GRID_ROWS = 28;

/**
 * Pixel-verified terrain mask for the clean 1376x768 storybook campus image
 * (G = safe pure grass lawn, P = walkway/curb/border, B = building, R = reserved/outside/sign).
 * Checked across 4 diamond corners + edge midpoints + center with strict inset buffer.
 */
export const CAMPUS_TERRAIN_MASK: string[] = [
  'PPGGGGGGGGGGGGGGGGGGGGGPRRRR',
  'GGGGGPPPBBBBPGGGGGGGGGGGPRRR',
  'GGPBBBBBBBBBBPGGGGGGGGGGGPRR',
  'GGPBBBBBBBBBBBPGGPGGGPGGGGPR',
  'GGBBBBBBBBBBBBBPGPPGGGGGGGPR',
  'GPBBBBBBBBBBBBBBPPPGGGGGGGGR',
  'GBBBBBBBBBBBBBBBBPPPPGGGGGPP',
  'PBBBBBBBBBBBBBBBBBPPPGGGGGPP',
  'PBBBBBBBBBBBBBBBBBPPPGGGGGPP',
  'BBBBBBBBBBBBBBBBBPPPPGGGGGPG',
  'BBBBBBBBBBBBBBBBBPPPGGGGGGGG',
  'BBBBBBBBBBBBBBBBBPPPPPPGGGGG',
  'PBBBBBBBBBBBBBBBBPRPPPPPPGGG',
  'GPBBBBBBBBBBBBBBPPRRPPPPPPGG',
  'GGPBBBBBBBBBBBBPPRRRRPPPPPPG',
  'GGGPBBBBBBBBBBPPRRRRRRPPPPPG',
  'GGGGPBBBBBBBBPPRRRRRRRRPPPPP',
  'GGGGGPBBBBBBPPRRRRRRRRRPPPPP',
  'GGGGGPPBBBBBPPPRRRRRRRPPPPPP',
  'GGGGPPPPPPPPPPGGRRRRRPGPPPPP',
  'GGGGPPPPPPPPPGGPGPRRPGGPPPPP',
  'GGGGGGGGPPPPPGGGGGPRGGGGPPPP',
  'GGGGGGGPGGPPGGGGGGGGGGGGPPPR',
  'PGGGGGGGGGGGGGGGGPGGGGGGPPRR',
  'RGGGGGGGGGGGGGGGGGGGGGGGPRRR',
  'RPGGGGGPGGGGPGGGGGGGGGGGRRRR',
  'RRPGGPGGGGGGPGGGGPPGGGGPRRRR',
  'RRRPGGGGGGGGGGGGGPPGGGPRRRRR',
];

function decodeMaskChar(ch: string): TerrainType {
  if (ch === 'G') return 'GRASS';
  if (ch === 'B') return 'BUILDING';
  if (ch === 'P') return 'PATH';
  return 'RESTRICTED';
}

export interface IsoTile {
  id: string;
  row: number;
  col: number;
  screenX: number;
  screenY: number;
  terrain: TerrainType;
  available: boolean;
  occupied: boolean;
  canPlant: boolean;
  plantedObjectId: string | null;
}

export interface PlantedObject {
  id: string;
  plantId: PlantId;
  row: number;
  col: number;
  footprint: 1 | 2;
  plantedAt: string;
}

export interface GardenSaveState {
  version: 1;
  xp: number;
  focusMinutes: number;
  sessionsCompleted: number;
  inventory: Partial<Record<PlantId, number>>;
  plantedObjects: PlantedObject[];
  lastSavedAt: string | null;
}

export const GARDEN_STORAGE_KEY = 'bloomtime_isometric_phase1_v1';

export const PLANT_CATALOG: PlantDefinition[] = [
  // Flowers (1x1)
  {
    id: 'daisy',
    name: 'Daisy',
    category: 'FLOWER',
    xpCost: 5,
    footprint: 1,
    description: 'Bright meadow petals earned in a 5-minute sprint.',
    accentColor: '#F2BE3E',
    starterCount: 4,
    lockedInPhase1: false,
  },
  {
    id: 'tulip',
    name: 'Tulip',
    category: 'FLOWER',
    xpCost: 15,
    footprint: 1,
    description: 'Blush spring cup suited for 15-minute focus blocks.',
    accentColor: '#E98DA9',
    starterCount: 3,
    lockedInPhase1: false,
  },
  {
    id: 'lavender',
    name: 'Lavender',
    category: 'FLOWER',
    xpCost: 15,
    footprint: 1,
    description: 'Calm purple spikes for deep reading and notes.',
    accentColor: '#A187CA',
    starterCount: 3,
    lockedInPhase1: false,
  },
  {
    id: 'rose',
    name: 'Rose',
    category: 'FLOWER',
    xpCost: 25,
    footprint: 1,
    description: 'Classic cottagecore bloom for full 25-minute sessions.',
    accentColor: '#D97396',
    starterCount: 2,
    lockedInPhase1: false,
  },
  {
    id: 'sunflower',
    name: 'Sunflower',
    category: 'FLOWER',
    xpCost: 25,
    footprint: 1,
    description: 'Tall golden blossom rewarding sustained focus.',
    accentColor: '#F0B62E',
    starterCount: 2,
    lockedInPhase1: false,
  },
  {
    id: 'orchid',
    name: 'Orchid',
    category: 'FLOWER',
    xpCost: 30,
    footprint: 1,
    description: 'Delicate violet bloom unlocked at 30 XP.',
    accentColor: '#B978C6',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'lily',
    name: 'Lily',
    category: 'FLOWER',
    xpCost: 35,
    footprint: 1,
    description: 'Cream storybook lily unlocked at 35 XP.',
    accentColor: '#FFF5DF',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'hydrangea',
    name: 'Hydrangea',
    category: 'FLOWER',
    xpCost: 40,
    footprint: 1,
    description: 'Lush pastel cluster unlocked at 40 XP.',
    accentColor: '#C8B6DF',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'poppy',
    name: 'Poppy',
    category: 'FLOWER',
    xpCost: 20,
    footprint: 1,
    description: 'Warm coral meadow poppy unlocked at 20 XP.',
    accentColor: '#E57A66',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'lotus',
    name: 'Lotus',
    category: 'FLOWER',
    xpCost: 45,
    footprint: 1,
    description: 'Serene pastel blossom unlocked at 45 XP.',
    accentColor: '#F3B8CB',
    starterCount: 0,
    lockedInPhase1: true,
  },

  // Trees (2x2 multi-tile occupancy supported)
  {
    id: 'cherry',
    name: 'Cherry Blossom',
    category: 'TREE',
    xpCost: 120,
    footprint: 2,
    description: 'Signature pink blossom tree for YouCode lawns (2×2 tiles).',
    accentColor: '#F3B8CB',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'oak',
    name: 'Oak Tree',
    category: 'TREE',
    xpCost: 90,
    footprint: 2,
    description: 'Shady campus oak requiring a 2×2 grass patch.',
    accentColor: '#718F43',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'olive',
    name: 'Olive Tree',
    category: 'TREE',
    xpCost: 100,
    footprint: 2,
    description: 'Moroccan silvery-green olive tree (2×2 tiles).',
    accentColor: '#A8BFA0',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'lemon',
    name: 'Lemon Tree',
    category: 'TREE',
    xpCost: 110,
    footprint: 2,
    description: 'Sunlit citrus tree with bright lemons (2×2 tiles).',
    accentColor: '#F2CA46',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'apple',
    name: 'Apple Tree',
    category: 'TREE',
    xpCost: 110,
    footprint: 2,
    description: 'Cozy orchard tree with ruby apples (2×2 tiles).',
    accentColor: '#D4655C',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'japanese_maple',
    name: 'Japanese Maple',
    category: 'TREE',
    xpCost: 130,
    footprint: 2,
    description: 'Warm coral-crimson maple centerpiece (2×2 tiles).',
    accentColor: '#D46A56',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'willow',
    name: 'Willow Tree',
    category: 'TREE',
    xpCost: 140,
    footprint: 2,
    description: 'Soft cascading meadow willow (2×2 tiles).',
    accentColor: '#9BB87A',
    starterCount: 0,
    lockedInPhase1: true,
  },

  // Future Decorations (locked preview items)
  {
    id: 'bench',
    name: 'Wooden Bench',
    category: 'DECORATION',
    xpCost: 60,
    footprint: 1,
    description: 'Cozy wooden seating unlocked at 60 XP.',
    accentColor: '#927052',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'lantern',
    name: 'Garden Lantern',
    category: 'DECORATION',
    xpCost: 45,
    footprint: 1,
    description: 'Vintage evening path glow unlocked at 45 XP.',
    accentColor: '#E6B45A',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'fountain',
    name: 'Small Fountain',
    category: 'DECORATION',
    xpCost: 180,
    footprint: 2,
    description: 'Calming courtyard centerpiece unlocked at 180 XP.',
    accentColor: '#89BAC8',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'stone_path',
    name: 'Cobblestone Path',
    category: 'DECORATION',
    xpCost: 30,
    footprint: 1,
    description: 'Hand-laid stepping stones unlocked at 30 XP.',
    accentColor: '#B5AEA3',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'fence',
    name: 'Wooden Fence',
    category: 'DECORATION',
    xpCost: 35,
    footprint: 1,
    description: 'Charming cottage picket fence unlocked at 35 XP.',
    accentColor: '#927052',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'mushroom',
    name: 'Mushrooms',
    category: 'DECORATION',
    xpCost: 25,
    footprint: 1,
    description: 'Storybook spotted mushrooms unlocked at 25 XP.',
    accentColor: '#D66D5E',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'butterfly',
    name: 'Butterflies',
    category: 'DECORATION',
    xpCost: 75,
    footprint: 1,
    description: 'Fluttering pastel companions unlocked at 75 XP.',
    accentColor: '#C8B6DF',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'pond',
    name: 'Small Pond',
    category: 'DECORATION',
    xpCost: 220,
    footprint: 2,
    description: 'Peaceful lily pond unlocked at 220 XP.',
    accentColor: '#6EA8B8',
    starterCount: 0,
    lockedInPhase1: true,
  },
  {
    id: 'flower_pot',
    name: 'Flower Pot',
    category: 'DECORATION',
    xpCost: 20,
    footprint: 1,
    description: 'Terracotta potted blossoms unlocked at 20 XP.',
    accentColor: '#C9835D',
    starterCount: 0,
    lockedInPhase1: true,
  },
];

export function getPlantDef(id: PlantId): PlantDefinition {
  return PLANT_CATALOG.find((p) => p.id === id) ?? PLANT_CATALOG[0];
}

/**
 * Forward projection: converts (row, col) grid coordinates into world pixel coordinates.
 */
export function gridToScreen(row: number, col: number, basis: IsoBasis = CAMPUS_ISO_BASIS): Point2D {
  return {
    x: basis.originX + col * basis.ux + row * basis.vx,
    y: basis.originY + col * basis.uy + row * basis.vy,
  };
}

/**
 * Exact inverse transformation using the 2x2 basis determinant.
 * Returns continuous (row, col) so callers can round/floor to the exact clicked diamond.
 */
export function screenToGrid(x: number, y: number, basis: IsoBasis = CAMPUS_ISO_BASIS): { row: number; col: number } {
  const dx = x - basis.originX;
  const dy = y - basis.originY;
  const det = basis.ux * basis.vy - basis.uy * basis.vx;
  if (Math.abs(det) < Number.EPSILON) {
    return { row: -1, col: -1 };
  }
  const col = (dx * basis.vy - dy * basis.vx) / det;
  const row = (basis.ux * dy - basis.uy * dx) / det;
  return { row, col };
}

/**
 * Returns the 4 pixel corners of a diamond tile centered at (row, col).
 */
export function getTileDiamond(row: number, col: number, basis: IsoBasis = CAMPUS_ISO_BASIS): Point2D[] {
  return [
    gridToScreen(row - 0.5, col - 0.5, basis),
    gridToScreen(row - 0.5, col + 0.5, basis),
    gridToScreen(row + 0.5, col + 0.5, basis),
    gridToScreen(row + 0.5, col - 0.5, basis),
  ];
}

/**
 * Normalized polygons (0..100%) describing the clean storybook YouCode Youssoufia
 * campus (1376x768) so every point is classified accurately.
 */
export const CAMPUS_ISLAND_POLYGON: Point2D[] = [
  { x: 51.4, y: 11.4 },
  { x: 94.4, y: 41.2 },
  { x: 96.2, y: 54.0 },
  { x: 77.0, y: 81.2 },
  { x: 25.5, y: 86.2 },
  { x: 4.8, y: 59.0 },
  { x: 7.0, y: 42.2 },
];

export const CAMPUS_BUILDING_POLYGONS: Point2D[][] = [
  [
    { x: 29.8, y: 26.8 },
    { x: 53.2, y: 18.8 },
    { x: 72.0, y: 29.8 },
    { x: 72.2, y: 47.0 },
    { x: 61.5, y: 53.2 },
    { x: 35.5, y: 55.2 },
    { x: 29.8, y: 49.0 },
  ],
];

export const CAMPUS_PATH_POLYGONS: Point2D[][] = [
  // Left perimeter walkway
  [
    { x: 25.8, y: 47.8 },
    { x: 32.0, y: 42.5 },
    { x: 36.0, y: 55.5 },
    { x: 33.5, y: 58.2 },
    { x: 26.0, y: 51.0 },
  ],
  // Front horizontal walkway hugging building
  [
    { x: 31.5, y: 54.2 },
    { x: 75.8, y: 46.8 },
    { x: 76.5, y: 51.0 },
    { x: 67.0, y: 54.2 },
    { x: 50.0, y: 56.5 },
    { x: 33.0, y: 58.8 },
  ],
  // Right diagonal wing path
  [
    { x: 68.0, y: 42.0 },
    { x: 74.5, y: 45.2 },
    { x: 76.2, y: 48.8 },
    { x: 71.5, y: 51.2 },
  ],
  // Curved cobblestone entrance walkway sweeping down to front-right curb
  [
    { x: 60.0, y: 51.5 },
    { x: 66.5, y: 53.5 },
    { x: 70.2, y: 60.0 },
    { x: 69.0, y: 68.5 },
    { x: 62.2, y: 77.5 },
    { x: 56.8, y: 84.5 },
    { x: 52.2, y: 85.0 },
    { x: 57.8, y: 76.2 },
    { x: 63.2, y: 67.5 },
    { x: 63.5, y: 60.5 },
    { x: 60.2, y: 55.8 },
    { x: 56.5, y: 54.0 },
  ],
];

export const CAMPUS_RESTRICTED_POLYGONS: Point2D[][] = [
  // Permanent "YouCode Youssoufia" 3D monument sign base on clean lawn
  [
    { x: 45.5, y: 57.5 },
    { x: 63.2, y: 56.0 },
    { x: 64.0, y: 69.8 },
    { x: 46.0, y: 71.2 },
  ],
];

export function isPointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function classifyTerrainAtWorldPoint(x: number, y: number): TerrainType {
  const pct = {
    x: (x / WORLD_WIDTH) * 100,
    y: (y / WORLD_HEIGHT) * 100,
  };

  if (CAMPUS_BUILDING_POLYGONS.some((p) => isPointInPolygon(pct, p))) {
    return 'BUILDING';
  }
  if (!isPointInPolygon(pct, CAMPUS_ISLAND_POLYGON)) {
    return 'RESTRICTED';
  }
  if (CAMPUS_RESTRICTED_POLYGONS.some((p) => isPointInPolygon(pct, p))) {
    return 'RESTRICTED';
  }
  if (CAMPUS_PATH_POLYGONS.some((p) => isPointInPolygon(pct, p))) {
    return 'PATH';
  }
  return 'GRASS';
}

export function getFootprintCoords(row: number, col: number, footprint: 1 | 2): { row: number; col: number }[] {
  if (footprint === 1) return [{ row, col }];
  return [
    { row, col },
    { row, col: col + 1 },
    { row: row + 1, col },
    { row: row + 1, col: col + 1 },
  ];
}

export function buildTerrainTiles(
  plantedObjects: PlantedObject[] = [],
  basis: IsoBasis = CAMPUS_ISO_BASIS,
): IsoTile[] {
  const occupiedMap = new Map<string, string>();
  for (const obj of plantedObjects) {
    for (const c of getFootprintCoords(obj.row, obj.col, obj.footprint)) {
      occupiedMap.set(`${c.row}_${c.col}`, obj.id);
    }
  }

  const tiles: IsoTile[] = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const center = gridToScreen(row, col, basis);
      const maskRow = CAMPUS_TERRAIN_MASK[row];
      const terrain =
        basis === CAMPUS_ISO_BASIS && maskRow && maskRow[col]
          ? decodeMaskChar(maskRow[col])
          : classifyTerrainAtWorldPoint(center.x, center.y);
      const plantedObjectId = occupiedMap.get(`${row}_${col}`) ?? null;
      const occupied = plantedObjectId !== null;
      const available = terrain === 'GRASS';
      tiles.push({
        id: `t_${row}_${col}`,
        row,
        col,
        screenX: Math.round(center.x * 10) / 10,
        screenY: Math.round(center.y * 10) / 10,
        terrain,
        available,
        occupied,
        canPlant: available && !occupied,
        plantedObjectId,
      });
    }
  }
  return tiles;
}

export function checkFootprintPlacement(
  row: number,
  col: number,
  footprint: 1 | 2,
  tiles: IsoTile[],
  ignoreObjectId: string | null = null,
): { valid: boolean; reason: string; footprintTiles: IsoTile[] } {
  const coords = getFootprintCoords(row, col, footprint);
  const footprintTiles: IsoTile[] = [];

  for (const coord of coords) {
    const tile = tiles.find((t) => t.row === coord.row && t.col === coord.col);
    if (!tile) {
      return { valid: false, reason: 'Outside the campus grounds', footprintTiles };
    }
    footprintTiles.push(tile);
    if (tile.terrain === 'BUILDING') {
      return { valid: false, reason: 'Cannot plant on the YouCode building', footprintTiles };
    }
    if (tile.terrain === 'PATH') {
      return { valid: false, reason: 'Cannot plant on pedestrian walkways', footprintTiles };
    }
    if (tile.terrain !== 'GRASS') {
      return { valid: false, reason: 'Reserved campus area', footprintTiles };
    }
    if (tile.occupied && tile.plantedObjectId !== ignoreObjectId) {
      return { valid: false, reason: 'Tile already occupied', footprintTiles };
    }
  }

  return {
    valid: true,
    reason: footprint === 2 ? 'Ready to plant tree (2×2 grass patch)' : 'Ready to plant',
    footprintTiles,
  };
}

export function createInitialGardenState(): GardenSaveState {
  const inventory: Partial<Record<PlantId, number>> = {};
  for (const p of PLANT_CATALOG) {
    if (p.starterCount > 0) {
      inventory[p.id] = p.starterCount;
    }
  }
  return {
    version: 1,
    xp: 0,
    focusMinutes: 0,
    sessionsCompleted: 0,
    inventory,
    // Strictly EMPTY campus on initial load: zero pre-planted flowers or trees.
    plantedObjects: [],
    lastSavedAt: null,
  };
}

export function computeIsoGardenLevel(xp: number): { level: number; title: string; progressPct: number } {
  if (xp >= 400) return { level: 5, title: 'Campus Architect', progressPct: 100 };
  if (xp >= 200) return { level: 4, title: 'Bloom Master', progressPct: Math.round(((xp - 200) / 200) * 100) };
  if (xp >= 100) return { level: 3, title: 'Botanist', progressPct: Math.round(((xp - 100) / 100) * 100) };
  if (xp >= 30) return { level: 2, title: 'Gardener', progressPct: Math.round(((xp - 30) / 70) * 100) };
  return { level: 1, title: 'Seedling', progressPct: Math.round((xp / 30) * 100) };
}

export function loadGardenState(): GardenSaveState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialGardenState();
  }
  try {
    const raw = window.localStorage.getItem(GARDEN_STORAGE_KEY);
    if (!raw) return createInitialGardenState();
    const parsed = JSON.parse(raw) as Partial<GardenSaveState>;
    if (parsed.version !== 1 || !Array.isArray(parsed.plantedObjects) || typeof parsed.inventory !== 'object') {
      return createInitialGardenState();
    }
    return {
      version: 1,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      focusMinutes: typeof parsed.focusMinutes === 'number' ? parsed.focusMinutes : 0,
      sessionsCompleted: typeof parsed.sessionsCompleted === 'number' ? parsed.sessionsCompleted : 0,
      inventory: parsed.inventory ?? {},
      plantedObjects: parsed.plantedObjects.filter(
        (obj): obj is PlantedObject =>
          Boolean(obj) &&
          typeof obj.id === 'string' &&
          typeof obj.plantId === 'string' &&
          typeof obj.row === 'number' &&
          typeof obj.col === 'number',
      ),
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
    };
  } catch {
    return createInitialGardenState();
  }
}

export function saveGardenState(state: GardenSaveState): GardenSaveState {
  const stamped: GardenSaveState = {
    ...state,
    lastSavedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
    }
  }
  return stamped;
}
