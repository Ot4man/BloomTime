import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GardenStore } from '../core/garden.store';

type SessionFilter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

@Component({
  selector: 'app-session-history-page',
  imports: [DatePipe, RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl px-6 py-10 text-bloom-ink">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-semibold">Focus History</h1>
          <p class="mt-2 text-sm text-bloom-ink-soft">Review sessions, task names, and outcomes.</p>
        </div>
        <a routerLink="/focus" class="storybook-btn-primary rounded-full px-5 py-2 text-sm">Start focusing</a>
      </div>

      @if (!store.isAuthenticated()) {
        <p class="mt-6 rounded-xl bg-bloom-parchment p-4 text-sm">
          Sign in to view your saved focus sessions.
          <a routerLink="/auth" [queryParams]="{ returnTo: '/session-history' }" class="font-semibold underline">Sign in</a>
        </p>
      } @else {
        @if (store.syncError()) {
          <p role="alert" class="mt-5 text-sm text-bloom-danger">{{ store.syncError() }}</p>
        }
        <div class="mt-6 flex flex-wrap gap-2" aria-label="Session filters">
          @for (filter of filters; track filter.id) {
            <button type="button" [attr.aria-pressed]="selectedFilter() === filter.id"
              (click)="selectedFilter.set(filter.id)" class="rounded-full px-4 py-2 text-sm"
              [class.bg-bloom-forest-fill]="selectedFilter() === filter.id"
              [class.text-bloom-white-ink]="selectedFilter() === filter.id"
              [class.bg-bloom-parchment-muted]="selectedFilter() !== filter.id">
              {{ filter.label }}
            </button>
          }
          <button type="button" (click)="refresh()" [disabled]="store.loadingSessions()" class="ml-auto text-sm underline">
            {{ store.loadingSessions() ? 'Refreshing…' : 'Refresh' }}
          </button>
        </div>

        @if (store.loadingSessions() && store.sessions().length === 0) {
          <p role="status" class="mt-6">Loading focus sessions…</p>
        } @else if (sessions().length === 0) {
          <p class="mt-6 text-sm text-bloom-ink-soft">No sessions match this filter.</p>
        } @else {
          <ul class="mt-4 space-y-3">
            @for (session of sessions(); track session.id) {
              <li class="storybook-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
                <div class="flex items-center gap-3">
                  <mat-icon class="text-bloom-moss">spa</mat-icon>
                  <div>
                    <h2 class="font-semibold">{{ session.taskName || store.getFlowerById(session.flowerId).name + ' focus session' }}</h2>
                    <p class="mt-1 text-xs text-bloom-ink-soft">
                      {{ store.getFlowerById(session.flowerId).name }} · {{ session.durationMinutes }} min ·
                      {{ session.createdAt | date:'medium' }}
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <span class="rounded-full bg-bloom-parchment px-3 py-1 text-xs font-semibold">{{ session.status }}</span>
                  @if (session.status === 'RUNNING' || session.status === 'PAUSED') {
                    <button type="button" (click)="cancel(session.id)" class="text-sm text-bloom-danger underline">
                      Cancel
                    </button>
                  }
                </div>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class SessionHistoryPage {
  protected readonly store = inject(GardenStore);
  protected readonly filters: { id: SessionFilter; label: string }[] = [
    { id: 'ALL', label: 'All' },
    { id: 'ACTIVE', label: 'In progress' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'CANCELLED', label: 'Cancelled' },
  ];
  protected readonly selectedFilter = signal<SessionFilter>('ALL');
  protected readonly sessions = computed(() => {
    const filter = this.selectedFilter();
    return this.store.sessions().filter((session) => {
      if (filter === 'ALL') return true;
      if (filter === 'ACTIVE') return session.status === 'RUNNING' || session.status === 'PAUSED';
      return session.status === filter;
    });
  });

  protected refresh(): void {
    void this.store.loadSessions();
  }

  protected cancel(id: number): void {
    void this.store.cancelSession(id);
  }
}
