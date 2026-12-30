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
          <p class="text-[10px] font-medium tracking-wide text-bloom-ink-soft">
            Lv {{ levelInfo().level }} · {{ levelInfo().title }}
          </p>
          <p class="font-mono-num text-lg font-semibold leading-tight text-bloom-ink">{{ xp() }} XP</p>
        </div>
        <span class="inline-flex items-center gap-1 text-[10px] font-medium text-bloom-ink-soft">
          <mat-icon class="!h-[12px] !w-[12px] !text-[12px] text-bloom-moss">cloud_done</mat-icon>
          Cloud
        </span>
      </div>

      <div class="mt-2 h-2 w-full overflow-hidden rounded-full border border-bloom-ink/15 bg-bloom-parchment-deep">
        <div
          class="h-full rounded-full bg-bloom-moss transition-all duration-300"
          [style.width.%]="levelInfo().progressPct"
        ></div>
      </div>

      <div class="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        <div class="flex items-center justify-between">
          <span class="text-bloom-ink-soft">Focus</span>
          <span class="font-mono-num font-semibold text-bloom-ink">{{ focusMinutes() }}m</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-bloom-ink-soft">Planted</span>
          <span class="font-mono-num font-semibold text-bloom-ink">{{ plantedCount() }}</span>
        </div>
      </div>

      <p class="mt-1.5 truncate text-[10px] text-bloom-ink-soft">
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
