import {
  computeElapsedSeconds,
  computeGardenStats,
  computeGrowthPercentage,
  formatCountdown,
  getGrowthStage,
  type FocusSession,
} from './garden-math';
import { BLOOM_FLOWERS } from './flowers';

describe('garden-math', () => {
  it('getGrowthStage maps all 5 botanical stages accurately', () => {
    expect(getGrowthStage(0).index).toBe(1);
    expect(getGrowthStage(19.9).label).toBe('Seed');
    expect(getGrowthStage(20).index).toBe(2);
    expect(getGrowthStage(40).index).toBe(3);
    expect(getGrowthStage(70).index).toBe(4);
    expect(getGrowthStage(99.9).label).toBe('Flower Bud');
    expect(getGrowthStage(100).index).toBe(5);
    expect(getGrowthStage(100).label).toBe('Fully Bloomed');
  });

  it('computeElapsedSeconds uses timestamps accurately across running and paused states', () => {
    const startMs = Date.UTC(2026, 11, 22, 10, 0, 0);
    const runningSession: FocusSession = {
      id: 1,
      flowerId: 1,
      durationMinutes: 15,
      elapsedSeconds: 90,
      accumulatedElapsedSeconds: 60,
      serverTime: new Date(startMs + 30_000).toISOString(),
      status: 'RUNNING',
      startedAt: new Date(startMs).toISOString(),
      completedAt: null,
      createdAt: new Date(startMs).toISOString(),
    };

    expect(computeElapsedSeconds(runningSession, startMs + 30_000)).toBe(90);
    expect(computeElapsedSeconds(runningSession, startMs + 120_000)).toBe(180);
    expect(computeElapsedSeconds(runningSession, startMs + 5_000_000)).toBe(900);

    const pausedSession: FocusSession = {
      ...runningSession,
      status: 'PAUSED',
      startedAt: null,
      elapsedSeconds: 240,
    };
    expect(computeElapsedSeconds(pausedSession, startMs + 900_000)).toBe(240);
  });

  it('computeGrowthPercentage and formatCountdown handle edge cases cleanly', () => {
    expect(computeGrowthPercentage(225, 15)).toBe(25);
    expect(computeGrowthPercentage(1000, 5)).toBe(100);
    expect(formatCountdown(900)).toBe('15:00');
    expect(formatCountdown(61.2)).toBe('01:02');
    expect(formatCountdown(-5)).toBe('00:00');
  });

  it('computeGardenStats computes totals strictly from completed sessions', () => {
    const nowMs = Date.UTC(2026, 11, 22, 12, 0, 0);
    const todayIso = new Date(nowMs).toISOString();
    const sessions: FocusSession[] = [
      {
        id: 1,
        flowerId: 1,
        durationMinutes: 25,
        elapsedSeconds: 1500,
        status: 'COMPLETED',
        startedAt: null,
        completedAt: todayIso,
        createdAt: todayIso,
      },
      {
        id: 2,
        flowerId: 2,
        durationMinutes: 15,
        elapsedSeconds: 900,
        status: 'COMPLETED',
        startedAt: null,
        completedAt: todayIso,
        createdAt: todayIso,
      },
      {
        id: 3,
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
    expect(stats.totalSessions).toBe(2);
    expect(stats.totalMinutes).toBe(40);
    expect(stats.flowersGrown).toBe(2);
    expect(stats.dailyActivity.length).toBe(7);
    expect(stats.dailyActivity[6].minutes).toBe(40);
    expect(stats.byFlower[0].count).toBe(1);
    expect(stats.byFlower[1].count).toBe(1);
    expect(stats.byFlower[2].count).toBe(0);
  });
});
