import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { GardenStore } from '../../core/garden.store';
import { formatCountdown } from '../../core/garden-math';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-iso-timer-panel',
  imports: [RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="storybook-panel w-[248px] rounded-2xl p-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="font-mono-num text-[11px] font-semibold text-bloom-ink">{{ collapsed() && store.activeSession() ? store.countdown() : clockText() }}</p>
          <p class="text-[10px] text-bloom-ink-soft">{{ collapsed() && store.activeSession() ? statusLabel() : dateText() }}</p>
        </div>
        <button
          type="button"
          (click)="collapsed.set(!collapsed())"
          [attr.aria-label]="collapsed() ? 'Expand focus timer' : 'Collapse focus timer'"
          class="flex h-6 w-6 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
        >
          <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">
            {{ collapsed() ? 'expand_more' : 'expand_less' }}
          </mat-icon>
        </button>
      </div>

      @if (!collapsed()) {
        <div class="mt-2.5 flex items-baseline justify-between gap-2">
          <span class="font-mono-num text-3xl font-semibold tracking-tight text-bloom-ink">
            {{ countdownText() }}
          </span>
          <span class="text-[10px] font-semibold text-bloom-moss">
            {{ statusLabel() }}
          </span>
        </div>

        <!-- Duration buttons -->
        <div class="mt-2.5 grid grid-cols-3 gap-1">
          @for (d of durations; track d) {
            <button
              type="button"
              [disabled]="timerState() !== 'IDLE'"
              (click)="setDuration(d)"
              class="rounded-full py-1 text-[11px] font-medium transition-colors disabled:opacity-50"
              [class]="
                durationMinutes() === d
                  ? 'bg-bloom-moss text-bloom-on-accent border border-bloom-ink/35'
                  : 'bg-bloom-parchment text-bloom-ink hover:bg-bloom-parchment-hover'
              "
            >
              {{ d }} min
            </button>
          }
        </div>

        <!-- Controls -->
        <div class="mt-2.5 flex items-center gap-1.5">
          @if (store.restoringSession()) {
            <span role="status" class="text-xs">Restoring session…</span>
          } @else if (!store.isAuthenticated()) {
            <a routerLink="/auth" [queryParams]="{ returnTo: returnTo() }" class="text-xs underline">Sign in to start focusing</a>
          } @else if (timerState() === 'IDLE') {
            <button
              type="button"
              [disabled]="store.changingSession() || store.loadingSessions()"
              (click)="start()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">play_arrow</mat-icon>
              Start
            </button>
          } @else if (timerState() === 'RUNNING') {
            <button
              type="button"
              [disabled]="store.changingSession() || store.loadingSessions()"
              (click)="pause()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">pause</mat-icon>
              Pause
            </button>
            <button
              type="button"
              [disabled]="store.changingSession() || store.loadingSessions()"
              (click)="cancel()"
              class="inline-flex items-center justify-center rounded-full border border-bloom-ink/25 bg-bloom-parchment px-3 py-1.5 text-xs font-medium text-bloom-ink hover:bg-bloom-parchment-hover"
            >
              Cancel
            </button>
          } @else {
            <button
              type="button"
              [disabled]="store.changingSession() || store.loadingSessions()"
              (click)="resume()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">play_arrow</mat-icon>
              Resume
            </button>
            <button
              type="button"
              [disabled]="store.changingSession() || store.loadingSessions()"
              (click)="cancel()"
              class="inline-flex items-center justify-center rounded-full border border-bloom-ink/25 bg-bloom-parchment px-3 py-1.5 text-xs font-medium text-bloom-ink hover:bg-bloom-parchment-hover"
            >
              Cancel
            </button>
          }
        </div>
        <p class="mt-2 text-[10px] leading-snug text-bloom-ink-soft">
          <a routerLink="/focus" class="font-semibold text-bloom-forest underline">Open Focus Timer</a>
        </p>
        @if (store.syncError()) {
          <p role="alert" class="text-xs text-bloom-danger">{{ store.syncError() }}</p>
        }
      }
    </div>
  `,
})
export class IsoTimerPanel {
  readonly returnTo = input('/garden');
  protected readonly store = inject(GardenStore);
  protected readonly durations: (5 | 15 | 25)[] = [5, 15, 25];
  protected readonly collapsed = signal(false);
  private readonly selectedDuration = signal<5 | 15 | 25>(25);
  protected readonly durationMinutes = computed(() =>
    this.store.activeSession()?.durationMinutes ?? this.selectedDuration(),
  );
  protected readonly timerState = computed(() => this.store.activeSession()?.status ?? 'IDLE');
  protected readonly countdownText = computed(() =>
    this.store.activeSession() ? this.store.countdown() : formatCountdown(this.durationMinutes() * 60),
  );
  protected readonly clockText = computed(() =>
    new Date(this.store.nowMs()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  );
  protected readonly dateText = computed(() => new Date(this.store.nowMs()).toLocaleDateString('en-US'));
  protected readonly statusLabel = computed(() => {
    if (this.timerState() === 'RUNNING') return 'Focusing';
    if (this.timerState() === 'PAUSED') return 'Paused';
    return 'Ready';
  });

  protected setDuration(minutes: 5 | 15 | 25): void {
    this.selectedDuration.set(minutes);
  }

  protected start(): void {
    void this.store.startSession(this.store.selectedFlowerId(), this.selectedDuration());
  }

  protected pause(): void {
    const active = this.store.activeSession();
    if (active) void this.store.pauseSession(active.id);
  }

  protected resume(): void {
    const active = this.store.activeSession();
    if (active) void this.store.resumeSession(active.id);
  }

  protected cancel(): void {
    const active = this.store.activeSession();
    if (active) void this.store.cancelSession(active.id);
  }
}
