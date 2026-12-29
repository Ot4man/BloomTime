import type { PlacedAnimal } from './bloomtime-data.service';
import type { IsoTile } from './isometric-world';

export interface Point {
  row: number;
  col: number;
}

export interface AnimalPose extends Point {
  state: 'idle' | 'walking' | 'sitting' | 'sleeping';
  facing: 1 | -1;
  stride?: number;
}

const WINDOW_MS = 10_000;
const STEP_MS = 380;
const STEPS = 4;
const neighbors = [[-1, 0], [0, 1], [1, 0], [0, -1]];

function distance(a: Point, b: Point): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function anchor(animal: PlacedAnimal): Point {
  return { row: animal.gridRow, col: animal.gridCol };
}

// A tile belongs to the nearest eligible anchor. Stable ID tie-breaking gives
// each animal an exclusive territory, even if clients have different frame rates.
export function reachablePaths(animal: PlacedAnimal, animals: PlacedAnimal[], tiles: IsoTile[], cols: number): Point[][] {
  const start = anchor(animal);
  const paths = [[start]];
  const seen = new Set([start.row * cols + start.col]);
  const rivals = animals.filter(other => other.id !== animal.id).map(other => ({
    ...anchor(other), radius: other.roamingRadius, id: other.id,
  }));
  // The iterator also visits paths appended by the breadth-first search.
  for (const path of paths) {
    const last = path[path.length - 1];
    for (const [dr, dc] of neighbors) {
      const row = last.row + dr;
      const col = last.col + dc;
      if (row < 0 || col < 0 || col >= cols) continue;
      const key = row * cols + col;
      const tile = tiles[key];
      if (seen.has(key) || !tile?.canPlant) continue;
      seen.add(key);
      const next = { row, col };
      const steps = distance(start, next);
      if (steps > animal.roamingRadius) continue;
      if (rivals.some(other => {
        const rivalSteps = distance(other, next);
        return rivalSteps <= other.radius &&
          (rivalSteps < steps || (rivalSteps === steps && other.id < animal.id));
      })) continue;
      paths.push([...path, next]);
    }
  }
  return paths.slice(1);
}

function randomFor(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Every trip ends at the anchor before the next UTC window starts.
export function schedule(animal: PlacedAnimal, paths: Point[][], window: number): (time: number) => AnimalPose {
  const start = anchor(animal);
  const random = randomFor([animal.id, animal.itemId, start.row, start.col, window].join(':'));
  const rest = random() < 0.4 ? 'sleeping' : 'sitting';
  const idleMs = 600 + random() * 1800;
  const longest = Math.min(2, Math.max(0, ...paths.map(path => path.length - 1)));
  const options = paths.filter(path => path.length === longest + 1);
  const path = options[Math.floor(random() * options.length)];
  const back = path?.slice().reverse();
  const duration = STEPS * STEP_MS;
  const pause = 900 + random() * 1200;
  return time => {
    const elapsed = time - window * WINDOW_MS;
    if (elapsed < idleMs) return { ...start, facing: 1, state: 'idle' };
    if (!path || !back || elapsed >= idleMs + duration * 2 + pause) return { ...start, facing: 1, state: rest };
    const returning = elapsed >= idleMs + duration + pause;
    const route = returning ? back : path;
    const stride = (elapsed - idleMs - (returning ? duration + pause : 0)) / STEP_MS;
    if (stride >= STEPS) {
      const end = path[path.length - 1];
      const previous = path[path.length - 2];
      return { ...end, facing: end.col - previous.col > end.row - previous.row ? 1 : -1, state: 'idle' };
    }
    const progress = stride * (route.length - 1) / STEPS;
    const index = Math.floor(progress);
    const phase = progress - index;
    const from = route[index];
    const to = route[index + 1];
    return {
      row: from.row + (to.row - from.row) * phase,
      col: from.col + (to.col - from.col) * phase,
      facing: to.col - from.col > to.row - from.row ? 1 : -1,
      state: 'walking',
      stride,
    };
  };
}

export function createRoaming(animals: PlacedAnimal[], tiles: IsoTile[], cols: number) {
  const routes = animals.map(animal => ({ animal, paths: reachablePaths(animal, animals, tiles, cols) }));
  let currentWindow = -1;
  let schedules: ((time: number) => AnimalPose)[] = [];
  return (time: number): AnimalPose[] => {
    const window = Math.floor(time / WINDOW_MS);
    if (window !== currentWindow) {
      schedules = routes.map(({ animal, paths }) => schedule(animal, paths, window));
      currentWindow = window;
    }
    return schedules.map(pose => pose(time));
  };
}
