import type { FlowerSlug } from './flowers';

export const CAMPUS_IMAGE_PATH =
  '/assets/aistudio/YouCode_Youssoufia_Garden_Campus_f9d7cbe0.png';
export const CAMPUS_ASPECT_WIDTH = 1672;
export const CAMPUS_ASPECT_HEIGHT = 941;
export const MIN_FLOWER_SPACING_PCT = 3.2;

export interface PointPct {
  x: number;
  y: number;
}

export interface PlantingZoneDef {
  id: string;
  label: string;
  polygon: PointPct[];
  suggestedPlots: PointPct[];
}

export interface ObstacleExclusion {
  id: string;
  label: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export type RarityTier = 'Common' | 'Uncommon' | 'Rare';
export type EarnedFlowerStatus = 'AVAILABLE' | 'PLANTED';

export interface EarnedFlower {
  id: string;
  flowerSlug: FlowerSlug;
  flowerName: string;
  rarity: RarityTier;
  focusMinutes: 5 | 15 | 25;
  activity: string;
  earnedAt: string;
  plantedAt: string | null;
  status: EarnedFlowerStatus;
  zoneId: string | null;
  x: number | null;
  y: number | null;
  sessionId: string;
}

export interface GardenLevelInfo {
  level: number;
  title: string;
  xp: number;
  nextLevelXp: number;
  progressPct: number;
}

/**
 * Valid open green lawn polygons on the YouCode Youssoufia 1672x941 campus image.
 * Coordinates are normalized percentages (0..100) so flowers stay anchored on every viewport size.
 */
export const CAMPUS_PLANTING_ZONES: PlantingZoneDef[] = [
  {
    id: 'west-meadow',
    label: 'West Cherry Lawn',
    polygon: [
      { x: 7.0, y: 57.5 },
      { x: 13.0, y: 50.0 },
      { x: 18.0, y: 52.5 },
      { x: 25.0, y: 60.5 },
      { x: 27.5, y: 67.5 },
      { x: 29.8, y: 76.5 },
      { x: 27.5, y: 84.5 },
      { x: 21.0, y: 78.5 },
      { x: 13.0, y: 68.0 },
      { x: 7.5, y: 60.5 },
    ],
    suggestedPlots: [
      { x: 18.5, y: 59.5 },
      { x: 15.5, y: 64.5 },
      { x: 22.0, y: 66.0 },
      { x: 23.0, y: 72.5 },
      { x: 19.5, y: 70.0 },
    ],
  },
  {
    id: 'front-meadow',
    label: 'YouCode Front Meadow',
    polygon: [
      { x: 29.2, y: 75.5 },
      { x: 35.8, y: 73.2 },
      { x: 43.0, y: 74.8 },
      { x: 54.5, y: 75.8 },
      { x: 66.0, y: 74.0 },
      { x: 72.8, y: 69.2 },
      { x: 75.5, y: 62.5 },
      { x: 77.6, y: 64.5 },
      { x: 76.5, y: 70.5 },
      { x: 72.0, y: 76.5 },
      { x: 64.0, y: 82.0 },
      { x: 54.0, y: 86.2 },
      { x: 43.0, y: 89.2 },
      { x: 34.0, y: 90.8 },
      { x: 29.5, y: 85.0 },
    ],
    suggestedPlots: [
      { x: 34.5, y: 79.5 },
      { x: 40.5, y: 81.5 },
      { x: 49.0, y: 81.5 },
      { x: 57.5, y: 80.5 },
      { x: 64.5, y: 77.8 },
      { x: 71.0, y: 73.5 },
      { x: 39.0, y: 86.0 },
      { x: 52.0, y: 84.5 },
    ],
  },
  {
    id: 'center-north-lawn',
    label: 'Courtyard North Strip',
    polygon: [
      { x: 26.8, y: 61.5 },
      { x: 31.8, y: 58.2 },
      { x: 38.8, y: 56.2 },
      { x: 48.0, y: 54.8 },
      { x: 57.5, y: 53.8 },
      { x: 65.5, y: 54.5 },
      { x: 71.5, y: 57.0 },
      { x: 71.8, y: 59.4 },
      { x: 64.2, y: 57.5 },
      { x: 53.5, y: 56.8 },
      { x: 42.5, y: 58.2 },
      { x: 35.0, y: 61.5 },
      { x: 28.5, y: 66.0 },
    ],
    suggestedPlots: [
      { x: 31.8, y: 60.8 },
      { x: 40.5, y: 57.5 },
      { x: 50.5, y: 55.5 },
      { x: 61.0, y: 55.2 },
      { x: 68.5, y: 57.2 },
    ],
  },
  {
    id: 'east-terrace',
    label: 'East Terrace Lawn',
    polygon: [
      { x: 80.2, y: 52.8 },
      { x: 84.2, y: 49.0 },
      { x: 89.8, y: 50.2 },
      { x: 94.8, y: 53.8 },
      { x: 88.2, y: 60.8 },
      { x: 83.2, y: 57.5 },
    ],
    suggestedPlots: [
      { x: 82.8, y: 53.5 },
      { x: 89.5, y: 52.5 },
      { x: 86.2, y: 57.8 },
    ],
  },
];

/**
 * Explicit elliptical exclusion regions calibrated against the 1672x941 coordinate grid
 * for trees, lamps, benches, existing shrubs, and the central YouCode Youssoufia sign.
 */
export const CAMPUS_OBSTACLES: ObstacleExclusion[] = [
  { id: 'sign-island', label: 'YouCode Sign', x: 54.0, y: 66.2, rx: 16.2, ry: 8.8 },
  { id: 'cherry-tree', label: 'Cherry Tree', x: 8.6, y: 52.0, rx: 2.8, ry: 2.8 },
  { id: 'west-bench', label: 'West Bench', x: 14.8, y: 55.2, rx: 3.4, ry: 3.2 },
  { id: 'east-bench', label: 'East Bench', x: 86.4, y: 54.8, rx: 3.4, ry: 3.2 },
  { id: 'lamp-far-left', label: 'Lamp', x: 4.5, y: 54.2, rx: 1.6, ry: 2.2 },
  { id: 'lamp-left-walk', label: 'Lamp', x: 26.6, y: 58.0, rx: 1.7, ry: 2.2 },
  { id: 'lamp-front-left', label: 'Lamp', x: 20.4, y: 78.2, rx: 1.8, ry: 2.6 },
  { id: 'lamp-front-center', label: 'Lamp', x: 44.5, y: 88.2, rx: 1.8, ry: 2.6 },
  { id: 'lamp-front-right', label: 'Lamp', x: 77.1, y: 69.2, rx: 1.8, ry: 2.6 },
  { id: 'lamp-east-walk', label: 'Lamp', x: 77.2, y: 51.8, rx: 1.5, ry: 2.0 },
  { id: 'lamp-far-right', label: 'Lamp', x: 95.3, y: 55.2, rx: 1.5, ry: 2.2 },
  { id: 'bush-sw-1', label: 'Shrub', x: 18.0, y: 77.8, rx: 2.2, ry: 2.2 },
  { id: 'bush-sw-2', label: 'Shrub', x: 24.4, y: 82.0, rx: 2.8, ry: 2.6 },
  { id: 'bush-sw-3', label: 'Shrub', x: 31.2, y: 88.0, rx: 4.8, ry: 3.2 },
  { id: 'bush-east', label: 'Shrub', x: 90.0, y: 60.0, rx: 3.2, ry: 2.8 },
  { id: 'bush-east-right', label: 'Shrub', x: 93.5, y: 57.5, rx: 2.5, ry: 2.2 },
];

export function isPointInPolygon(point: PointPct, polygon: PointPct[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

export function findContainingZone(point: PointPct): PlantingZoneDef | null {
  for (const zone of CAMPUS_PLANTING_ZONES) {
    if (isPointInPolygon(point, zone.polygon)) {
      return zone;
    }
  }
  return null;
}

export function isInsideObstacle(point: PointPct): boolean {
  return CAMPUS_OBSTACLES.some((obs) => {
    const dx = (point.x - obs.x) / obs.rx;
    const dy = (point.y - obs.y) / obs.ry;
    return dx * dx + dy * dy <= 1;
  });
}

export interface PlacementCheck {
  valid: boolean;
  zoneId: string | null;
  reason: string;
}

export function validatePlacement(
  point: PointPct,
  plantedFlowers: EarnedFlower[],
  ignoreFlowerId: string | null = null,
  minSpacingPct = MIN_FLOWER_SPACING_PCT,
): PlacementCheck {
  if (point.x < 0 || point.x > 100 || point.y < 0 || point.y > 100) {
    return { valid: false, zoneId: null, reason: 'Outside the campus grounds' };
  }

  const zone = findContainingZone(point);
  if (!zone) {
    return {
      valid: false,
      zoneId: null,
      reason: 'Plant only inside the highlighted green lawn zones',
    };
  }

  if (isInsideObstacle(point)) {
    return {
      valid: false,
      zoneId: zone.id,
      reason: 'Too close to a bench, lamp, sign, or shrub',
    };
  }

  const overlaps = plantedFlowers.some((flower) => {
    if (flower.status !== 'PLANTED' || flower.id === ignoreFlowerId) return false;
    if (flower.x === null || flower.y === null) return false;
    const dx = flower.x - point.x;
    const dy = (flower.y - point.y) * (CAMPUS_ASPECT_WIDTH / CAMPUS_ASPECT_HEIGHT) * 0.72;
    return Math.hypot(dx, dy) < minSpacingPct;
  });

  if (overlaps) {
    return {
      valid: false,
      zoneId: zone.id,
      reason: 'Too close to another planted flower',
    };
  }

  return { valid: true, zoneId: zone.id, reason: `Ready to plant in ${zone.label}` };
}

/**
 * Computes perspective scale so flowers in the foreground (larger y) look slightly
 * closer/larger than flowers near the back of the YouCode campus.
 */
export function getPerspectiveScale(yPct: number): number {
  const normalized = Math.max(0, Math.min(1, (yPct - 50) / 42));
  return Math.round((0.76 + normalized * 0.42) * 100) / 100;
}

export function getDepthZIndex(yPct: number): number {
  return Math.round(yPct * 10);
}

export function computeGardenLevel(totalFocusMinutes: number): GardenLevelInfo {
  const xp = totalFocusMinutes * 10;
  if (xp >= 1500) {
    return { level: 4, title: 'Bloom Master', xp, nextLevelXp: 1500, progressPct: 100 };
  }
  if (xp >= 700) {
    const pct = Math.round(((xp - 700) / (1500 - 700)) * 100);
    return { level: 3, title: 'Botanist', xp, nextLevelXp: 1500, progressPct: pct };
  }
  if (xp >= 250) {
    const pct = Math.round(((xp - 250) / (700 - 250)) * 100);
    return { level: 2, title: 'Gardener', xp, nextLevelXp: 700, progressPct: pct };
  }
  const pct = Math.round((xp / 250) * 100);
  return { level: 1, title: 'Seedling', xp, nextLevelXp: 250, progressPct: pct };
}

/**
 * Clearly labeled Phase 1 demonstration dataset so users can immediately test
 * planting, depth scaling, moving flowers, and inspecting achievements.
 */
export const MOCK_PHASE1_FLOWERS: EarnedFlower[] = [
  {
    id: 'mock-planted-1',
    flowerSlug: 'rose',
    flowerName: 'Rose',
    rarity: 'Common',
    focusMinutes: 25,
    activity: 'Learning Spring Boot',
    earnedAt: '2026-12-21T10:00:00.000Z',
    plantedAt: '2026-12-21T10:26:00.000Z',
    status: 'PLANTED',
    zoneId: 'front-meadow',
    x: 34.8,
    y: 80.5,
    sessionId: 'demo-session-1',
  },
  {
    id: 'mock-planted-2',
    flowerSlug: 'sunflower',
    flowerName: 'Sunflower',
    rarity: 'Uncommon',
    focusMinutes: 25,
    activity: 'PostgreSQL Schema Design',
    earnedAt: '2026-12-21T14:00:00.000Z',
    plantedAt: '2026-12-21T14:26:00.000Z',
    status: 'PLANTED',
    zoneId: 'front-meadow',
    x: 61.5,
    y: 80.2,
    sessionId: 'demo-session-2',
  },
  {
    id: 'mock-planted-3',
    flowerSlug: 'lavender',
    flowerName: 'Lavender',
    rarity: 'Uncommon',
    focusMinutes: 15,
    activity: 'React Router & Axios Setup',
    earnedAt: '2026-12-22T08:15:00.000Z',
    plantedAt: '2026-12-22T08:31:00.000Z',
    status: 'PLANTED',
    zoneId: 'west-meadow',
    x: 20.0,
    y: 65.5,
    sessionId: 'demo-session-3',
  },
  {
    id: 'mock-inv-1',
    flowerSlug: 'daisy',
    flowerName: 'Daisy',
    rarity: 'Common',
    focusMinutes: 15,
    activity: 'Morning Pomodoro Warm-up',
    earnedAt: '2026-12-22T09:10:00.000Z',
    plantedAt: null,
    status: 'AVAILABLE',
    zoneId: null,
    x: null,
    y: null,
    sessionId: 'demo-session-4',
  },
  {
    id: 'mock-inv-2',
    flowerSlug: 'tulip',
    flowerName: 'Tulip',
    rarity: 'Common',
    focusMinutes: 25,
    activity: 'REST Controllers & DTOs',
    earnedAt: '2026-12-22T10:00:00.000Z',
    plantedAt: null,
    status: 'AVAILABLE',
    zoneId: null,
    x: null,
    y: null,
    sessionId: 'demo-session-5',
  },
  {
    id: 'mock-inv-3',
    flowerSlug: 'rose',
    flowerName: 'Rose',
    rarity: 'Common',
    focusMinutes: 25,
    activity: 'Algorithm Practice',
    earnedAt: '2026-12-22T10:45:00.000Z',
    plantedAt: null,
    status: 'AVAILABLE',
    zoneId: null,
    x: null,
    y: null,
    sessionId: 'demo-session-6',
  },
  {
    id: 'mock-inv-4',
    flowerSlug: 'sunflower',
    flowerName: 'Sunflower',
    rarity: 'Uncommon',
    focusMinutes: 25,
    activity: 'JWT Security Filter',
    earnedAt: '2026-12-22T11:30:00.000Z',
    plantedAt: null,
    status: 'AVAILABLE',
    zoneId: null,
    x: null,
    y: null,
    sessionId: 'demo-session-7',
  },
  {
    id: 'mock-inv-5',
    flowerSlug: 'lavender',
    flowerName: 'Lavender',
    rarity: 'Rare',
    focusMinutes: 5,
    activity: 'Code Review Notes',
    earnedAt: '2026-12-22T12:00:00.000Z',
    plantedAt: null,
    status: 'AVAILABLE',
    zoneId: null,
    x: null,
    y: null,
    sessionId: 'demo-session-8',
  },
];
