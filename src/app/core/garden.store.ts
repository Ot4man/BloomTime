import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { BLOOM_FLOWERS, type Flower } from './flowers';
import {
  computeElapsedSeconds,
  computeGardenStats,
  type FocusSession,
} from './garden-math';

export interface AuthUser {
  id: string;
  displayName: string;
  email: string;
  createdAt: string;
}

interface AuthResponsePayload {
  token: string;
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class GardenStore {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // Hold the Bearer access token strictly in memory (never in localStorage or sessionStorage).
  private readonly authToken = signal<string | null>(null);
  readonly currentUser = signal<AuthUser | null>(null);
  readonly isAuthenticated = computed(() => Boolean(this.authToken() && this.currentUser()));

  readonly flowers = signal<Flower[]>(BLOOM_FLOWERS);
  readonly sessions = signal<FocusSession[]>([]);
  readonly selectedFlowerId = signal<number>(BLOOM_FLOWERS[0].id);
  readonly nowMs = signal<number>(Date.now());
  readonly lastCompleted = signal<FocusSession | null>(null);
  readonly loadingSessions = signal<boolean>(false);
  readonly syncError = signal<string>('');

  readonly selectedFlower = computed<Flower>(() => {
    const id = this.selectedFlowerId();
    return this.flowers().find((f) => f.id === id) ?? this.flowers()[0];
  });

  readonly activeSession = computed<FocusSession | null>(() => {
    return (
      this.sessions().find((s) => s.status === 'RUNNING' || s.status === 'PAUSED') ?? null
    );
  });

  readonly completedSessions = computed<FocusSession[]>(() => {
    return this.sessions().filter((s) => s.status === 'COMPLETED');
  });

  readonly stats = computed(() =>
    computeGardenStats(this.sessions(), this.flowers(), this.nowMs()),
  );

  constructor() {
    if (this.isBrowser) {
      window.setInterval(() => {
        const now = Date.now();
        this.nowMs.set(now);
        const active = this.activeSession();
        if (active && active.status === 'RUNNING' && this.isAuthenticated()) {
          const elapsed = computeElapsedSeconds(active, now);
          if (elapsed >= active.durationMinutes * 60) {
            void this.completeSession(active.id);
          }
        }
      }, 250);
    }
  }

  private authHeaders(): Record<string, string> {
    const token = this.authToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  private async readErrorMessage(res: Response, fallback: string): Promise<string> {
    try {
      const data = (await res.json()) as { message?: string };
      return data.message || fallback;
    } catch {
      return fallback;
    }
  }

  selectFlower(flowerId: number): void {
    this.selectedFlowerId.set(flowerId);
  }

  getFlowerById(flowerId: number): Flower {
    return this.flowers().find((f) => f.id === flowerId) ?? this.flowers()[0];
  }

  async register(displayName: string, email: string, password: string): Promise<AuthUser> {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName, email, password }),
    });
    if (!res.ok) {
      throw new Error(await this.readErrorMessage(res, 'Could not create your account.'));
    }
    const data = (await res.json()) as AuthResponsePayload;
    this.authToken.set(data.token);
    this.currentUser.set(data.user);
    this.lastCompleted.set(null);
    await this.loadSessions();
    return data.user;
  }

  async login(email: string, password: string): Promise<AuthUser> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      throw new Error(await this.readErrorMessage(res, 'Invalid email or password.'));
    }
    const data = (await res.json()) as AuthResponsePayload;
    this.authToken.set(data.token);
    this.currentUser.set(data.user);
    this.lastCompleted.set(null);
    await this.loadSessions();
    return data.user;
  }

  logout(): void {
    this.authToken.set(null);
    this.currentUser.set(null);
    this.sessions.set([]);
    this.lastCompleted.set(null);
    this.syncError.set('');
  }

  async loadSessions(): Promise<void> {
    if (!this.isAuthenticated()) {
      this.sessions.set([]);
      return;
    }
    this.loadingSessions.set(true);
    this.syncError.set('');
    try {
      const res = await fetch('/api/sessions', {
        headers: this.authHeaders(),
      });
      if (res.status === 401) {
        this.logout();
        return;
      }
      if (!res.ok) {
        throw new Error(await this.readErrorMessage(res, 'Could not load your sessions.'));
      }
      const list = (await res.json()) as FocusSession[];
      this.sessions.set(list);
      this.nowMs.set(Date.now());
    } catch (err) {
      this.syncError.set(err instanceof Error ? err.message : 'Unable to sync sessions.');
    } finally {
      this.loadingSessions.set(false);
    }
  }

  async startSession(flowerId: number, durationMinutes: 5 | 15 | 25): Promise<FocusSession | null> {
    if (!this.isAuthenticated() || this.activeSession()) {
      return null;
    }
    this.syncError.set('');
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ flowerId, durationMinutes }),
    });
    if (!res.ok) {
      this.syncError.set(await this.readErrorMessage(res, 'Could not start session.'));
      return null;
    }
    const created = (await res.json()) as FocusSession;
    this.lastCompleted.set(null);
    this.sessions.update((list) => [created, ...list]);
    this.nowMs.set(Date.now());
    return created;
  }

  async pauseSession(id: string): Promise<void> {
    this.syncError.set('');
    const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/pause`, {
      method: 'PATCH',
      headers: this.authHeaders(),
    });
    if (!res.ok) {
      this.syncError.set(await this.readErrorMessage(res, 'Could not pause session.'));
      return;
    }
    const updated = (await res.json()) as FocusSession;
    this.sessions.update((list) => list.map((s) => (s.id === id ? updated : s)));
    this.nowMs.set(Date.now());
  }

  async resumeSession(id: string): Promise<void> {
    this.syncError.set('');
    const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/resume`, {
      method: 'PATCH',
      headers: this.authHeaders(),
    });
    if (!res.ok) {
      this.syncError.set(await this.readErrorMessage(res, 'Could not resume session.'));
      return;
    }
    const updated = (await res.json()) as FocusSession;
    this.sessions.update((list) => list.map((s) => (s.id === id ? updated : s)));
    this.nowMs.set(Date.now());
  }

  async resetSession(id: string): Promise<void> {
    this.syncError.set('');
    const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/reset`, {
      method: 'PATCH',
      headers: this.authHeaders(),
    });
    if (!res.ok) {
      this.syncError.set(await this.readErrorMessage(res, 'Could not reset session.'));
      return;
    }
    this.sessions.update((list) => list.filter((s) => s.id !== id));
    this.nowMs.set(Date.now());
  }

  async completeSession(id: string): Promise<void> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/complete`, {
      method: 'PATCH',
      headers: this.authHeaders(),
    });
    if (!res.ok) {
      this.syncError.set(await this.readErrorMessage(res, 'Could not complete session.'));
      return;
    }
    const completed = (await res.json()) as FocusSession;
    this.sessions.update((list) => list.map((s) => (s.id === id ? completed : s)));
    this.lastCompleted.set(completed);
    this.nowMs.set(Date.now());
  }

  clearLastCompleted(): void {
    this.lastCompleted.set(null);
  }
}
