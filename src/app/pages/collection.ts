import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GardenStore } from '../core/garden.store';
import type { Flower } from '../core/flowers';
import { FlowerSvg } from '../components/flower-svg';

@Component({
  selector: 'app-collection-page',
  imports: [RouterLink, MatIconModule, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-6 py-12 text-bloom-ink">
      <div class="grid gap-8 lg:grid-cols-2 lg:items-center">
        <div>
          <p class="text-sm font-semibold text-bloom-moss">Botanical field guide</p>
          <h1 class="font-display mt-1 text-3xl font-semibold text-bloom-ink sm:text-4xl">
            Flower Collection
          </h1>
          <p class="mt-3 max-w-lg text-sm leading-relaxed text-bloom-ink-soft">
            All five starter varieties are ready to plant. Complete a focus session with any
            flower to record it in your personal bloom journal.
          </p>
        </div>
        <div class="overflow-hidden rounded-[2rem] border-2 border-bloom-ink/20 bg-bloom-parchment shadow-sm">
          <img
            src="/assets/textures/seed-journal-storybook.jpg"
            alt="Watercolor botanical seed journal with pressed flowers and linen ribbon"
            referrerpolicy="no-referrer"
            class="h-52 w-full object-cover"
          />
        </div>
      </div>

      <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        @for (flower of store.flowers(); track flower.id) {
          <div class="storybook-card flex flex-col rounded-[2rem] p-6">
            <div
              class="flex justify-center rounded-2xl border border-bloom-ink/10 py-4"
              [style.backgroundColor]="flower.surfaceTint"
            >
              <app-flower-svg
                [slug]="flower.slug"
                [stage]="5"
                sizeClass="w-36 h-36"
                [class.opacity-75]="grownCount(flower.id) === 0"
              />
            </div>

            <div class="mt-4 flex items-baseline justify-between gap-2">
              <h2 class="font-display text-2xl font-semibold text-bloom-ink">{{ flower.name }}</h2>
              <span class="font-mono-num text-xs font-semibold text-bloom-moss">
                {{ grownCount(flower.id) }} grown
              </span>
            </div>
            <p class="text-xs italic text-bloom-earth">{{ flower.latinName }}</p>
            <p class="mt-2 flex-1 text-sm text-bloom-ink-soft">{{ flower.description }}</p>

            <div class="mt-5 flex items-center justify-between border-t border-bloom-ink/12 pt-4">
              <button
                type="button"
                (click)="openDetails(flower)"
                class="text-sm font-semibold text-bloom-forest hover:underline"
              >
                View growth stages
              </button>
              <a
                routerLink="/focus"
                (click)="store.selectFlower(flower.id)"
                class="storybook-btn-primary rounded-full px-4 py-1.5 text-xs font-semibold"
              >
                Grow now
              </a>
            </div>
          </div>
        }
      </div>

      @if (inspected(); as flower) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-6">
          <button
            type="button"
            aria-label="Close flower details overlay"
            (click)="closeDetails()"
            class="absolute inset-0 bg-bloom-overlay/45 backdrop-blur-xs"
          ></button>
          <div
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="flower.name + ' growth stages'"
            class="storybook-panel relative z-10 w-full max-w-2xl rounded-[2rem] p-8"
          >
            <div class="flex items-start justify-between gap-4">
              <div>
                <p class="text-xs italic text-bloom-earth">{{ flower.latinName }}</p>
                <h2 class="font-display text-3xl font-semibold text-bloom-ink">
                  {{ flower.name }}
                </h2>
              </div>
              <button
                type="button"
                (click)="closeDetails()"
                aria-label="Close flower details"
                class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-bloom-ink/20 bg-bloom-parchment text-bloom-ink hover:bg-bloom-cream"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <div class="storybook-card mt-6 flex flex-col items-center rounded-3xl p-6">
              <app-flower-svg
                [slug]="flower.slug"
                [stage]="inspectStage()"
                sizeClass="w-44 h-44"
                [bloomAnimate]="inspectStage() === 5"
              />
              <div class="mt-4 flex flex-wrap justify-center gap-2">
                @for (s of stageButtons; track s.index) {
                  <button
                    type="button"
                    (click)="inspectStage.set(s.index)"
                    class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
                    [class.bg-bloom-moss]="inspectStage() === s.index"
                    [class.text-bloom-on-accent]="inspectStage() === s.index"
                    [class.bg-bloom-parchment]="inspectStage() !== s.index"
                    [class.text-bloom-ink-soft]="inspectStage() !== s.index"
                  >
                    {{ s.index }}. {{ s.label }}
                  </button>
                }
              </div>
            </div>

            <p class="mt-5 text-sm leading-relaxed text-bloom-ink-soft">
              {{ flower.description }} Best paired with: {{ flower.pairing }}.
            </p>
          </div>
        </div>
      }
    </div>
  `,
})
export class CollectionPage {
  protected readonly store = inject(GardenStore);
  protected readonly inspected = signal<Flower | null>(null);
  protected readonly inspectStage = signal<1 | 2 | 3 | 4 | 5>(5);

  protected readonly stageButtons: { index: 1 | 2 | 3 | 4 | 5; label: string }[] = [
    { index: 1, label: 'Seed' },
    { index: 2, label: 'Sprout' },
    { index: 3, label: 'Plant' },
    { index: 4, label: 'Bud' },
    { index: 5, label: 'Bloom' },
  ];

  protected grownCount(flowerId: number): number {
    return this.store.completedSessions().filter((s) => s.flowerId === flowerId).length;
  }

  protected openDetails(flower: Flower): void {
    this.inspectStage.set(5);
    this.inspected.set(flower);
  }

  protected closeDetails(): void {
    this.inspected.set(null);
  }
}
