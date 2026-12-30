import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BloomtimeApiError, BloomtimeApiService } from './bloomtime-api.service';
import { GardenStore } from './garden.store';
import type { FocusSession } from './garden-math';
import { TimerSoundService } from './timer-sound.service';

describe('global focus session', () => {
  const running: FocusSession = {
    id: 7,
    flowerId: 1,
    durationMinutes: 25,
    status: 'RUNNING',
    startedAt: '2026-12-26T10:00:00Z',
    createdAt: '2026-12-26T10:00:00Z',
    completedAt: null,
    accumulatedElapsedSeconds: 0,
    elapsedSeconds: 600,
    serverTime: '2026-12-26T10:10:00Z',
  };
  const completed: FocusSession = { ...running, status: 'COMPLETED', elapsedSeconds: 1500, startedAt: null };
  const api = {
    post: vi.fn(),
    patch: vi.fn(),
    get: vi.fn(),
    setAccessToken: vi.fn(),
  };
  const sound = { complete: vi.fn(), unlock: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T14:10:00Z'));
    vi.resetAllMocks();
    api.post.mockResolvedValueOnce({ user: { id: 1 }, token: 'test' });
    TestBed.configureTestingModule({ providers: [
      { provide: BloomtimeApiService, useValue: api },
      { provide: TimerSoundService, useValue: sound },
    ] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  async function restore(sessions: FocusSession[]) {
    api.get.mockResolvedValueOnce(sessions);
    const store = TestBed.inject(GardenStore);
    await vi.advanceTimersByTimeAsync(0);
    return store;
  }

  it('restores from server time despite clock skew and freezes a paused session', async () => {
    const store = await restore([running]);
    expect(store.countdown()).toBe('15:00');
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.countdown()).toBe('14:59');
    api.patch.mockResolvedValueOnce({ ...running, status: 'PAUSED', elapsedSeconds: 601, startedAt: null });
    await store.pauseSession(7);
    await vi.advanceTimersByTimeAsync(5000);
    expect(store.countdown()).toBe('14:59');
  });

  it('completes an expired session on return only after server confirmation', async () => {
    const store = await restore([{ ...running, elapsedSeconds: 1500, serverTime: '2026-12-26T11:00:00Z' }]);
    api.patch.mockResolvedValueOnce(completed);
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(api.patch).toHaveBeenCalledWith('/sessions/7/complete');
    expect(store.lastCompleted()).toEqual(completed);
    expect(store.activeSession()).toBeNull();
    expect(sound.complete).toHaveBeenCalledExactlyOnceWith(1, 7);
    await vi.advanceTimersByTimeAsync(10000);
    api.get.mockResolvedValueOnce([completed]);
    await store.loadSessions();
    expect(sound.complete).toHaveBeenCalledTimes(1);
  });

  it('does not announce historical completed sessions on restoration', async () => {
    await restore([completed]);
    expect(sound.complete).not.toHaveBeenCalled();
  });

  it('announces a running session completed during synchronization only once', async () => {
    const store = await restore([running]);
    api.get.mockResolvedValue([completed]);
    await store.loadSessions();
    await store.loadSessions();
    expect(sound.complete).toHaveBeenCalledExactlyOnceWith(1, 7);
  });

  it.each(['pause', 'cancel', 'reset'] as const)('does not play on %s', async action => {
    const store = await restore([running]);
    api.patch.mockResolvedValueOnce({ ...running, status: action === 'cancel' ? 'CANCELLED' : 'PAUSED' });
    if (action === 'pause') await store.pauseSession(7);
    if (action === 'cancel') await store.cancelSession(7);
    if (action === 'reset') await store.resetSession(7);
    expect(sound.complete).not.toHaveBeenCalled();
  });

  it.each(['pause', 'cancel', 'reset'] as const)('keeps %s silent if completion wins a server conflict', async action => {
    const store = await restore([running]);
    api.patch.mockRejectedValueOnce(new BloomtimeApiError('Already completed', 409));
    api.get.mockResolvedValueOnce([completed]);
    if (action === 'pause') await store.pauseSession(7);
    if (action === 'cancel') await store.cancelSession(7);
    if (action === 'reset') await store.resetSession(7);
    expect(store.lastCompleted()).toEqual(completed);
    expect(sound.complete).not.toHaveBeenCalled();
  });

  it('waits for successful confirmation after a failed completion request', async () => {
    await restore([{ ...running, elapsedSeconds: 1500 }]);
    api.patch.mockRejectedValueOnce(new Error('Offline'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sound.complete).not.toHaveBeenCalled();
    api.patch.mockResolvedValueOnce(completed);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sound.complete).toHaveBeenCalledExactlyOnceWith(1, 7);
  });

  it('waits for cancellation before creating the replacement', async () => {
    const store = await restore([running]);
    await store.startSession(1, 5);
    expect(store.replacement()?.id).toBe(7);
    expect(api.patch).not.toHaveBeenCalled();
    api.patch.mockResolvedValueOnce({ ...running, status: 'CANCELLED', startedAt: null });
    api.post.mockResolvedValueOnce({ ...running, id: 8, durationMinutes: 5, elapsedSeconds: 0, startedAt: running.serverTime });
    const replacing = store.confirmReplacement();
    expect(api.post).toHaveBeenCalledTimes(1);
    await replacing;
    expect(api.patch).toHaveBeenCalledWith('/sessions/7/cancel');
    expect(store.activeSession()?.id).toBe(8);
    expect(store.sessions()[1].status).toBe('CANCELLED');
  });

  it('refreshes after a competing start and stops replacement if completion wins', async () => {
    const store = await restore([]);
    const conflict = new BloomtimeApiError('Conflict', 409);
    api.post.mockRejectedValueOnce(conflict);
    api.get.mockResolvedValueOnce([running]);
    await store.startSession(1, 5);
    expect(store.replacement()?.id).toBe(7);
    api.patch.mockRejectedValueOnce(conflict);
    api.get.mockResolvedValueOnce([completed]);
    await store.confirmReplacement();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(store.activeSession()).toBeNull();
    expect(store.lastCompleted()).toEqual(completed);
  });
});
