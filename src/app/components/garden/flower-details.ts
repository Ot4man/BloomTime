import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  CAMPUS_PLANTING_ZONES,
  type EarnedFlower,
} from '../../core/campus-garden';
import { FlowerSprite } from './flower-sprite';

@Component({
  selector: 'app-flower-details',
  imports: [MatIconModule, FlowerSprite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (flower(); as f) {
      <div
        class="rounded-3xl border border-[#49634D]/15 bg-[#FFF9F0]/98 p-4 shadow-md backdrop-blur-md"
        role="dialog"
        aria-modal="false"
        [attr.aria-label]="f.flowerName + ' details'"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#49634D]/10 bg-[#F2F6F0]">
              <app-flower-sprite [slug]="f.flowerSlug" [sway]="false" sizeClass="h-12 w-10" />
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-display text-lg font-semibold leading-tight text-[#263328]">
                  {{ f.flowerName }}
                </h3>
                <span class="rounded-full bg-[#D8C9E8]/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#43335A]">
                  {{ f.rarity }}
                </span>
              </div>
              <p class="mt-0.5 text-xs text-[#556657]">{{ zoneLabel() }}</p>
            </div>
          </div>
          <button
            type="button"
            (click)="dismiss.emit()"
            aria-label="Close flower details"
            class="flex h-8 w-8 items-center justify-center rounded-full text-[#556657] transition-colors hover:bg-[#49634D]/10 hover:text-[#263328]"
          >
            <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">close</mat-icon>
          </button>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#49634D]/10 bg-[#F9F4EA] p-3 text-xs">
          <div>
            <dt class="text-[#556657]">Focus Duration</dt>
            <dd class="font-mono-num mt-0.5 font-semibold text-[#263328]">
              {{ f.focusMinutes }} min
            </dd>
          </div>
          <div>
            <dt class="text-[#556657]">Planted Date</dt>
            <dd class="mt-0.5 font-semibold text-[#263328]">
              {{ plantedDateLabel() }}
            </dd>
          </div>
          <div class="col-span-2">
            <dt class="text-[#556657]">Focus Activity</dt>
            <dd class="mt-0.5 font-medium text-[#263328]">
              {{ f.activity }}
            </dd>
          </div>
        </dl>

        <div class="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="moveRequested.emit(f)"
            class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#49634D] px-4 py-2 text-xs font-medium text-[#FFF9F0] transition-colors hover:bg-[#3A503E]"
          >
            <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">open_with</mat-icon>
            Move Flower
          </button>
          <button
            type="button"
            (click)="returnToInventory.emit(f)"
            class="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#49634D]/25 bg-white/70 px-3.5 py-2 text-xs font-medium text-[#49634D] transition-colors hover:bg-[#F2F6F0]"
          >
            <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">inventory_2</mat-icon>
            Store
          </button>
        </div>
      </div>
    }
  `,
})
export class FlowerDetails {
  readonly flower = input<EarnedFlower | null>(null);
  readonly dismiss = output<void>();
  readonly moveRequested = output<EarnedFlower>();
  readonly returnToInventory = output<EarnedFlower>();

  protected readonly zoneLabel = computed(() => {
    const f = this.flower();
    if (!f?.zoneId) return 'YouCode Lawn';
    return CAMPUS_PLANTING_ZONES.find((z) => z.id === f.zoneId)?.label ?? 'YouCode Lawn';
  });

  protected readonly plantedDateLabel = computed(() => {
    const raw = this.flower()?.plantedAt;
    if (!raw) return 'Just now';
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return 'Recently';
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });
}
