import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

type TimerState = 'IDLE' | 'RUNNING' | 'PAUSED';

@Component({
  selector: 'app-iso-timer-panel',
  imports: [RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="storybook-panel w-[248px] rounded-2xl p-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="font-mono-num text-[11px] font-semibold text-[#35452E]">{{ clockText() }}</p>
          <p class="text-[10px] text-[#5A6B4F]">{{ dateText() }}</p>
        </div>
        <button
          type="button"
          (click)="collapsed.set(!collapsed())"
          [attr.aria-label]="collapsed() ? 'Expand focus timer' : 'Collapse focus timer'"
          class="flex h-6 w-6 items-center justify-center rounded-full text-[#35452E] hover:bg-[#F4E7CA]"
        >
          <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">
            {{ collapsed() ? 'expand_more' : 'expand_less' }}
          </mat-icon>
        </button>
      </div>

      @if (!collapsed()) {
        <div class="mt-2.5 flex items-baseline justify-between gap-2">
          <span class="font-mono-num text-3xl font-semibold tracking-tight text-[#35452E]">
            {{ countdownText() }}
          </span>
          <span class="text-[10px] font-semibold text-[#718F43]">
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
                  ? 'bg-[#718F43] text-[#FFF5DF] border border-[#35452E]/35'
                  : 'bg-[#F4E7CA] text-[#35452E] hover:bg-[#EAD9B5]'
              "
            >
              {{ d }} min
            </button>
          }
        </div>

        <!-- Controls -->
        <div class="mt-2.5 flex items-center gap-1.5">
          @if (timerState() === 'IDLE') {
            <button
              type="button"
              (click)="start()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">play_arrow</mat-icon>
              Start
            </button>
          } @else if (timerState() === 'RUNNING') {
            <button
              type="button"
              (click)="pause()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">pause</mat-icon>
              Pause
            </button>
            <button
              type="button"
              (click)="cancel()"
              class="inline-flex items-center justify-center rounded-full border border-[#35452E]/25 bg-[#F4E7CA] px-3 py-1.5 text-xs font-medium text-[#35452E] hover:bg-[#EAD9B5]"
            >
              Cancel
            </button>
          } @else {
            <button
              type="button"
              (click)="resume()"
              class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">play_arrow</mat-icon>
              Resume
            </button>
            <button
              type="button"
              (click)="cancel()"
              class="inline-flex items-center justify-center rounded-full border border-[#35452E]/25 bg-[#F4E7CA] px-3 py-1.5 text-xs font-medium text-[#35452E] hover:bg-[#EAD9B5]"
            >
              Cancel
            </button>
          }
        </div>
        <p class="mt-2 text-[10px] leading-snug text-[#5A6B4F]">
          Quick timer · Use <a routerLink="/focus" class="font-semibold text-[#49634D] underline">Focus Timer</a> for saved XP &amp; coins
        </p>
      }
    </div>
  `,
})
export class IsoTimerPanel {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  readonly sessionPreviewNotice = output<string>();

  protected readonly durations: (5 | 15 | 25)[] = [5, 15, 25];
  protected readonly collapsed = signal(false);
  protected readonly durationMinutes = signal<5 | 15 | 25>(25);
  protected readonly timerState = signal<TimerState>('IDLE');
  protected readonly remainingSeconds = signal<number>(25 * 60);
  private readonly nowTick = signal<number>(Date.now());
  private startedAtMs: number | null = null;
  private accumulatedSec = 0;

  constructor() {
    if (this.isBrowser) {
      const intervalId = window.setInterval(() => {
        const now = Date.now();
        this.nowTick.set(now);
        if (this.timerState() === 'RUNNING' && this.startedAtMs !== null) {
          const elapsed = this.accumulatedSec + (now - this.startedAtMs) / 1000;
          const total = this.durationMinutes() * 60;
          const left = Math.max(0, Math.ceil(total - elapsed));
          this.remainingSeconds.set(left);
          if (left <= 0) {
            this.timerState.set('IDLE');
            this.startedAtMs = null;
            this.accumulatedSec = 0;
            this.remainingSeconds.set(total);
            this.sessionPreviewNotice.emit(
              'Focus block finished! Use Focus Timer to save sessions and earn rewards.',
            );
          }
        }
      }, 500);
      this.destroyRef.onDestroy(() => window.clearInterval(intervalId));
    }
  }

  protected readonly clockText = computed(() => {
    if (!this.isBrowser) return '--:--';
    return new Date(this.nowTick()).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  protected readonly dateText = computed(() => {
    if (!this.isBrowser) return '';
    return new Date(this.nowTick()).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  });

  protected readonly countdownText = computed(() => {
    const total = this.remainingSeconds();
    const mm = Math.floor(total / 60).toString().padStart(2, '0');
    const ss = (total % 60).toString().padStart(2, '0');
    return `${mm}:${ss}`;
  });

  protected readonly statusLabel = computed(() => {
    const s = this.timerState();
    if (s === 'RUNNING') return 'Focusing';
    if (s === 'PAUSED') return 'Paused';
    return 'Ready';
  });

  protected setDuration(minutes: 5 | 15 | 25): void {
    this.durationMinutes.set(minutes);
    this.remainingSeconds.set(minutes * 60);
    this.accumulatedSec = 0;
  }

  protected start(): void {
    this.accumulatedSec = 0;
    this.startedAtMs = Date.now();
    this.remainingSeconds.set(this.durationMinutes() * 60);
    this.timerState.set('RUNNING');
  }

  protected pause(): void {
    if (this.startedAtMs !== null) {
      this.accumulatedSec += (Date.now() - this.startedAtMs) / 1000;
      this.startedAtMs = null;
    }
    this.timerState.set('PAUSED');
  }

  protected resume(): void {
    this.startedAtMs = Date.now();
    this.timerState.set('RUNNING');
  }

  protected cancel(): void {
    this.startedAtMs = null;
    this.accumulatedSec = 0;
    this.timerState.set('IDLE');
    this.remainingSeconds.set(this.durationMinutes() * 60);
  }
}
