import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GardenStore } from '../core/garden.store';
import { FlowerSvg } from '../components/flower-svg';

@Component({
  selector: 'app-statistics-page',
  imports: [RouterLink, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-6 py-12 text-bloom-ink">
      <div>
        <p class="text-sm font-semibold text-bloom-moss">Real session insights</p>
        <h1 class="font-display mt-1 text-3xl font-semibold text-bloom-ink sm:text-4xl">
          Garden Statistics
        </h1>
        <p class="mt-2 max-w-xl text-sm text-bloom-ink-soft">
          Every chart and total below updates directly from your completed focus sessions.
        </p>
      </div>

      <div class="mt-8 grid grid-cols-1 gap-6 border-y border-bloom-ink/15 py-6 sm:grid-cols-3">
        <div>
          <p class="text-xs font-medium text-bloom-ink-soft">Total Focus Sessions</p>
          <p class="font-mono-num mt-1 text-4xl font-medium text-bloom-ink">
            {{ store.stats().totalSessions }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium text-bloom-ink-soft">Total Focused Time</p>
          <p class="font-mono-num mt-1 text-4xl font-medium text-bloom-ink">
            {{ store.stats().totalMinutes }} <span class="text-base text-bloom-ink-soft">min</span>
          </p>
        </div>
        <div>
          <p class="text-xs font-medium text-bloom-ink-soft">Flowers Grown</p>
          <p class="font-mono-num mt-1 text-4xl font-medium text-bloom-ink">
            {{ store.stats().flowersGrown }}
          </p>
        </div>
      </div>

      @if (store.stats().totalSessions === 0) {
        <div class="storybook-card mt-10 rounded-[2rem] p-12 text-center">
          <app-flower-svg slug="lavender" [stage]="2" sizeClass="w-32 h-32 mx-auto" />
          <h2 class="font-display mt-2 text-2xl font-semibold text-bloom-ink">
            {{ store.isAuthenticated() ? 'Your focus log is just starting' : 'Sign in to track progress' }}
          </h2>
          <p class="mx-auto mt-2 max-w-md text-sm text-bloom-ink-soft">
            {{
              store.isAuthenticated()
                ? 'No synthetic or placeholder stats are shown here. Complete a focus session to watch your daily activity and flower breakdown grow.'
                : 'Create an account or sign in to save completed focus sessions and view your personal weekly charts.'
            }}
          </p>
          <a
            [routerLink]="store.isAuthenticated() ? '/focus' : '/auth'"
            class="storybook-btn-primary mt-6 inline-flex rounded-full px-7 py-2.5 text-sm font-semibold"
          >
            {{ store.isAuthenticated() ? 'Start First Session' : 'Create Account' }}
          </a>
        </div>
      } @else {
        <div class="mt-10 grid gap-6 lg:grid-cols-2">
          <!-- 7-Day Botanical Activity Chart -->
          <section class="storybook-card rounded-[2rem] p-8">
            <h2 class="font-display text-xl font-semibold text-bloom-ink">Weekly Activity</h2>
            <p class="mt-1 text-xs text-bloom-ink-soft">Focused minutes over the past 7 days</p>
            <div class="mt-8 flex h-52 items-end justify-between gap-3">
              @for (day of store.stats().dailyActivity; track day.dateKey) {
                <div class="flex flex-1 flex-col items-center gap-2">
                  <span class="font-mono-num text-[11px] text-bloom-ink-soft">
                    {{ day.minutes > 0 ? day.minutes : '' }}
                  </span>
                  <div class="flex h-36 w-full items-end rounded-full border border-bloom-ink/10 bg-bloom-parchment p-1">
                    <div
                      class="w-full rounded-full bg-bloom-moss transition-all duration-300"
                      [style.height.%]="dailyBarHeight(day.minutes)"
                    ></div>
                  </div>
                  <span class="text-xs font-semibold text-bloom-forest">{{ day.dayLabel }}</span>
                </div>
              }
            </div>
          </section>

          <!-- Blooms by Flower -->
          <section class="storybook-card rounded-[2rem] p-8">
            <h2 class="font-display text-xl font-semibold text-bloom-ink">Blooms by Variety</h2>
            <p class="mt-1 text-xs text-bloom-ink-soft">Completed flowers in your collection</p>
            <div class="mt-6 space-y-5">
              @for (row of store.stats().byFlower; track row.flower.id) {
                <div>
                  <div class="flex items-center justify-between text-sm">
                    <span class="font-semibold text-bloom-ink">{{ row.flower.name }}</span>
                    <span class="font-mono-num text-xs text-bloom-ink-soft">
                      {{ row.count }} blooms · {{ row.minutes }} min
                    </span>
                  </div>
                  <div class="mt-2 h-3 w-full overflow-hidden rounded-full border border-bloom-ink/10 bg-bloom-parchment">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      [style.width.%]="flowerBarWidth(row.count)"
                      [style.backgroundColor]="row.flower.petalDeep"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </section>
        </div>
      }
    </div>
  `,
})
export class StatisticsPage {
  protected readonly store = inject(GardenStore);

  private readonly maxDailyMinutes = computed(() =>
    Math.max(15, ...this.store.stats().dailyActivity.map((d) => d.minutes)),
  );

  private readonly maxFlowerCount = computed(() =>
    Math.max(1, ...this.store.stats().byFlower.map((b) => b.count)),
  );

  protected dailyBarHeight(minutes: number): number {
    if (minutes <= 0) return 0;
    return Math.max(10, Math.round((minutes / this.maxDailyMinutes()) * 100));
  }

  protected flowerBarWidth(count: number): number {
    if (count <= 0) return 0;
    return Math.max(6, Math.round((count / this.maxFlowerCount()) * 100));
  }
}
