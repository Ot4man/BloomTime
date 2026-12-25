import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GardenStore } from '../core/garden.store';
import {
  computeElapsedSeconds,
  computeGrowthPercentage,
  formatCountdown,
  getGrowthStage,
  getMotivationalMessage,
} from '../core/garden-math';
import { FlowerSvg } from '../components/flower-svg';

@Component({
  selector: 'app-focus-page',
  imports: [RouterLink, MatIconModule, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl px-6 py-12 text-[#35452E]">
      <div class="text-center">
        <p class="text-sm font-semibold text-[#718F43]">
          {{ statusCaption() }}
        </p>
        <h1 class="font-display mt-2 text-3xl font-semibold text-[#35452E] sm:text-4xl">
          {{ headingText() }}
        </h1>
        <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5A6B4F]">
          {{ motivationText() }}
        </p>
      </div>

      <!-- Centerpiece Timer Vessel -->
      <div
        class="storybook-panel relative mx-auto mt-8 flex max-w-lg flex-col items-center overflow-hidden rounded-[2.5rem] px-8 py-10"
      >
        @if (showBloomCelebration()) {
          <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <span class="animate-petal absolute left-[18%] top-2 h-3 w-3 rounded-full bg-[#F3B8CB]"></span>
            <span class="animate-petal absolute left-[38%] top-0 h-2.5 w-2.5 rounded-full bg-[#C8B6DF]" style="animation-delay: 0.4s"></span>
            <span class="animate-petal absolute left-[64%] top-3 h-3 w-3 rounded-full bg-[#EBB434]/85" style="animation-delay: 0.8s"></span>
            <span class="animate-petal absolute left-[82%] top-1 h-2.5 w-2.5 rounded-full bg-[#A4C765]" style="animation-delay: 1.1s"></span>
          </div>
        }

        <!-- Progress Ring + Growing Flower -->
        <div class="relative flex h-64 w-64 items-center justify-center rounded-full bg-[#F4E7CA]/65">
          <svg class="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
            <circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke="#E6D8B8"
              stroke-width="6"
            />
            <circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              [attr.stroke]="activeFlower().petalDeep"
              stroke-width="6"
              stroke-linecap="round"
              [attr.stroke-dasharray]="circumference"
              [attr.stroke-dashoffset]="ringOffset()"
              class="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <app-flower-svg
            [slug]="activeFlower().slug"
            [stage]="displayStage().index"
            sizeClass="w-44 h-44 -translate-y-2"
            [sway]="isRunning() || showBloomCelebration()"
            [bloomAnimate]="showBloomCelebration()"
          />
        </div>

        <!-- Stage & Growth Readout -->
        <div class="mt-2 flex items-center gap-2 text-xs text-[#5A6B4F]">
          <span>Stage {{ displayStage().index }} of 5</span>
          <span aria-hidden="true">·</span>
          <span>{{ displayStage().label }}</span>
          <span aria-hidden="true">·</span>
          <span class="font-mono-num font-semibold text-[#718F43]">{{ formattedGrowthPct() }}%</span>
        </div>

        <!-- Main Countdown Timer -->
        <p class="font-mono-num mt-3 text-6xl font-medium tracking-tight text-[#35452E]">
          {{ formattedCountdown() }}
        </p>

        <!-- Progress Bar -->
        <div class="mt-6 h-2.5 w-full max-w-xs overflow-hidden rounded-full border border-[#35452E]/12 bg-[#F4E7CA]">
          <div
            class="h-full rounded-full bg-[#718F43] transition-[width] duration-300"
            [style.width.%]="displayGrowthPct()"
          ></div>
        </div>

        <!-- Duration Picker (when idle) -->
        @if (!store.activeSession()) {
          <label for="focus-task-name" class="mt-6 block w-full max-w-xs text-left text-xs font-semibold text-[#5A6B4F]">
            What are you focusing on? <span class="font-normal">(optional)</span>
          </label>
          <input
            id="focus-task-name"
            type="text"
            maxlength="120"
            [value]="taskName()"
            (input)="onTaskNameInput($event)"
            placeholder="e.g. Review biology notes"
            class="mt-1 w-full max-w-xs rounded-xl border border-[#35452E]/20 bg-[#FFFDF8] px-4 py-2 text-sm text-[#35452E] outline-none focus:border-[#718F43]"
          />

          <div class="mt-7 flex flex-wrap items-center justify-center gap-2">
            @for (mins of durations; track mins) {
              <button
                type="button"
                (click)="setDuration(mins)"
                class="rounded-full border px-5 py-2 text-sm font-semibold transition-colors whitespace-nowrap"
                [class.bg-[#C8B6DF]]="durationMinutes() === mins"
                [class.border-[#35452E]/25]="durationMinutes() === mins"
                [class.text-[#35452E]]="durationMinutes() === mins"
                [class.bg-[#F4E7CA]]="durationMinutes() !== mins"
                [class.border-[#35452E]/10]="durationMinutes() !== mins"
                [class.text-[#5A6B4F]]="durationMinutes() !== mins"
              >
                {{ mins }} min
              </button>
            }
          </div>

          <!-- Quick Flower Selector -->
          <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
            @for (flower of store.flowers(); track flower.id) {
              <button
                type="button"
                (click)="chooseFlower(flower.id)"
                class="rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap"
                [class.border-[#718F43]]="store.selectedFlowerId() === flower.id"
                [class.bg-[#A4C765]/28]="store.selectedFlowerId() === flower.id"
                [class.text-[#35452E]]="store.selectedFlowerId() === flower.id"
                [class.border-[#35452E]/15]="store.selectedFlowerId() !== flower.id"
                [class.text-[#5A6B4F]]="store.selectedFlowerId() !== flower.id"
              >
                {{ flower.name }}
              </button>
            }
          </div>
        }

        <!-- Controls -->
        <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
          @if (!store.activeSession() && !store.isAuthenticated()) {
            <a
              routerLink="/auth"
              [queryParams]="{ returnTo: '/focus' }"
              class="storybook-btn-primary inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">person_add</mat-icon>
              Sign In to Grow & Save
            </a>
          }

          @if (!store.activeSession() && store.isAuthenticated()) {
            <button
              type="button"
              (click)="start()"
              class="storybook-btn-primary inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">play_arrow</mat-icon>
              Start
            </button>
          }

          @if (isRunning()) {
            <button
              type="button"
              (click)="pause()"
              class="inline-flex items-center gap-2 rounded-full border border-[#35452E]/20 bg-[#F3B8CB] px-7 py-3 text-sm font-semibold text-[#35452E] transition-opacity hover:opacity-90"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">pause</mat-icon>
              Pause
            </button>
          }

          @if (isPaused()) {
            <button
              type="button"
              (click)="resume()"
              class="storybook-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">play_arrow</mat-icon>
              Resume
            </button>
          }

          @if (store.activeSession()) {
            <button
              type="button"
              (click)="reset()"
              class="inline-flex items-center gap-2 rounded-full border border-[#35452E]/25 bg-[#F4E7CA] px-6 py-3 text-sm font-semibold text-[#35452E] transition-colors hover:bg-[#FFF5DF]"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">restart_alt</mat-icon>
              Reset
            </button>
            <button
              type="button"
              (click)="cancel()"
              class="inline-flex items-center gap-2 rounded-full border border-[#7B2E43]/30 bg-[#F3B8CB]/55 px-6 py-3 text-sm font-semibold text-[#58263A] transition-colors hover:bg-[#F3B8CB]"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">cancel</mat-icon>
              Cancel session
            </button>
          }
        </div>

        @if (store.syncError()) {
          <p class="mt-4 text-sm text-[#7B2E43]" role="alert">{{ store.syncError() }}</p>
        }
      </div>

      <p class="mt-6 text-center text-sm">
        <a routerLink="/session-history" class="font-semibold text-[#49634D] underline">View focus history</a>
      </p>

      <!-- Five-stage track beneath timer -->
      <div class="mx-auto mt-10 grid max-w-2xl grid-cols-5 gap-2 text-center">
        @for (label of stageLabels; track label.index) {
          <div
            class="border-t-2 pt-3 transition-colors"
            [class.border-[#718F43]]="displayStage().index >= label.index"
            [class.border-[#35452E]/18]="displayStage().index < label.index"
          >
            <p class="font-mono-num text-[11px] text-[#5A6B4F]">{{ label.pct }}</p>
            <p
              class="mt-0.5 text-xs font-semibold"
              [class.text-[#35452E]]="displayStage().index >= label.index"
              [class.text-[#5A6B4F]]="displayStage().index < label.index"
            >
              {{ label.name }}
            </p>
          </div>
        }
      </div>

      @if (showBloomCelebration()) {
        <div class="mx-auto mt-8 max-w-lg rounded-3xl border-2 border-[#718F43]/40 bg-[#EDF3E0] p-6 text-center">
          <p class="font-display text-xl font-semibold text-[#35452E]">
            Congratulations! Your {{ activeFlower().name }} bloomed completely.
          </p>
          <p class="mt-1 text-sm text-[#5A6B4F]">
            It has been planted safely in your garden collection.
          </p>
          <div class="mt-4 flex justify-center gap-3">
            <a
              routerLink="/garden"
              class="storybook-btn-primary rounded-full px-6 py-2 text-sm font-semibold"
            >
              Visit My Garden
            </a>
            <button
              type="button"
              (click)="store.clearLastCompleted()"
              class="rounded-full border border-[#35452E]/25 bg-[#FFF5DF] px-5 py-2 text-sm font-semibold text-[#35452E]"
            >
              Grow Another
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class FocusPage {
  protected readonly store = inject(GardenStore);
  protected readonly durations: (5 | 15 | 25)[] = [5, 15, 25];
  protected readonly durationMinutes = signal<5 | 15 | 25>(25);
  protected readonly taskName = signal('');
  protected readonly circumference = 2 * Math.PI * 110;

  protected readonly stageLabels = [
    { index: 1, name: 'Seed', pct: '0%' },
    { index: 2, name: 'Sprout', pct: '20%' },
    { index: 3, name: 'Plant', pct: '40%' },
    { index: 4, name: 'Bud', pct: '70%' },
    { index: 5, name: 'Bloom', pct: '100%' },
  ];

  protected readonly showBloomCelebration = computed(
    () => !this.store.activeSession() && this.store.lastCompleted() !== null,
  );

  protected readonly activeFlower = computed(() => {
    const active = this.store.activeSession();
    if (active) return this.store.getFlowerById(active.flowerId);
    const done = this.store.lastCompleted();
    if (done) return this.store.getFlowerById(done.flowerId);
    return this.store.selectedFlower();
  });

  protected readonly isRunning = computed(
    () => this.store.activeSession()?.status === 'RUNNING',
  );

  protected readonly isPaused = computed(
    () => this.store.activeSession()?.status === 'PAUSED',
  );

  protected readonly elapsedSeconds = computed(() => {
    const active = this.store.activeSession();
    if (!active) {
      const done = this.store.lastCompleted();
      return done ? done.durationMinutes * 60 : 0;
    }
    return computeElapsedSeconds(active, this.store.nowMs());
  });

  protected readonly totalSeconds = computed(() => {
    const active = this.store.activeSession();
    if (active) return active.durationMinutes * 60;
    const done = this.store.lastCompleted();
    if (done) return done.durationMinutes * 60;
    return this.durationMinutes() * 60;
  });

  protected readonly remainingSeconds = computed(() =>
    Math.max(0, this.totalSeconds() - this.elapsedSeconds()),
  );

  protected readonly displayGrowthPct = computed(() => {
    if (this.showBloomCelebration()) return 100;
    const active = this.store.activeSession();
    if (!active) return 0;
    return computeGrowthPercentage(this.elapsedSeconds(), active.durationMinutes);
  });

  protected readonly formattedGrowthPct = computed(() =>
    Math.round(this.displayGrowthPct()),
  );

  protected readonly displayStage = computed(() =>
    getGrowthStage(this.displayGrowthPct()),
  );

  protected readonly formattedCountdown = computed(() => {
    if (this.showBloomCelebration()) return '00:00';
    return formatCountdown(this.remainingSeconds());
  });

  protected readonly ringOffset = computed(() => {
    const fraction = Math.max(0, Math.min(1, this.displayGrowthPct() / 100));
    return this.circumference * (1 - fraction);
  });

  protected readonly statusCaption = computed(() => {
    if (this.showBloomCelebration()) return 'Session complete · Saved to your garden';
    if (this.isRunning()) return 'Focusing · Timestamp-tracked session';
    if (this.isPaused()) return 'Paused · Progress frozen';
    return 'Ready to plant';
  });

  protected readonly headingText = computed(() => {
    if (this.showBloomCelebration()) {
      return `${this.activeFlower().name} in Full Bloom`;
    }
    return this.activeFlower().name;
  });

  protected readonly motivationText = computed(() =>
    getMotivationalMessage(
      this.displayStage().index,
      this.isPaused(),
      !this.store.activeSession() && !this.showBloomCelebration(),
    ),
  );

  protected setDuration(mins: 5 | 15 | 25): void {
    this.store.clearLastCompleted();
    this.durationMinutes.set(mins);
  }

  protected chooseFlower(flowerId: number): void {
    this.store.clearLastCompleted();
    this.store.selectFlower(flowerId);
  }

  protected onTaskNameInput(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.taskName.set(input.value);
    }
  }

  protected start(): void {
    void this.store.startSession(this.store.selectedFlowerId(), this.durationMinutes(), this.taskName());
  }

  protected pause(): void {
    const active = this.store.activeSession();
    if (active) void this.store.pauseSession(active.id);
  }

  protected resume(): void {
    const active = this.store.activeSession();
    if (active) void this.store.resumeSession(active.id);
  }

  protected reset(): void {
    const active = this.store.activeSession();
    if (active) void this.store.resetSession(active.id);
  }

  protected cancel(): void {
    const active = this.store.activeSession();
    if (active) void this.store.cancelSession(active.id);
  }
}
