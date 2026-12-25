import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { computeIsoGardenLevel } from '../../core/isometric-world';

@Component({
  selector: 'app-iso-status-panel',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="storybook-panel w-[224px] rounded-2xl px-3.5 py-2.5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="text-[10px] font-medium tracking-wide text-[#5A6B4F]">
            Lv {{ levelInfo().level }} · {{ levelInfo().title }}
          </p>
          <p class="font-mono-num text-lg font-semibold leading-tight text-[#35452E]">{{ xp() }} XP</p>
        </div>
        <span class="inline-flex items-center gap-1 text-[10px] font-medium text-[#5A6B4F]">
          <mat-icon class="!h-[12px] !w-[12px] !text-[12px] text-[#718F43]">cloud_done</mat-icon>
          Cloud
        </span>
      </div>

      <div class="mt-2 h-2 w-full overflow-hidden rounded-full border border-[#35452E]/15 bg-[#EADDC0]">
        <div
          class="h-full rounded-full bg-[#718F43] transition-all duration-300"
          [style.width.%]="levelInfo().progressPct"
        ></div>
      </div>

      <div class="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        <div class="flex items-center justify-between">
          <span class="text-[#5A6B4F]">Focus</span>
          <span class="font-mono-num font-semibold text-[#35452E]">{{ focusMinutes() }}m</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-[#5A6B4F]">Planted</span>
          <span class="font-mono-num font-semibold text-[#35452E]">{{ plantedCount() }}</span>
        </div>
      </div>

      <p class="mt-1.5 truncate text-[10px] text-[#5A6B4F]">
        {{ saveLabel() }}
      </p>
    </div>
  `,
})
export class IsoStatusPanel {
  readonly xp = input<number>(0);
  readonly focusMinutes = input<number>(0);
  readonly plantedCount = input<number>(0);
  readonly lastSavedAt = input<string | null>(null);

  protected readonly levelInfo = computed(() => computeIsoGardenLevel(this.xp()));

  protected readonly saveLabel = computed(() => {
    const raw = this.lastSavedAt();
    if (!raw) return 'Synced to your BloomTime account';
    return `Synced ${new Date(raw).toLocaleTimeString()}`;
  });
}
