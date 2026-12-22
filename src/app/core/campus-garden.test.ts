import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOCK_PHASE1_FLOWERS,
  computeGardenLevel,
  getDepthZIndex,
  getPerspectiveScale,
  validatePlacement,
} from './campus-garden';

test('validatePlacement allows open lawn points and blocks building, sign, and overlap', () => {
  const planted = MOCK_PHASE1_FLOWERS.filter((f) => f.status === 'PLANTED');

  // Open green meadow in front of YouCode sign
  const good = validatePlacement({ x: 52, y: 84 }, planted);
  assert.equal(good.valid, true);
  assert.equal(good.zoneId, 'front-meadow');

  // Building roof / astronaut mural area
  const building = validatePlacement({ x: 46, y: 30 }, planted);
  assert.equal(building.valid, false);

  // YouCode Youssoufia sign monument
  const sign = validatePlacement({ x: 54, y: 66 }, planted);
  assert.equal(sign.valid, false);

  // West bench
  const bench = validatePlacement({ x: 14.8, y: 55.2 }, planted);
  assert.equal(bench.valid, false);

  // Cherry tree trunk on west lawn
  const cherryTree = validatePlacement({ x: 8.6, y: 52.0 }, planted);
  assert.equal(cherryTree.valid, false);

  // Curved concrete entrance sidewalk (right side)
  const sidewalk = validatePlacement({ x: 80.0, y: 70.0 }, planted);
  assert.equal(sidewalk.valid, false);

  // Directly on top of mock-planted-1 (34.8, 80.5)
  const overlap = validatePlacement({ x: 35.1, y: 80.6 }, planted);
  assert.equal(overlap.valid, false);

  // Moving mock-planted-1 slightly near itself should ignore self
  const moveSelf = validatePlacement({ x: 35.1, y: 80.6 }, planted, 'mock-planted-1');
  assert.equal(moveSelf.valid, true);
});

test('getPerspectiveScale and getDepthZIndex grow larger toward foreground', () => {
  assert.ok(getPerspectiveScale(88) > getPerspectiveScale(58));
  assert.ok(getDepthZIndex(88) > getDepthZIndex(58));
});

test('computeGardenLevel progresses from Seedling to Bloom Master', () => {
  assert.equal(computeGardenLevel(0).title, 'Seedling');
  assert.equal(computeGardenLevel(30).title, 'Gardener');
  assert.equal(computeGardenLevel(80).title, 'Botanist');
  assert.equal(computeGardenLevel(200).title, 'Bloom Master');
});
