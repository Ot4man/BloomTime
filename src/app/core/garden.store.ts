import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { BloomtimeApiError, BloomtimeApiService } from './bloomtime-api.service';
import { BLOOM_FLOWERS, type Flower } from './flowers';
import { TimerSoundService } from './timer-sound.service';
import {
  computeElapsedSeconds,
  computeGardenStats,
  formatCountdown,
  type FocusSession,
} from './garden-math';

export interface AuthUser {
  role?: 'ADMIN' | 'USER';
  id: number;
  displayName: string;
  email: string;
  createdAt: string;
}

interface AuthResponsePayload {
  token: string;
  user: AuthUser;
}

interface SessionRequest {
  flowerId: number;
  durationMinutes: 5 | 15 | 25;
  taskName: string | null;
}

@Injectable({ providedIn: 'root' })
export class GardenStore {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly api = inject(BloomtimeApiService);
  private readonly sound = inject(TimerSoundService);

  // Hold the Bearer access token strictly in memory (never in localStorage or sessionStorage).
  private readonly authToken = signal<string | null>(null);
  private clockOffsetMs = 0;
  private nextCompletionAttempt = 0;
  private loadVersion = 0;
  private readonly changes = this.isBrowser && typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('bloomtime-focus')
    : null;
  readonly changingSession = signal(false);
  readonly replacement = signal<{ id: number; request: SessionRequest } | null>(null);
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

  readonly elapsedSeconds = computed(() => {
    const active = this.activeSession();
    return active ? computeElapsedSeconds(active, this.nowMs() + this.clockOffsetMs) : 0;
  });

  readonly remainingSeconds = computed(() => {
    const active = this.activeSession();
    return active ? Math.max(0, active.durationMinutes * 60 - this.elapsedSeconds()) : 0;
  });

  readonly countdown = computed(() => formatCountdown(this.remainingSeconds()));

  readonly completedSessions = computed<FocusSession[]>(() => {
    return this.sessions().filter((s) => s.status === 'COMPLETED');
  });

  readonly stats = computed(() =>
    computeGardenStats(this.sessions(), this.flowers(), this.nowMs()),
  );

  constructor() {
    if (this.isBrowser) {
      void this.restoreSession();
      const interval = window.setInterval(() => this.tick(), 250);
      const onVisible = () => {
        if (!document.hidden && this.isAuthenticated()) void this.loadSessions();
      };
      document.addEventListener('visibilitychange', onVisible);
      inject(DestroyRef).onDestroy(() => {
        window.clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisible);
        this.changes?.close();
      });
      if (this.changes) {
        this.changes.onmessage = ({ data }) => {
          if (data === this.currentUser()?.id) void this.loadSessions();
        };
      }
    }
  }

  private tick(): void {
    const now = Date.now();
    this.nowMs.set(now);
    const active = this.activeSession();
    if (active?.status === 'RUNNING' && this.remainingSeconds() === 0 &&
        !this.loadingSessions() && !this.changingSession() && now >= this.nextCompletionAttempt) {
      this.nextCompletionAttempt = now + 5000;
      void this.completeSession(active.id);
    }
  }

  private syncClock(session: FocusSession | null): void {
    const now = Date.now();
    const serverMs = Date.parse(session?.serverTime ?? '');
    this.clockOffsetMs = Number.isFinite(serverMs) ? serverMs - now : 0;
    if (!session) this.nextCompletionAttempt = 0;
    this.nowMs.set(now);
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
    if (this.currentUser()) this.clearAuthenticatedUser();
    this.authToken.set(data.token);
    this.api.setAccessToken(data.token, () => {
      this.clearAuthenticatedUser();
      this.syncError.set('Your session expired. Please sign in again.');
    });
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
    this.loadVersion++;
    this.loadingSessions.set(false);
    this.changingSession.set(false);
    this.replacement.set(null);
    this.authToken.set(null);
    this.api.setAccessToken(null);
    this.currentUser.set(null);
    this.sessions.set([]);
    this.lastCompleted.set(null);
    this.syncError.set('');
  }

  async loadSessions(announceCompletion = true): Promise<void> {
    if (!this.isAuthenticated()) {
      this.sessions.set([]);
      return;
    }
    this.loadingSessions.set(true);
    const version = ++this.loadVersion;
    this.syncError.set('');
    try {
      const list = await this.api.get<FocusSession[]>('/sessions');
      if (version !== this.loadVersion) return;
      const previous = this.activeSession();
      this.sessions.set(list);
      this.syncClock(this.activeSession());
      if (previous) {
        const updated = list.find((session) => session.id === previous.id);
        if (updated?.status === 'COMPLETED') {
          this.lastCompleted.set(updated);
          if (announceCompletion && previous.status === 'RUNNING') {
            this.sound.complete(this.currentUser()!.id, updated.id);
          }
        }
      }
      if (this.activeSession()) this.lastCompleted.set(null);
      if (this.replacement()?.id !== this.activeSession()?.id) this.replacement.set(null);
    } catch (err) {
      if (version !== this.loadVersion) return;
      if (err instanceof BloomtimeApiError && err.status === 401) {
        this.clearAuthenticatedUser();
      }
      this.syncError.set(err instanceof Error ? err.message : 'Unable to sync sessions.');
    } finally {
      if (version === this.loadVersion) this.loadingSessions.set(false);
    }
  }

  async startSession(
    flowerId: number,
    durationMinutes: 5 | 15 | 25,
    taskName = '',
  ): Promise<FocusSession | null> {
    void this.sound.unlock();
    if (!this.isAuthenticated() || this.changingSession() || this.loadingSessions() || this.replacement()) {
      return null;
    }
    const request = { flowerId, durationMinutes, taskName: taskName.trim() || null };
    const active = this.activeSession();
    if (active) {
      this.replacement.set({ id: active.id, request });
      return null;
    }
    return this.createSession(request);
  }

  async confirmReplacement(): Promise<void> {
    const pending = this.replacement();
    this.replacement.set(null);
    if (!pending || pending.id !== this.activeSession()?.id || this.changingSession()) return;
    const userId = this.currentUser()?.id;
    const cancelled = await this.updateSession(pending.id, 'cancel');
    if (cancelled?.status === 'CANCELLED' && userId === this.currentUser()?.id) {
      await this.createSession(pending.request);
    }
  }

  private async createSession(request: SessionRequest): Promise<FocusSession | null> {
    const userId = this.currentUser()?.id;
    this.changingSession.set(true);
    this.syncError.set('');
    try {
      const created = await this.api.post<FocusSession>('/sessions', request);
      if (userId !== this.currentUser()?.id) return null;
      this.lastCompleted.set(null);
      this.sessions.update((list) => [created, ...list.filter((session) => session.id !== created.id)]);
      this.sessionChanged(created);
      return created;
    } catch (error) {
      if (userId !== this.currentUser()?.id) return null;
      if (error instanceof BloomtimeApiError && error.status === 409) {
        await this.loadSessions();
        const active = this.activeSession();
        if (active && !this.syncError()) {
          this.replacement.set({ id: active.id, request });
          return null;
        }
      }
      this.syncError.set(error instanceof Error ? error.message : 'Could not start session.');
      return null;
    } finally {
      this.changingSession.set(false);
    }
  }

  private sessionChanged(session: FocusSession): void {
    // A list request started before this write may contain an older snapshot.
    this.loadVersion++;
    this.loadingSessions.set(false);
    this.syncClock(this.activeSession());
    if (this.replacement()?.id !== this.activeSession()?.id) this.replacement.set(null);
    this.changes?.postMessage(this.currentUser()?.id);
    if (this.sessions().some((item) => item.id !== session.id &&
        (item.status === 'RUNNING' || item.status === 'PAUSED'))) {
      void this.loadSessions();
    }
  }

  async pauseSession(id: number): Promise<void> {
    await this.updateSession(id, 'pause');
  }

  async resumeSession(id: number): Promise<void> {
    void this.sound.unlock();
    await this.updateSession(id, 'resume');
  }

  async resetSession(id: number): Promise<void> {
    await this.updateSession(id, 'reset');
  }

  async cancelSession(id: number): Promise<void> {
    await this.updateSession(id, 'cancel');
  }

  async completeSession(id: number): Promise<void> {
    await this.updateSession(id, 'complete');
  }

  private async updateSession(
    id: number,
    action: 'pause' | 'resume' | 'reset' | 'cancel' | 'complete',
  ): Promise<FocusSession | null> {
    const userId = this.currentUser()?.id;
    if (!userId || this.changingSession()) return null;
    const previous = this.activeSession();
    this.changingSession.set(true);
    this.syncError.set('');
    try {
      const updated = await this.api.patch<FocusSession>(`/sessions/${id}/${action}`);
      if (userId !== this.currentUser()?.id) return null;
      this.sessions.update((list) => list.map((session) => session.id === id ? updated : session));
      if (updated.status === 'COMPLETED') this.lastCompleted.set(updated);
      if (action === 'complete' && updated.status === 'COMPLETED' &&
          previous?.id === id && previous.status === 'RUNNING') {
        this.sound.complete(userId, updated.id);
      }
      this.sessionChanged(updated);
      return updated;
    } catch (error) {
      if (userId !== this.currentUser()?.id) return null;
      if (error instanceof BloomtimeApiError && error.status === 409) {
        await this.loadSessions(action === 'complete');
        if (this.activeSession()?.id !== id) return null;
      }
      this.syncError.set(error instanceof Error ? error.message : `Could not ${action} session.`);
      return null;
    } finally {
      this.changingSession.set(false);
    }
  }

  clearLastCompleted(): void {
    this.lastCompleted.set(null);
  }
}
