import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeElapsedSeconds,
  computeGardenStats,
  computeGrowthPercentage,
  formatCountdown,
  getGrowthStage,
  type FocusSession,
} from './garden-math';
import { BLOOM_FLOWERS } from './flowers';

test('getGrowthStage maps all 5 botanical stages accurately', () => {
  assert.equal(getGrowthStage(0).index, 1);
  assert.equal(getGrowthStage(19.9).label, 'Seed');
  assert.equal(getGrowthStage(20).index, 2);
  assert.equal(getGrowthStage(40).index, 3);
  assert.equal(getGrowthStage(70).index, 4);
  assert.equal(getGrowthStage(99.9).label, 'Flower Bud');
  assert.equal(getGrowthStage(100).index, 5);
  assert.equal(getGrowthStage(100).label, 'Fully Bloomed');
});

test('computeElapsedSeconds uses timestamps accurately across running and paused states', () => {
  const startMs = Date.UTC(2026, 11, 22, 10, 0, 0);
  const runningSession: FocusSession = {
    id: 's1',
    flowerId: 1,
    durationMinutes: 15,
    elapsedSeconds: 60,
    status: 'RUNNING',
    startedAt: new Date(startMs).toISOString(),
    completedAt: null,
    createdAt: new Date(startMs).toISOString(),
  };

  assert.equal(computeElapsedSeconds(runningSession, startMs + 120_000), 180);
  assert.equal(computeElapsedSeconds(runningSession, startMs + 5_000_000), 900);

  const pausedSession: FocusSession = {
    ...runningSession,
    status: 'PAUSED',
    startedAt: null,
    elapsedSeconds: 240,
  };
  assert.equal(computeElapsedSeconds(pausedSession, startMs + 900_000), 240);
});

test('computeGrowthPercentage and formatCountdown handle edge cases cleanly', () => {
  assert.equal(computeGrowthPercentage(225, 15), 25);
  assert.equal(computeGrowthPercentage(1000, 5), 100);
  assert.equal(formatCountdown(900), '15:00');
  assert.equal(formatCountdown(61.2), '01:02');
  assert.equal(formatCountdown(-5), '00:00');
});

test('computeGardenStats computes totals strictly from completed sessions', () => {
  const nowMs = Date.UTC(2026, 11, 22, 12, 0, 0);
  const todayIso = new Date(nowMs).toISOString();
  const sessions: FocusSession[] = [
    {
      id: 'c1',
      flowerId: 1,
      durationMinutes: 25,
      elapsedSeconds: 1500,
      status: 'COMPLETED',
      startedAt: null,
      completedAt: todayIso,
      createdAt: todayIso,
    },
    {
      id: 'c2',
      flowerId: 2,
      durationMinutes: 15,
      elapsedSeconds: 900,
      status: 'COMPLETED',
      startedAt: null,
      completedAt: todayIso,
      createdAt: todayIso,
    },
    {
      id: 'p1',
      flowerId: 3,
      durationMinutes: 5,
      elapsedSeconds: 60,
      status: 'PAUSED',
      startedAt: null,
      completedAt: null,
      createdAt: todayIso,
    },
  ];

  const stats = computeGardenStats(sessions, BLOOM_FLOWERS, nowMs);
  assert.equal(stats.totalSessions, 2);
  assert.equal(stats.totalMinutes, 40);
  assert.equal(stats.flowersGrown, 2);
  assert.equal(stats.dailyActivity.length, 7);
  assert.equal(stats.dailyActivity[6].minutes, 40);
  assert.equal(stats.byFlower[0].count, 1);
  assert.equal(stats.byFlower[1].count, 1);
  assert.equal(stats.byFlower[2].count, 0);
});
