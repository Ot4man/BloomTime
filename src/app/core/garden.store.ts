import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { BloomtimeApiError, BloomtimeApiService } from './bloomtime-api.service';
import { BLOOM_FLOWERS, type Flower } from './flowers';
import {
  computeElapsedSeconds,
  computeGardenStats,
  type FocusSession,
} from './garden-math';

export interface AuthUser {
  id: number;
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
  private readonly api = inject(BloomtimeApiService);

  // Hold the Bearer access token strictly in memory (never in localStorage or sessionStorage).
  private readonly authToken = signal<string | null>(null);
  private completingSessionId: number | null = null;
  readonly currentUser = signal<AuthUser | null>(null);
  readonly isAuthenticated = computed(() => Boolean(this.authToken() && this.currentUser()));
  readonly restoringSession = signal<boolean>(true);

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
      void this.restoreSession();
      window.setInterval(() => {
        const now = Date.now();
        this.nowMs.set(now);
        const active = this.activeSession();
        if (active && active.status === 'RUNNING' && this.isAuthenticated()) {
          const elapsed = computeElapsedSeconds(active, now);
          if (elapsed >= active.durationMinutes * 60 && this.completingSessionId !== active.id) {
            void this.completeSession(active.id);
          }
        }
      }, 250);
    }
  }

  private async restoreSession(): Promise<void> {
    try {
      const data = await this.api.post<AuthResponsePayload>(
        '/auth/browser-session',
        undefined,
        { 'X-BloomTime-Session': '1' },
      );
      this.setAuthenticatedUser(data);
      await this.loadSessions();
    } catch (error) {
      if (!(error instanceof BloomtimeApiError) || error.status !== 401) {
        this.syncError.set(error instanceof Error ? error.message : 'Could not restore your session.');
      }
    } finally {
      this.restoringSession.set(false);
    }
  }

  private setAuthenticatedUser(data: AuthResponsePayload): void {
    this.authToken.set(data.token);
    this.api.setAccessToken(data.token);
    this.currentUser.set(data.user);
    this.lastCompleted.set(null);
  }

  selectFlower(flowerId: number): void {
    this.selectedFlowerId.set(flowerId);
  }

  getFlowerById(flowerId: number): Flower {
    return this.flowers().find((f) => f.id === flowerId) ?? this.flowers()[0];
  }

  async register(displayName: string, email: string, password: string): Promise<AuthUser> {
    const data = await this.api.post<AuthResponsePayload>('/auth/register', {
      displayName,
      email,
      password,
    });
    this.setAuthenticatedUser(data);
    await this.loadSessions();
    return data.user;
  }

  async login(email: string, password: string): Promise<AuthUser> {
    const data = await this.api.post<AuthResponsePayload>('/auth/login', { email, password });
    this.setAuthenticatedUser(data);
    await this.loadSessions();
    return data.user;
  }

  async logout(): Promise<void> {
    try {
      await this.api.delete<void>('/auth/browser-session', { 'X-BloomTime-Session': '1' });
    } finally {
      this.clearAuthenticatedUser();
    }
  }

  private clearAuthenticatedUser(): void {
    this.authToken.set(null);
    this.api.setAccessToken(null);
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
      const list = await this.api.get<FocusSession[]>('/sessions');
      this.sessions.set(list);
      this.nowMs.set(Date.now());
    } catch (err) {
      if (err instanceof BloomtimeApiError && err.status === 401) {
        this.clearAuthenticatedUser();
      }
      this.syncError.set(err instanceof Error ? err.message : 'Unable to sync sessions.');
    } finally {
      this.loadingSessions.set(false);
    }
  }

  async startSession(
    flowerId: number,
    durationMinutes: 5 | 15 | 25,
    taskName = '',
  ): Promise<FocusSession | null> {
    if (!this.isAuthenticated() || this.activeSession()) {
      return null;
    }
    this.syncError.set('');
    try {
      const created = await this.api.post<FocusSession>('/sessions', {
        flowerId,
        durationMinutes,
        taskName: taskName.trim() || null,
      });
      this.lastCompleted.set(null);
      this.sessions.update((list) => [created, ...list]);
      this.nowMs.set(Date.now());
      return created;
    } catch (error) {
      this.syncError.set(error instanceof Error ? error.message : 'Could not start session.');
      return null;
    }
  }

  async pauseSession(id: number): Promise<void> {
    this.syncError.set('');
    await this.updateSession(id, 'pause');
  }

  async resumeSession(id: number): Promise<void> {
    this.syncError.set('');
    await this.updateSession(id, 'resume');
  }

  async resetSession(id: number): Promise<void> {
    this.syncError.set('');
    await this.updateSession(id, 'reset');
  }

  async cancelSession(id: number): Promise<void> {
    this.syncError.set('');
    await this.updateSession(id, 'cancel');
  }

  async completeSession(id: number): Promise<void> {
    if (this.completingSessionId === id) return;
    this.completingSessionId = id;
    this.syncError.set('');
    try {
      await this.updateSession(id, 'complete');
    } finally {
      if (this.completingSessionId === id) {
        this.completingSessionId = null;
      }
    }
  }

  private async updateSession(
    id: number,
    action: 'pause' | 'resume' | 'reset' | 'cancel' | 'complete',
  ): Promise<void> {
    try {
      const updated = await this.api.patch<FocusSession>(`/sessions/${id}/${action}`);
      this.sessions.update((list) => list.map((session) => session.id === id ? updated : session));
      if (updated.status === 'COMPLETED') this.lastCompleted.set(updated);
      this.nowMs.set(Date.now());
    } catch (error) {
      this.syncError.set(error instanceof Error ? error.message : `Could not ${action} session.`);
    }
  }

  clearLastCompleted(): void {
    this.lastCompleted.set(null);
  }
}
