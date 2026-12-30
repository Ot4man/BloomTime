import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GardenStore } from '../core/garden.store';
import { FlowerSvg } from '../components/flower-svg';

@Component({
  selector: 'app-flowers-page',
  imports: [MatIconModule, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-6 py-12 text-bloom-ink">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-sm font-semibold text-bloom-moss">Starter seed collection</p>
          <h1 class="font-display mt-1 text-3xl font-semibold text-bloom-ink sm:text-4xl">
            Select Your Flower
          </h1>
          <p class="mt-2 max-w-xl text-sm text-bloom-ink-soft">
            Each variety grows through five gentle stages during your focus session. Choose the
            bloom that feels right for what you are working on today.
          </p>
        </div>
        <button
          type="button"
          (click)="continueToFocus()"
          class="storybook-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold"
        >
          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">timer</mat-icon>
          Continue to Timer
        </button>
      </div>

      <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        @for (flower of store.flowers(); track flower.id) {
          <button
            type="button"
            (click)="store.selectFlower(flower.id)"
            [attr.aria-pressed]="store.selectedFlowerId() === flower.id"
            class="flower-choice group flex flex-col items-center rounded-[2rem] border-2 p-7 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bloom-moss"
            [style.--flower-tint]="store.selectedFlowerId() === flower.id ? flower.surfaceTint : '#FFF9EB'"
            [class.border-bloom-moss]="store.selectedFlowerId() === flower.id"
            [class.border-bloom-ink/16]="store.selectedFlowerId() !== flower.id"
            [class.shadow-sm]="store.selectedFlowerId() === flower.id"
          >
            <div class="transition-transform duration-200 group-hover:scale-105">
              <app-flower-svg [slug]="flower.slug" [stage]="5" sizeClass="w-40 h-40" />
            </div>

            <div class="mt-2 flex items-center gap-2">
              <h2 class="font-display text-2xl font-semibold text-bloom-ink">{{ flower.name }}</h2>
            </div>
            <p class="text-xs italic text-bloom-earth">{{ flower.latinName }}</p>

            <p class="mt-3 text-sm leading-relaxed text-bloom-ink-soft">
              {{ flower.description }}
            </p>

            <div class="mt-5 flex w-full items-center justify-between border-t border-bloom-ink/12 pt-4 text-xs">
              <span class="text-bloom-ink-soft">{{ flower.pairing }}</span>
              <span
                class="font-semibold whitespace-nowrap"
                [class.text-bloom-moss]="store.selectedFlowerId() === flower.id"
                [class.text-bloom-ink-soft]="store.selectedFlowerId() !== flower.id"
              >
                {{ store.selectedFlowerId() === flower.id ? 'Selected' : 'Select' }}
              </span>
            </div>
          </button>
        }
      </div>
    </div>
  `,
})
export class FlowersPage {
  protected readonly store = inject(GardenStore);
  private readonly router = inject(Router);

  protected continueToFocus(): void {
    this.router.navigateByUrl('/focus');
  }
}
