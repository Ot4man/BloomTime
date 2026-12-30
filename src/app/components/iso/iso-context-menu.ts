import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  PLANT_CATALOG,
  type PlantCategory,
  type PlantDefinition,
  type PlantId,
} from '../../core/isometric-world';
import { IsoPlantSvg } from './iso-plant-svg';

@Component({
  selector: 'app-iso-context-menu',
  imports: [MatIconModule, IsoPlantSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="storybook-panel w-[296px] max-w-[calc(100vw-24px)] rounded-2xl p-3"
      role="dialog"
      aria-modal="false"
      aria-label="Contextual planting menu"
    >
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-bloom-ink/15">
        <div>
          <h3 class="font-display text-sm font-semibold text-bloom-ink">
            Seed Journal · Plant Here
          </h3>
          <p class="font-mono-num text-[10px] text-bloom-ink-soft">
            Row {{ tileRow() }} · Col {{ tileCol() }}
          </p>
        </div>
        <button
          type="button"
          (click)="dismiss.emit()"
          aria-label="Close planting menu"
          class="flex h-7 w-7 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
        >
          <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">close</mat-icon>
        </button>
      </div>

      <!-- Category Tabs -->
      <div class="mt-2 grid grid-cols-3 gap-1 rounded-full bg-bloom-parchment-deep p-0.5 text-[11px] font-medium">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            (click)="tabChange.emit(tab.id)"
            class="rounded-full py-1 transition-colors"
            [class]="
              activeTab() === tab.id
                ? 'bg-bloom-cream text-bloom-ink shadow-sm'
                : 'text-bloom-ink-soft hover:text-bloom-ink'
            "
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <!-- Illustrated seed cards -->
      <div class="mt-2 max-h-[176px] space-y-1.5 overflow-y-auto pr-0.5">
        @for (item of itemsInTab(); track item.id) {
          @let qty = getCount(item.id);
          @let unlocked = qty > 0;
          <button
            type="button"
            [disabled]="!unlocked"
            (click)="selectPlant.emit(item)"
            class="flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-65"
            [class]="
              selectedPlantId() === item.id && unlocked
                ? 'border-bloom-moss bg-bloom-success-soft'
                : unlocked
                  ? 'border-bloom-ink/15 bg-bloom-card hover:border-bloom-moss/70'
                  : 'border-bloom-ink/12 bg-bloom-parchment/65'
            "
          >
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-bloom-ink/14 bg-bloom-cream">
              <app-iso-plant-svg [plantId]="item.id" [sway]="false" sizeClass="h-9 w-8" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-xs font-semibold text-bloom-ink">{{ item.name }}</span>
                @if (unlocked) {
                  <span class="font-mono-num text-[11px] font-semibold text-bloom-forest">
                    ×{{ qty }}
                  </span>
                } @else {
                  <span class="inline-flex items-center gap-0.5 text-[10px] font-medium text-bloom-ink-soft">
                    <mat-icon class="!h-[11px] !w-[11px] !text-[11px]">lock</mat-icon>
                    {{ item.xpCost }} XP
                  </span>
                }
              </div>
              <p class="mt-0.5 truncate text-[10px] text-bloom-ink-soft">
                {{ item.footprint === 2 ? '2×2 tiles · ' : '1×1 tile · ' }}{{ item.description }}
              </p>
            </div>
          </button>
        }
      </div>

      <!-- Placement confirmation footer -->
      @if (selectedPlantId(); as pid) {
        <div class="mt-2.5 flex items-center gap-2 border-t border-bloom-ink/15 pt-2.5">
          <button
            type="button"
            [disabled]="!canConfirm()"
            (click)="confirmPlant.emit()"
            class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold disabled:opacity-45"
          >
            <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">check</mat-icon>
            {{ confirmLabel() }}
          </button>
        </div>
      }
      <p class="mt-1.5 text-[10px] text-bloom-ink-soft">
        Purchase more items in the marketplace or earn coins by focusing.
      </p>
    </div>
  `,
})
export class IsoContextMenu {
  readonly tileRow = input<number>(0);
  readonly tileCol = input<number>(0);
  readonly activeTab = input<PlantCategory>('FLOWER');
  readonly inventory = input<Partial<Record<PlantId, number>>>({});
  readonly selectedPlantId = input<PlantId | null>(null);
  readonly canConfirm = input<boolean>(false);
  readonly confirmLabel = input<string>('Place Here');

  readonly tabChange = output<PlantCategory>();
  readonly selectPlant = output<PlantDefinition>();
  readonly confirmPlant = output<void>();
  readonly dismiss = output<void>();

  protected readonly tabs: { id: PlantCategory; label: string }[] = [
    { id: 'FLOWER', label: 'Flowers' },
    { id: 'TREE', label: 'Trees' },
    { id: 'DECORATION', label: 'Decor' },
  ];

  protected readonly itemsInTab = computed(() =>
    PLANT_CATALOG.filter((p) => p.category === this.activeTab()),
  );

  protected getCount(id: PlantId): number {
    return this.inventory()[id] ?? 0;
  }
}
