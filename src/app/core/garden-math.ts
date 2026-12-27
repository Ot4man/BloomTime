import type { Flower } from './flowers';

export type SessionStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export interface FocusSession {
  id: number;
  flowerId: number;
  flower?: Pick<Flower, 'id' | 'slug' | 'name' | 'description'> & {
    imageUrl: string;
    accentColor: string;
    unlockSessions: number;
  };
  durationMinutes: 5 | 15 | 25;
  totalDurationSeconds?: number;
  growthPercentage?: number;
  elapsedSeconds: number;
  accumulatedElapsedSeconds?: number;
  status: SessionStatus;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  taskName?: string | null;
  serverTime?: string;
}

export interface GrowthStage {
  index: 1 | 2 | 3 | 4 | 5;
  label: string;
  hint: string;
}

export interface DailyActivityPoint {
  dateKey: string;
  dayLabel: string;
  minutes: number;
  sessions: number;
}

export interface FlowerBreakdown {
  flower: Flower;
  count: number;
  minutes: number;
}

export interface GardenStats {
  totalSessions: number;
  totalMinutes: number;
  flowersGrown: number;
  dailyActivity: DailyActivityPoint[];
  byFlower: FlowerBreakdown[];
}

export function getGrowthStage(growthPercentage: number): GrowthStage {
  if (growthPercentage >= 100) {
    return {
      index: 5,
      label: 'Fully Bloomed',
      hint: 'Your flower opened completely and joined your garden.',
    };
  }
  if (growthPercentage >= 70) {
    return {
      index: 4,
      label: 'Flower Bud',
      hint: 'Almost there. Petals are gathering light inside the bud.',
    };
  }
  if (growthPercentage >= 40) {
    return {
      index: 3,
      label: 'Growing Plant',
      hint: 'Strong leaves are reaching upward with your steady focus.',
    };
  }
  if (growthPercentage >= 20) {
    return {
      index: 2,
      label: 'Sprout',
      hint: 'A tender green sprout has broken through the soil.',
    };
  }
  return {
    index: 1,
    label: 'Seed',
    hint: 'Resting quietly in warm soil, waiting to take root.',
  };
}

export function computeElapsedSeconds(session: FocusSession, serverNowMs: number): number {
  const totalSeconds = session.durationMinutes * 60;
  let elapsed = Math.max(0, session.elapsedSeconds);
  if (session.status === 'RUNNING' && session.startedAt && session.accumulatedElapsedSeconds !== undefined) {
    const startedMs = Date.parse(session.startedAt);
    if (!Number.isNaN(startedMs)) {
      // elapsedSeconds already includes the running interval at the response time.
      const deltaSeconds = Math.max(0, (serverNowMs - startedMs) / 1000);
      elapsed = Math.max(elapsed, session.accumulatedElapsedSeconds + deltaSeconds);
    }
  }
  return Math.min(totalSeconds, elapsed);
}

export function computeGrowthPercentage(elapsedSeconds: number, durationMinutes: number): number {
  const totalSeconds = durationMinutes * 60;
  if (totalSeconds <= 0) {
    return 0;
  }
  const pct = (Math.max(0, elapsedSeconds) / totalSeconds) * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}

export function formatCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, Math.ceil(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getMotivationalMessage(stageIndex: number, isPaused: boolean, isIdle: boolean): string {
  if (isIdle) {
    return 'Take a soft breath, choose your flower, and settle into quiet focus.';
  }
  if (isPaused) {
    return 'Your flower is resting safely right where you left it. Resume whenever ready.';
  }
  switch (stageIndex) {
    case 5:
      return 'Beautiful work. Your flower is in full bloom and saved to your garden.';
    case 4:
      return 'Stay gently with the moment — your bud is ready to open.';
    case 3:
      return 'Steady roots make bright blossoms. You are finding a calm rhythm.';
    case 2:
      return 'A fresh green sprout is rising. Keep going one small step at a time.';
    default:
      return 'Every garden begins with a single quiet minute.';
  }
}

export function computeGardenStats(
  sessions: FocusSession[],
  flowers: Flower[],
  nowMs: number,
): GardenStats {
  const completed = sessions.filter((s) => s.status === 'COMPLETED');
  const totalSessions = completed.length;
  const totalMinutes = completed.reduce((sum, s) => sum + s.durationMinutes, 0);

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyMap = new Map<string, DailyActivityPoint>();

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(nowMs - offset * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      dateKey: key,
      dayLabel: dayNames[d.getDay()],
      minutes: 0,
      sessions: 0,
    });
  }

  for (const session of completed) {
    const stamp = session.completedAt || session.createdAt;
    const key = stamp.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.minutes += session.durationMinutes;
      bucket.sessions += 1;
    }
  }

  const byFlower: FlowerBreakdown[] = flowers.map((flower) => {
    const matches = completed.filter((s) => s.flowerId === flower.id);
    return {
      flower,
      count: matches.length,
      minutes: matches.reduce((sum, s) => sum + s.durationMinutes, 0),
    };
  });

  return {
    totalSessions,
    totalMinutes,
    flowersGrown: totalSessions,
    dailyActivity: Array.from(dailyMap.values()),
    byFlower,
  };
}
