import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BloomtimeApiService } from './bloomtime-api.service';
import { BloomtimeDataService } from './bloomtime-data.service';
import { GardenStore } from './garden.store';
import { EconomyStore } from './economy.store';

describe('BloomTime browser API', () => {
  const user = { id: 1, displayName: 'Alice', email: 'alice@example.test', createdAt: '2026-12-26T10:00:00Z' };
  const session = { token: 'mock-access', user };

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('restores the cookie session, then sends the bearer token only on protected requests', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(user))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const store = TestBed.inject(GardenStore);
    await vi.waitFor(() => expect(store.restoringSession()).toBe(false));
    expect(store.currentUser()).toEqual(user);
    const [restore, sessions] = fetch.mock.calls;
    expect(restore[0]).toBe('/api/auth/browser-session');
    expect(restore[1].method).toBe('POST');
    expect(restore[1].credentials).toBe('include');
    expect(restore[1].headers.get('X-BloomTime-Session')).toBe('1');
    expect(restore[1].headers.has('Authorization')).toBe(false);
    expect(sessions[0]).toBe('/api/sessions');
    expect(sessions[1].headers.get('Authorization')).toBe('Bearer mock-access');
    expect(await TestBed.inject(BloomtimeApiService).get('/auth/me')).toEqual(user);
    await store.logout();
    const [path, request] = fetch.mock.calls[3];
    expect(path).toBe('/api/auth/browser-session');
    expect(request.method).toBe('DELETE');
    expect(request.credentials).toBe('include');
    expect(request.headers.get('X-BloomTime-Session')).toBe('1');
    expect(store.isAuthenticated()).toBe(false);
  });

  it('registers and logs in with the backend fields after a missing cookie', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json(session, { status: 201 }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const store = TestBed.inject(GardenStore);
    await vi.waitFor(() => expect(store.restoringSession()).toBe(false));
    expect(store.isAuthenticated()).toBe(false);
    await store.register(user.displayName, user.email, 'test-password');
    expect(fetch.mock.calls[1][0]).toBe('/api/auth/register');
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      displayName: user.displayName, email: user.email, password: 'test-password',
    });
    await store.logout();
    await store.login(user.email, 'test-password');
    expect(fetch.mock.calls[4][0]).toBe('/api/auth/login');
    expect(JSON.parse(fetch.mock.calls[4][1].body)).toEqual({ email: user.email, password: 'test-password' });
    expect(store.isAuthenticated()).toBe(true);
  });

  it('retains the user on garden errors and clears the session on an expired token', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const store = TestBed.inject(GardenStore);
    const data = TestBed.inject(BloomtimeDataService);
    await vi.waitFor(() => expect(store.restoringSession()).toBe(false));
    for (const status of [403, 404, 409, 503, 401]) {
      fetch.mockResolvedValueOnce(Response.json({ message: 'Unavailable' }, { status }));
      await expect(data.getGarden({ kind: 'shared', id: 9 })).rejects.toMatchObject({ status, message: 'Unavailable' });
      expect(store.isAuthenticated()).toBe(status !== 401);
    }
    expect(store.sessions()).toEqual([]);
    expect(store.currentUser()).toBeNull();
  });

  it('ignores a late 401 from a previous token', async () => {
    let finish!: (value: Response) => void;
    vi.stubGlobal('fetch', () => new Promise<Response>(resolve => { finish = resolve; }));
    const api = TestBed.inject(BloomtimeApiService);
    const invalidate = vi.fn();
    api.setAccessToken('old', invalidate);
    const request = api.get('/economy');
    api.setAccessToken('new', invalidate);
    finish(new Response(null, { status: 401 }));
    await expect(request).rejects.toMatchObject({ status: 401 });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('uses safe messages for network failures and non-JSON server errors', async () => {
    const fetch = vi.fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('SQL password=secret', { status: 500 }));
    vi.stubGlobal('fetch', fetch);
    const api = TestBed.inject(BloomtimeApiService);
    await expect(api.get('/garden')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('connection') });
    await expect(api.get('/garden')).rejects.toMatchObject({ status: 500, message: expect.not.stringContaining('secret') });
  });

  it('shows the first validation field and rejects malformed success responses safely', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ code: 'VALIDATION_ERROR', message: 'Validation failed',
        fieldErrors: { displayName: 'must not be blank' } }, { status: 400 }))
      .mockResolvedValueOnce(new Response('<html>internal</html>', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    const api = TestBed.inject(BloomtimeApiService);
    await expect(api.post('/auth/register', {})).rejects.toMatchObject({
      status: 400, code: 'VALIDATION_ERROR', message: 'Please check displayName: must not be blank',
    });
    await expect(api.get('/flowers')).rejects.toMatchObject({ status: 502,
      message: 'BloomTime returned an invalid response. Please try again.' });
  });

  it('times out when a response body stalls after headers', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi.fn((_path: string, init: RequestInit) => Promise.resolve({
        ok: false, status: 503,
        text: () => new Promise<string>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
      } as Response));
      vi.stubGlobal('fetch', fetch);
      const request = TestBed.inject(BloomtimeApiService).get('/garden');
      const result = expect(request).rejects.toMatchObject({ status: 408 });
      await vi.advanceTimersByTimeAsync(20_000);
      await result;
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it('times out a stalled request without retrying it', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn((_path: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    vi.stubGlobal('fetch', fetch);
    const api = TestBed.inject(BloomtimeApiService);
    const request = api.post('/economy/exchanges', { xp: 100 });
    const result = expect(request).rejects.toMatchObject({ status: 408 });
    await vi.advanceTimersByTimeAsync(20_000);
    await result;
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('reuses an uncertain exchange key and applies the returned wallet only once', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const auth = TestBed.inject(GardenStore);
    await vi.waitFor(() => expect(auth.restoringSession()).toBe(false));
    const store = TestBed.inject(EconomyStore);
    TestBed.tick();
    const snapshot = { wallet: { xp: 100, availableXp: 100, coins: 0 }, exchangeRate: { xp: 100, coins: 10 },
      catalog: [], inventory: [] };
    store.snapshot.set(snapshot);
    fetch.mockRejectedValueOnce(new Error('Offline'));
    await store.exchange(100);
    expect(store.retryXp()).toBe(100);
    const [path, request] = fetch.mock.calls[2];
    expect(path).toBe('/api/economy/exchanges');
    expect(request.headers.get('Authorization')).toBe('Bearer mock-access');
    expect(request.method).toBe('POST');
    const wallet = { xp: 100, availableXp: 0, coins: 10 };
    store.snapshot.set({ ...snapshot, wallet });
    fetch.mockResolvedValueOnce(Response.json({ wallet, exchange: { id: 1, xpSpent: 100, coinsEarned: 10 } }));
    await store.exchange(100);
    expect(fetch.mock.calls[3][1].body).toBe(request.body);
    expect(store.retryXp()).toBeNull();
    expect(store.snapshot()?.wallet).toEqual(wallet);
    expect(store.history()).toHaveLength(1);
  });

  it('keeps personal visits and shared mutations distinct even for the same ID', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => Response.json({}));
    vi.stubGlobal('fetch', fetch);
    const data = TestBed.inject(BloomtimeDataService);
    await data.getGarden({ kind: 'visit', id: 4 });
    const shared = { kind: 'shared', id: 4 } as const;
    await data.getGarden(shared);
    await data.moveGardenItem(shared, 12, 20, 21, 6);
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      '/api/gardens/personal/4', '/api/gardens/4', '/api/gardens/4/objects/12',
    ]);
    const request = fetch.mock.calls[2][1]!;
    expect(request.method).toBe('PATCH');
    expect(JSON.parse(String(request.body))).toEqual({ row: 20, col: 21, revision: 6 });
  });
});
