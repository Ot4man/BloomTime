import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-garden-controls',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <!-- Primary planting mode controls -->
      <div class="flex flex-wrap items-center gap-2">
        @if (!plantingMode() && !movingMode()) {
          <button
            type="button"
            (click)="enterPlanting.emit()"
            class="inline-flex items-center gap-2 rounded-full bg-[#49634D] px-4 py-2 text-xs font-semibold text-[#FFF9F0] shadow-sm transition-colors hover:bg-[#3A503E] sm:text-sm"
          >
            <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">local_florist</mat-icon>
            Plant a Flower
          </button>
        } @else {
          <button
            type="button"
            (click)="cancelMode.emit()"
            class="inline-flex items-center gap-1.5 rounded-full bg-[#8F3147] px-4 py-2 text-xs font-semibold text-[#FFF9F0] shadow-sm transition-colors hover:bg-[#732638] sm:text-sm"
          >
            <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">close</mat-icon>
            {{ movingMode() ? 'Cancel Move' : 'Done Planting' }}
          </button>
          <span class="rounded-full border border-[#49634D]/20 bg-[#FFF9F0]/95 px-3 py-1.5 text-xs font-medium text-[#263328] shadow-sm">
            {{ statusLabel() }}
          </span>
        }
      </div>

      <!-- Zoom & Fullscreen controls -->
      <div class="flex items-center gap-1 rounded-full border border-[#49634D]/18 bg-[#FFF9F0]/95 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          (click)="zoomOut.emit()"
          [disabled]="zoom() <= 1"
          aria-label="Zoom out campus garden"
          class="flex h-8 w-8 items-center justify-center rounded-full text-[#263328] transition-colors hover:bg-[#A8BFA0]/30 disabled:opacity-40"
        >
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">remove</mat-icon>
        </button>
        <span class="font-mono-num min-w-[44px] text-center text-xs font-medium text-[#263328]">
          {{ zoomPct() }}%
        </span>
        <button
          type="button"
          (click)="zoomIn.emit()"
          [disabled]="zoom() >= 2"
          aria-label="Zoom in campus garden"
          class="flex h-8 w-8 items-center justify-center rounded-full text-[#263328] transition-colors hover:bg-[#A8BFA0]/30 disabled:opacity-40"
        >
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">add</mat-icon>
        </button>
        <div class="mx-0.5 h-4 w-px bg-[#49634D]/15"></div>
        <button
          type="button"
          (click)="resetZoom.emit()"
          aria-label="Reset campus zoom"
          class="flex h-8 items-center justify-center rounded-full px-2.5 text-xs font-medium text-[#49634D] transition-colors hover:bg-[#A8BFA0]/30"
        >
          Reset
        </button>
        <button
          type="button"
          (click)="toggleFullscreen.emit()"
          [attr.aria-label]="isFullscreen() ? 'Exit fullscreen garden' : 'Enter fullscreen garden'"
          class="flex h-8 w-8 items-center justify-center rounded-full text-[#49634D] transition-colors hover:bg-[#A8BFA0]/30"
        >
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px]">
            {{ isFullscreen() ? 'fullscreen_exit' : 'fullscreen' }}
          </mat-icon>
        </button>
      </div>
    </div>
  `,
})
export class GardenControls {
  readonly plantingMode = input<boolean>(false);
  readonly movingMode = input<boolean>(false);
  readonly statusLabel = input<string>('');
  readonly zoom = input<number>(1);
  readonly isFullscreen = input<boolean>(false);

  readonly enterPlanting = output<void>();
  readonly cancelMode = output<void>();
  readonly zoomIn = output<void>();
  readonly zoomOut = output<void>();
  readonly resetZoom = output<void>();
  readonly toggleFullscreen = output<void>();

  protected zoomPct(): number {
    return Math.round(this.zoom() * 100);
  }
}
