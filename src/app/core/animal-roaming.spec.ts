import { createRoaming, reachablePaths } from './animal-roaming';
import type { PlacedAnimal } from './bloomtime-data.service';
import { buildTerrainTiles, PERSONAL_ISO_BASIS } from './isometric-world';

describe('animal roaming', () => {
  const duck: PlacedAnimal = {
    id: 1, itemId: 'duck', name: 'Duck', customName: null, ownerId: 1, ownerName: 'Alice',
    gardenId: 2, gridRow: 3, gridCol: 3, roamingRadius: 3, anchorX: .5, anchorY: .9,
  };
  const grid = (mask: string[]) => buildTerrainTiles([], PERSONAL_ISO_BASIS, mask.length, mask.length, mask);

  it('uses reachable grass only, respects boundaries and avoids occupied tiles', () => {
    const tiles = grid(['GGGGGGG', 'GGGGGGG', 'GGGBGGG', 'GGGGGGG', 'GGGPGGG', 'GGGGGGG', 'GGGGGGG']);
    tiles[3 * 7 + 4].canPlant = false;
    const paths = reachablePaths(duck, [duck], tiles, 7);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      for (const point of path) {
        expect(tiles[point.row * 7 + point.col].canPlant).toBe(true);
        expect(Math.abs(point.row - 3) + Math.abs(point.col - 3)).toBeLessThanOrEqual(3);
      }
    }
    const detour = paths.find(path => path.at(-1)?.row === 3 && path.at(-1)?.col === 5);
    expect(detour?.length).toBeGreaterThan(3);
    const corner = { ...duck, gridRow: 0, gridCol: 0 };
    expect(reachablePaths(corner, [corner], tiles, 7).flat().every(p => p.row >= 0 && p.col >= 0)).toBe(true);
  });

  it('takes four steps, pauses, then takes four steps home', () => {
    const sample = createRoaming([duck], grid(Array(7).fill('GGGGGGG')), 7);
    const walks: number[][] = [];
    let walking = false;
    for (let time = 0; time < 10000; time += 40) {
      const pose = sample(time)[0];
      if (pose.stride !== undefined) {
        if (!walking) walks.push([]);
        walks.at(-1)!.push(Math.floor(pose.stride));
      }
      walking = pose.state === 'walking';
    }
    expect(walks.map(steps => [...new Set(steps)])).toEqual([[0, 1, 2, 3], [0, 1, 2, 3]]);
    expect(sample(9999)[0]).toMatchObject({ row: 3, col: 3 });
  });

  it('stays at the anchor on an isolated lawn', () => {
    const sample = createRoaming([duck], grid(['BBBBBBB', 'BBBBBBB', 'BBBBBBB', 'BBBGBBB', 'BBBBBBB', 'BBBBBBB', 'BBBBBBB']), 7);
    for (let time = 0; time < 90000; time += 500) {
      expect(sample(time)[0]).toMatchObject({ row: 3, col: 3 });
      expect(sample(time)[0].state).not.toBe('walking');
    }
  });

  it('synchronizes independent clients and reserves disjoint territories across windows', () => {
    const other = { ...duck, id: 2, gridCol: 5, itemId: 'rabbit' };
    const tiles = grid(Array(7).fill('GGGGGGG'));
    const animals = [duck, other];
    const first = createRoaming(animals, tiles, 7);
    const second = createRoaming([other, duck], tiles, 7);
    const states = new Set<string>();
    for (let time = 0; time < 240000; time += 250) {
      const poses = first(time);
      expect(poses).toEqual(second(time).reverse());
      expect(Math.hypot(poses[0].row - poses[1].row, poses[0].col - poses[1].col)).toBeGreaterThan(0);
      for (const pose of poses) states.add(pose.state);
      if (time % 30000 === 0) expect(poses[0]).toMatchObject({ row: 3, col: 3 });
    }
    expect(states).toEqual(new Set(['idle', 'walking', 'sleeping', 'sitting']));
    const moved = { ...duck, gridCol: 0 };
    expect(createRoaming([moved], tiles, 7)(30000)[0].col).toBe(0);
  });
});
