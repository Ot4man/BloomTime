import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPUS_ISO_BASIS,
  buildTerrainTiles,
  checkFootprintPlacement,
  classifyTerrainAtWorldPoint,
  createInitialGardenState,
  gridToScreen,
  screenToGrid,
} from './isometric-world';

test('screenToGrid is the exact inverse of gridToScreen', () => {
  for (const [r, c] of [
    [0, 0],
    [5, 10],
    [12, 18],
    [19, 25],
  ]) {
    const screen = gridToScreen(r, c, CAMPUS_ISO_BASIS);
    const back = screenToGrid(screen.x, screen.y, CAMPUS_ISO_BASIS);
    assert.ok(Math.abs(back.row - r) < 1e-6);
    assert.ok(Math.abs(back.col - c) < 1e-6);
  }
});

test('initial Phase 1 garden state starts completely empty', () => {
  const state = createInitialGardenState();
  assert.equal(state.plantedObjects.length, 0);
  assert.ok((state.inventory.daisy ?? 0) > 0);
  assert.equal(state.inventory.oak ?? 0, 0);
});

test('classifyTerrainAtWorldPoint distinguishes grass, building, path, and sign', () => {
  // Center of open front grass meadow (~36% x, ~76% y)
  assert.equal(classifyTerrainAtWorldPoint(1376 * 0.36, 768 * 0.76), 'GRASS');
  // YouCode building astronaut wall (~45% x, ~38% y)
  assert.equal(classifyTerrainAtWorldPoint(1376 * 0.45, 768 * 0.38), 'BUILDING');
  // YouCode Youssoufia sign monument (~54% x, ~64% y)
  assert.equal(classifyTerrainAtWorldPoint(1376 * 0.54, 768 * 0.64), 'RESTRICTED');
  // Outside campus island (~5% x, ~10% y)
  assert.equal(classifyTerrainAtWorldPoint(1376 * 0.05, 768 * 0.1), 'RESTRICTED');
  // Curved entrance cobblestone path (~66% x, ~66% y)
  assert.equal(classifyTerrainAtWorldPoint(1376 * 0.66, 768 * 0.66), 'PATH');
});

test('checkFootprintPlacement enforces occupancy and multi-tile 2x2 tree checks', () => {
  const tiles = buildTerrainTiles([]);
  // Find a grass tile guaranteed inside open front meadow
  const sampleGrass = tiles.find(
    (t) =>
      t.terrain === 'GRASS' &&
      !t.occupied &&
      checkFootprintPlacement(t.row, t.col, 2, tiles).valid,
  );
  assert.ok(sampleGrass, 'Expected at least one valid 2x2 grass patch on campus');

  // Place a plant on one corner of that 2x2 patch and verify both 1x1 and 2x2 reject it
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

  assert.equal(checkFootprintPlacement(sampleGrass.row + 1, sampleGrass.col + 1, 1, blockedTiles).valid, false);
  assert.equal(checkFootprintPlacement(sampleGrass.row + 1, sampleGrass.col + 1, 1, blockedTiles, 'p1').valid, true);
  assert.equal(checkFootprintPlacement(sampleGrass.row, sampleGrass.col, 2, blockedTiles).valid, false);
  assert.equal(checkFootprintPlacement(sampleGrass.row, sampleGrass.col, 2, blockedTiles, 'p1').valid, true);
});
