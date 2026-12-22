import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type { EarnedFlower } from '../../core/campus-garden';
import { FlowerSprite } from './flower-sprite';

@Component({
  selector: 'app-flower-inventory',
  imports: [MatIconModule, FlowerSprite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="flex flex-col rounded-3xl border border-[#49634D]/15 bg-[#FFF9F0]/95 shadow-sm backdrop-blur-sm"
      aria-label="Flower inventory"
    >
      <div class="flex items-center justify-between gap-2 border-b border-[#49634D]/10 px-4 py-3.5">
        <div class="flex items-center gap-2">
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px] text-[#49634D]">yard</mat-icon>
          <h2 class="font-display text-base font-semibold text-[#263328]">
            Flower Inventory
          </h2>
          <span class="font-mono-num rounded-full bg-[#A8BFA0]/35 px-2 py-0.5 text-[11px] font-semibold text-[#263328]">
            {{ availableFlowers().length }}
          </span>
        </div>
        <button
          type="button"
          (click)="toggleOpen.emit()"
          [attr.aria-label]="open() ? 'Collapse flower inventory' : 'Expand flower inventory'"
          [attr.aria-expanded]="open()"
          class="flex h-8 w-8 items-center justify-center rounded-full text-[#49634D] transition-colors hover:bg-[#49634D]/10"
        >
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">
            {{ open() ? 'expand_less' : 'expand_more' }}
          </mat-icon>
        </button>
      </div>

      @if (open()) {
        <div class="flex flex-col gap-3 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8C9E8] bg-[#F5F0FA] px-3 py-2 text-[11px] text-[#4A3B5E]">
            <span class="font-medium">Mock Data · Phase 1</span>
            <span class="opacity-85">Demo preview only</span>
          </div>

          @if (availableFlowers().length === 0) {
            <div class="rounded-2xl border border-dashed border-[#49634D]/25 bg-[#F9F4EA] px-4 py-6 text-center">
              <p class="font-display text-sm font-medium text-[#263328]">All blooms planted!</p>
              <p class="mt-1 text-xs leading-relaxed text-[#556657]">
                Complete a focus session to earn more flowers, or click any planted flower to store it back here.
              </p>
            </div>
          } @else {
            <!-- Quick summary counts by species -->
            <div class="flex flex-wrap gap-1.5">
              @for (item of speciesCounts(); track item.slug) {
                <span class="inline-flex items-center gap-1 rounded-full border border-[#49634D]/12 bg-white/75 px-2.5 py-0.5 text-[11px] text-[#49634D]">
                  {{ item.name }}
                  <span class="font-mono-num font-semibold">×{{ item.count }}</span>
                </span>
              }
            </div>

            <p class="text-xs text-[#556657]">
              Select an earned flower, then tap any highlighted green lawn area to plant it.
            </p>

            <div class="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              @for (flower of availableFlowers(); track flower.id) {
                <button
                  type="button"
                  (click)="selectFlower.emit(flower)"
                  class="flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all"
                  [class]="
                    selectedFlowerId() === flower.id
                      ? 'border-[#49634D] bg-[#EAF2E7] shadow-sm'
                      : 'border-[#49634D]/12 bg-white/80 hover:border-[#A8BFA0] hover:bg-[#F6F9F4]'
                  "
                >
                  <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#49634D]/10 bg-[#FFF9F0]">
                    <app-flower-sprite
                      [slug]="flower.flowerSlug"
                      [sway]="false"
                      sizeClass="h-11 w-9"
                    />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="truncate text-sm font-semibold text-[#263328]">
                        {{ flower.flowerName }}
                      </span>
                      <span
                        class="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                        [class]="rarityClass(flower.rarity)"
                      >
                        {{ flower.rarity }}
                      </span>
                    </div>
                    <p class="mt-0.5 truncate text-[11px] text-[#556657]">
                      {{ flower.activity }}
                    </p>
                    <p class="font-mono-num mt-0.5 text-[10px] font-medium text-[#49634D]">
                      {{ flower.focusMinutes }} min focus
                    </p>
                  </div>
                </button>
              }
            </div>
          }
        </div>
      }
    </aside>
  `,
})
export class FlowerInventory {
  readonly availableFlowers = input<EarnedFlower[]>([]);
  readonly selectedFlowerId = input<string | null>(null);
  readonly open = input<boolean>(true);
  readonly toggleOpen = output<void>();
  readonly selectFlower = output<EarnedFlower>();

  protected readonly speciesCounts = computed(() => {
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const f of this.availableFlowers()) {
      const existing = map.get(f.flowerSlug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(f.flowerSlug, { slug: f.flowerSlug, name: f.flowerName, count: 1 });
      }
    }
    return Array.from(map.values());
  });

  protected rarityClass(rarity: EarnedFlower['rarity']): string {
    if (rarity === 'Rare') return 'bg-[#F4C6D7]/70 text-[#6F2C45]';
    if (rarity === 'Uncommon') return 'bg-[#D8C9E8]/70 text-[#43335A]';
    return 'bg-[#A8BFA0]/40 text-[#2E4632]';
  }
}
