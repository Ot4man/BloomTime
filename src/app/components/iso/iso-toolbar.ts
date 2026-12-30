import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ThemeToggle } from '../theme-controls';

export type GardenToolMode = 'SELECT' | 'PLANT' | 'MOVE' | 'REMOVE';

@Component({
  selector: 'app-iso-toolbar',
  imports: [RouterLink, MatIconModule, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="storybook-panel flex flex-wrap items-center justify-center gap-1 rounded-full px-2.5 py-1.5">
      <app-theme-toggle />
      <!-- Core Editing Modes -->
      <button
        type="button"
        (click)="modeChange.emit('SELECT')"
        title="Select & pan"
        class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
        [class]="mode() === 'SELECT' ? 'bg-bloom-moss text-bloom-on-accent border border-bloom-ink/35 shadow-xs' : 'text-bloom-ink hover:bg-bloom-parchment'"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">near_me</mat-icon>
        <span class="hidden sm:inline">Select</span>
      </button>

      @if (editable()) {
      <button
        type="button"
        (click)="modeChange.emit('PLANT')"
        title="Plant flowers"
        class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
        [class]="mode() === 'PLANT' ? 'bg-bloom-moss text-bloom-on-accent border border-bloom-ink/35 shadow-xs' : 'text-bloom-ink hover:bg-bloom-parchment'"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">local_florist</mat-icon>
        <span class="hidden sm:inline">Plant</span>
      </button>

      <button
        type="button"
        (click)="modeChange.emit('MOVE')"
        title="Move planted object"
        class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
        [class]="mode() === 'MOVE' ? 'bg-bloom-moss text-bloom-on-accent border border-bloom-ink/35 shadow-xs' : 'text-bloom-ink hover:bg-bloom-parchment'"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">open_with</mat-icon>
        <span class="hidden sm:inline">Move</span>
      </button>

      <button
        type="button"
        (click)="modeChange.emit('REMOVE')"
        title="Remove plant back to inventory"
        class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
        [class]="mode() === 'REMOVE' ? 'bg-bloom-remove-fill text-bloom-on-accent border border-bloom-ink/35' : 'text-bloom-ink hover:bg-bloom-blossom/55'"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">inventory_2</mat-icon>
        <span class="hidden sm:inline">Remove</span>
      </button>

      <div class="mx-0.5 hidden h-5 w-px bg-bloom-inverse/18 sm:block"></div>

      <!-- Quick Drawer Shortcuts -->
      <button
        type="button"
        (click)="openCatalog.emit('FLOWER')"
        title="Open flower inventory"
        class="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px] text-bloom-moss">yard</mat-icon>
        <span class="hidden md:inline">Inventory</span>
      </button>

      <button
        type="button"
        (click)="openCatalog.emit('TREE')"
        title="View trees"
        class="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px] text-bloom-forest">park</mat-icon>
        <span class="hidden md:inline">Trees</span>
      </button>

      <button
        type="button"
        (click)="openCatalog.emit('DECORATION')"
        title="Decorations"
        class="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[16px] !w-[16px] !text-[16px] text-bloom-earth">deck</mat-icon>
        <span class="hidden md:inline">Decor</span>
      </button>

      }
      <div class="mx-0.5 h-5 w-px bg-bloom-inverse/18"></div>

      <!-- Camera Controls -->
      <button
        type="button"
        (click)="zoomOut.emit()"
        aria-label="Zoom out"
        class="flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">remove</mat-icon>
      </button>
      <span class="font-mono-num min-w-[38px] text-center text-[11px] font-medium text-bloom-ink">
        {{ zoomPct() }}%
      </span>
      <button
        type="button"
        (click)="zoomIn.emit()"
        aria-label="Zoom in"
        class="flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">add</mat-icon>
      </button>
      <button
        type="button"
        (click)="resetCamera.emit()"
        aria-label="Reset camera"
        title="Reset camera"
        class="flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">center_focus_strong</mat-icon>
      </button>
      <button
        type="button"
        (click)="toggleFullscreen.emit()"
        [attr.aria-label]="isFullscreen() ? 'Exit fullscreen' : 'Enter fullscreen'"
        class="flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">
          {{ isFullscreen() ? 'fullscreen_exit' : 'fullscreen' }}
        </mat-icon>
      </button>

      @if (editable()) {
      <div class="mx-0.5 hidden h-5 w-px bg-bloom-inverse/18 sm:block"></div>

      <a
        routerLink="/stats"
        aria-label="Statistics"
        title="Statistics"
        class="hidden h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment sm:flex"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">bar_chart</mat-icon>
      </a>

      <button
        type="button"
        (click)="openSettings.emit()"
        aria-label="Settings"
        title="Settings"
        class="flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink hover:bg-bloom-parchment"
      >
        <mat-icon class="!h-[17px] !w-[17px] !text-[17px]">settings</mat-icon>
      </button>
      }
    </div>
  `,
})
export class IsoToolbar {
  readonly editable = input.required<boolean>();
  readonly mode = input<GardenToolMode>('SELECT');
  readonly zoom = input<number>(1);
  readonly isFullscreen = input<boolean>(false);

  readonly modeChange = output<GardenToolMode>();
  readonly openCatalog = output<'FLOWER' | 'TREE' | 'DECORATION'>();
  readonly zoomIn = output<void>();
  readonly zoomOut = output<void>();
  readonly resetCamera = output<void>();
  readonly toggleFullscreen = output<void>();
  readonly openSettings = output<void>();

  protected zoomPct(): number {
    return Math.round(this.zoom() * 100);
  }
}
