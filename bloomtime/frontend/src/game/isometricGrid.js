export const CLEAN_CAMPUS_IMAGE_PATH = '/assets/campus/youcode-campus-storybook-empty.jpg';
export const WORLD_WIDTH = 1376;
export const WORLD_HEIGHT = 768;

/**
 * Calibrated affine isometric basis aligned to the storybook YouCode Youssoufia campus (1376 x 768).
 */
export const CAMPUS_ISO_BASIS = {
  originX: 708,
  originY: 96,
  ux: 26,
  uy: 11.2,
  vx: -26,
  vy: 11.2,
};

export const GRID_COLS = 28;
export const GRID_ROWS = 28;

export const CAMPUS_TERRAIN_MASK = [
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

function decodeMaskChar(ch) {
  if (ch === 'G') return 'GRASS';
  if (ch === 'B') return 'BUILDING';
  if (ch === 'P') return 'PATH';
  return 'RESTRICTED';
}
export const GARDEN_STORAGE_KEY = 'bloomtime_isometric_phase1_v1';

export const PLANT_CATALOG = [
  { id: 'daisy', name: 'Daisy', category: 'FLOWER', xpCost: 5, footprint: 1, description: 'Bright meadow petals earned in a 5-minute sprint.', starterCount: 4 },
  { id: 'tulip', name: 'Tulip', category: 'FLOWER', xpCost: 15, footprint: 1, description: 'Blush spring cup suited for 15-minute focus blocks.', starterCount: 3 },
  { id: 'lavender', name: 'Lavender', category: 'FLOWER', xpCost: 15, footprint: 1, description: 'Calm purple spikes for deep reading and notes.', starterCount: 3 },
  { id: 'rose', name: 'Rose', category: 'FLOWER', xpCost: 25, footprint: 1, description: 'Classic cottagecore bloom for full 25-minute sessions.', starterCount: 2 },
  { id: 'sunflower', name: 'Sunflower', category: 'FLOWER', xpCost: 25, footprint: 1, description: 'Tall golden blossom rewarding sustained focus.', starterCount: 2 },
  { id: 'orchid', name: 'Orchid', category: 'FLOWER', xpCost: 30, footprint: 1, description: 'Delicate violet bloom unlocked at 30 XP.', starterCount: 0 },
  { id: 'lily', name: 'Lily', category: 'FLOWER', xpCost: 35, footprint: 1, description: 'Cream storybook lily unlocked at 35 XP.', starterCount: 0 },
  { id: 'hydrangea', name: 'Hydrangea', category: 'FLOWER', xpCost: 40, footprint: 1, description: 'Lush pastel cluster unlocked at 40 XP.', starterCount: 0 },
  { id: 'poppy', name: 'Poppy', category: 'FLOWER', xpCost: 20, footprint: 1, description: 'Warm coral meadow poppy unlocked at 20 XP.', starterCount: 0 },
  { id: 'lotus', name: 'Lotus', category: 'FLOWER', xpCost: 45, footprint: 1, description: 'Serene pastel blossom unlocked at 45 XP.', starterCount: 0 },
  { id: 'cherry', name: 'Cherry Blossom', category: 'TREE', xpCost: 120, footprint: 2, description: 'Signature pink blossom tree for YouCode lawns (2×2 tiles).', starterCount: 0 },
  { id: 'oak', name: 'Oak Tree', category: 'TREE', xpCost: 90, footprint: 2, description: 'Shady campus oak requiring a 2×2 grass patch.', starterCount: 0 },
  { id: 'olive', name: 'Olive Tree', category: 'TREE', xpCost: 100, footprint: 2, description: 'Moroccan silvery-green olive tree (2×2 tiles).', starterCount: 0 },
  { id: 'lemon', name: 'Lemon Tree', category: 'TREE', xpCost: 110, footprint: 2, description: 'Sunlit citrus tree with bright lemons (2×2 tiles).', starterCount: 0 },
  { id: 'apple', name: 'Apple Tree', category: 'TREE', xpCost: 110, footprint: 2, description: 'Cozy orchard tree with ruby apples (2×2 tiles).', starterCount: 0 },
  { id: 'japanese_maple', name: 'Japanese Maple', category: 'TREE', xpCost: 130, footprint: 2, description: 'Warm coral-crimson maple centerpiece (2×2 tiles).', starterCount: 0 },
  { id: 'willow', name: 'Willow Tree', category: 'TREE', xpCost: 140, footprint: 2, description: 'Soft cascading meadow willow (2×2 tiles).', starterCount: 0 },
  { id: 'bench', name: 'Wooden Bench', category: 'DECORATION', xpCost: 60, footprint: 1, description: 'Cozy wooden seating unlocked at 60 XP.', starterCount: 0 },
  { id: 'lantern', name: 'Garden Lantern', category: 'DECORATION', xpCost: 45, footprint: 1, description: 'Vintage evening path glow unlocked at 45 XP.', starterCount: 0 },
  { id: 'fountain', name: 'Small Fountain', category: 'DECORATION', xpCost: 180, footprint: 2, description: 'Calming courtyard centerpiece unlocked at 180 XP.', starterCount: 0 },
  { id: 'stone_path', name: 'Cobblestone Path', category: 'DECORATION', xpCost: 30, footprint: 1, description: 'Hand-laid stepping stones unlocked at 30 XP.', starterCount: 0 },
  { id: 'fence', name: 'Wooden Fence', category: 'DECORATION', xpCost: 35, footprint: 1, description: 'Charming cottage picket fence unlocked at 35 XP.', starterCount: 0 },
  { id: 'mushroom', name: 'Mushrooms', category: 'DECORATION', xpCost: 25, footprint: 1, description: 'Storybook spotted mushrooms unlocked at 25 XP.', starterCount: 0 },
  { id: 'butterfly', name: 'Butterflies', category: 'DECORATION', xpCost: 75, footprint: 1, description: 'Fluttering pastel companions unlocked at 75 XP.', starterCount: 0 },
  { id: 'pond', name: 'Small Pond', category: 'DECORATION', xpCost: 220, footprint: 2, description: 'Peaceful lily pond unlocked at 220 XP.', starterCount: 0 },
  { id: 'flower_pot', name: 'Flower Pot', category: 'DECORATION', xpCost: 20, footprint: 1, description: 'Terracotta potted blossoms unlocked at 20 XP.', starterCount: 0 },
];

export function getPlantDef(id) {
  return PLANT_CATALOG.find((p) => p.id === id) || PLANT_CATALOG[0];
}

export function gridToScreen(row, col, basis = CAMPUS_ISO_BASIS) {
  return {
    x: basis.originX + col * basis.ux + row * basis.vx,
    y: basis.originY + col * basis.uy + row * basis.vy,
  };
}

export function screenToGrid(x, y, basis = CAMPUS_ISO_BASIS) {
  const dx = x - basis.originX;
  const dy = y - basis.originY;
  const det = basis.ux * basis.vy - basis.uy * basis.vx;
  if (Math.abs(det) < Number.EPSILON) return { row: -1, col: -1 };
  return {
    col: (dx * basis.vy - dy * basis.vx) / det,
    row: (basis.ux * dy - basis.uy * dx) / det,
  };
}

export function getTileDiamond(row, col, basis = CAMPUS_ISO_BASIS) {
  return [
    gridToScreen(row - 0.5, col - 0.5, basis),
    gridToScreen(row - 0.5, col + 0.5, basis),
    gridToScreen(row + 0.5, col + 0.5, basis),
    gridToScreen(row + 0.5, col - 0.5, basis),
  ];
}

export const CAMPUS_ISLAND_POLYGON = [
  { x: 51.4, y: 11.4 },
  { x: 94.4, y: 41.2 },
  { x: 96.2, y: 54.0 },
  { x: 77.0, y: 81.2 },
  { x: 25.5, y: 86.2 },
  { x: 4.8, y: 59.0 },
  { x: 7.0, y: 42.2 },
];

export const CAMPUS_BUILDING_POLYGONS = [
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

export const CAMPUS_PATH_POLYGONS = [
  [
    { x: 25.8, y: 47.8 },
    { x: 32.0, y: 42.5 },
    { x: 36.0, y: 55.5 },
    { x: 33.5, y: 58.2 },
    { x: 26.0, y: 51.0 },
  ],
  [
    { x: 31.5, y: 54.2 },
    { x: 75.8, y: 46.8 },
    { x: 76.5, y: 51.0 },
    { x: 67.0, y: 54.2 },
    { x: 50.0, y: 56.5 },
    { x: 33.0, y: 58.8 },
  ],
  [
    { x: 68.0, y: 42.0 },
    { x: 74.5, y: 45.2 },
    { x: 76.2, y: 48.8 },
    { x: 71.5, y: 51.2 },
  ],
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

export const CAMPUS_RESTRICTED_POLYGONS = [
  [
    { x: 45.5, y: 57.5 },
    { x: 63.2, y: 56.0 },
    { x: 64.0, y: 69.8 },
    { x: 46.0, y: 71.2 },
  ],
];

export function isPointInPolygon(pt, polygon) {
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

export function classifyTerrainAtWorldPoint(x, y) {
  const pct = { x: (x / WORLD_WIDTH) * 100, y: (y / WORLD_HEIGHT) * 100 };
  if (CAMPUS_BUILDING_POLYGONS.some((p) => isPointInPolygon(pct, p))) return 'BUILDING';
  if (!isPointInPolygon(pct, CAMPUS_ISLAND_POLYGON)) return 'RESTRICTED';
  if (CAMPUS_RESTRICTED_POLYGONS.some((p) => isPointInPolygon(pct, p))) return 'RESTRICTED';
  if (CAMPUS_PATH_POLYGONS.some((p) => isPointInPolygon(pct, p))) return 'PATH';
  return 'GRASS';
}

export function getFootprintCoords(row, col, footprint) {
  if (footprint === 1) return [{ row, col }];
  return [
    { row, col },
    { row, col: col + 1 },
    { row: row + 1, col },
    { row: row + 1, col: col + 1 },
  ];
}

export function buildTerrainTiles(plantedObjects = [], basis = CAMPUS_ISO_BASIS) {
  const occupiedMap = new Map();
  for (const obj of plantedObjects) {
    for (const c of getFootprintCoords(obj.row, obj.col, obj.footprint || 1)) {
      occupiedMap.set(`${c.row}_${c.col}`, obj.id);
    }
  }
  const tiles = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const center = gridToScreen(row, col, basis);
      const maskRow = CAMPUS_TERRAIN_MASK[row];
      const terrain =
        basis === CAMPUS_ISO_BASIS && maskRow && maskRow[col]
          ? decodeMaskChar(maskRow[col])
          : classifyTerrainAtWorldPoint(center.x, center.y);
      const plantedObjectId = occupiedMap.get(`${row}_${col}`) || null;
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

export function checkFootprintPlacement(row, col, footprint, tiles, ignoreObjectId = null) {
  const coords = getFootprintCoords(row, col, footprint);
  const footprintTiles = [];
  for (const coord of coords) {
    const tile = tiles.find((t) => t.row === coord.row && t.col === coord.col);
    if (!tile) return { valid: false, reason: 'Outside the campus grounds', footprintTiles };
    footprintTiles.push(tile);
    if (tile.terrain === 'BUILDING') return { valid: false, reason: 'Cannot plant on the YouCode building', footprintTiles };
    if (tile.terrain === 'PATH') return { valid: false, reason: 'Cannot plant on pedestrian walkways', footprintTiles };
    if (tile.terrain !== 'GRASS') return { valid: false, reason: 'Reserved campus area', footprintTiles };
    if (tile.occupied && tile.plantedObjectId !== ignoreObjectId) return { valid: false, reason: 'Tile already occupied', footprintTiles };
  }
  return { valid: true, reason: footprint === 2 ? 'Ready to plant tree (2×2)' : 'Ready to plant', footprintTiles };
}

export function createInitialGardenState() {
  const inventory = {};
  for (const p of PLANT_CATALOG) {
    if (p.starterCount > 0) inventory[p.id] = p.starterCount;
  }
  return {
    version: 1,
    xp: 0,
    focusMinutes: 0,
    sessionsCompleted: 0,
    inventory,
    plantedObjects: [],
    lastSavedAt: null,
  };
}

export function computeIsoGardenLevel(xp) {
  if (xp >= 400) return { level: 5, title: 'Campus Architect', progressPct: 100 };
  if (xp >= 200) return { level: 4, title: 'Bloom Master', progressPct: Math.round(((xp - 200) / 200) * 100) };
  if (xp >= 100) return { level: 3, title: 'Botanist', progressPct: Math.round(((xp - 100) / 100) * 100) };
  if (xp >= 30) return { level: 2, title: 'Gardener', progressPct: Math.round(((xp - 30) / 70) * 100) };
  return { level: 1, title: 'Seedling', progressPct: Math.round((xp / 30) * 100) };
}

export function loadGardenState() {
  if (typeof window === 'undefined' || !window.localStorage) return createInitialGardenState();
  try {
    const raw = window.localStorage.getItem(GARDEN_STORAGE_KEY);
    if (!raw) return createInitialGardenState();
    const parsed = JSON.parse(raw);
    if (parsed.version !== 1 || !Array.isArray(parsed.plantedObjects) || typeof parsed.inventory !== 'object') {
      return createInitialGardenState();
    }
    return parsed;
  } catch {
    return createInitialGardenState();
  }
}

export function saveGardenState(state) {
  const stamped = { ...state, lastSavedAt: new Date().toISOString() };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage quota errors
    }
  }
  return stamped;
}
