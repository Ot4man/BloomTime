import {
  CAMPUS_ISO_BASIS,
  buildTerrainTiles,
  checkFootprintPlacement,
  classifyTerrainAtWorldPoint,
  createInitialGardenState,
  gridToScreen,
  screenToGrid,
} from './isometric-world';

describe('isometric-world', () => {
  it('screenToGrid is the exact inverse of gridToScreen', () => {
    for (const [r, c] of [
      [0, 0],
      [5, 10],
      [12, 18],
      [19, 25],
    ]) {
      const screen = gridToScreen(r, c, CAMPUS_ISO_BASIS);
      const back = screenToGrid(screen.x, screen.y, CAMPUS_ISO_BASIS);
      expect(Math.abs(back.row - r)).toBeLessThan(1e-6);
      expect(Math.abs(back.col - c)).toBeLessThan(1e-6);
    }
  });

  it('initial garden state starts completely empty', () => {
    const state = createInitialGardenState();
    expect(state.plantedObjects.length).toBe(0);
    expect(state.inventory.daisy ?? 0).toBeGreaterThan(0);
    expect(state.inventory.oak ?? 0).toBe(0);
  });

  it('classifyTerrainAtWorldPoint distinguishes grass, building, path, and sign', () => {
    expect(classifyTerrainAtWorldPoint(1376 * 0.36, 768 * 0.76)).toBe('GRASS');
    expect(classifyTerrainAtWorldPoint(1376 * 0.45, 768 * 0.38)).toBe('BUILDING');
    expect(classifyTerrainAtWorldPoint(1376 * 0.54, 768 * 0.64)).toBe('RESTRICTED');
    expect(classifyTerrainAtWorldPoint(1376 * 0.05, 768 * 0.1)).toBe('RESTRICTED');
    expect(classifyTerrainAtWorldPoint(1376 * 0.66, 768 * 0.66)).toBe('PATH');
  });

  it('checkFootprintPlacement enforces occupancy and multi-tile 2x2 tree checks', () => {
    const tiles = buildTerrainTiles([]);
    const sampleGrass = tiles.find(
      (t) =>
        t.terrain === 'GRASS' &&
        !t.occupied &&
        checkFootprintPlacement(t.row, t.col, 2, tiles).valid,
    );
    expect(sampleGrass).toBeDefined();
    if (!sampleGrass) return;

    const blockedTiles = buildTerrainTiles([
      {
        id: 'p1',
        plantId: 'rose',
        row: sampleGrass.row + 1,
        col: sampleGrass.col + 1,
        footprint: 1,
        plantedAt: '2026-12-22T00:00:00Z',
      },
    ]);

    expect(checkFootprintPlacement(sampleGrass.row + 1, sampleGrass.col + 1, 1, blockedTiles).valid).toBe(false);
    expect(checkFootprintPlacement(sampleGrass.row + 1, sampleGrass.col + 1, 1, blockedTiles, 'p1').valid).toBe(true);
    expect(checkFootprintPlacement(sampleGrass.row, sampleGrass.col, 2, blockedTiles).valid).toBe(false);
    expect(checkFootprintPlacement(sampleGrass.row, sampleGrass.col, 2, blockedTiles, 'p1').valid).toBe(true);
  });
});
