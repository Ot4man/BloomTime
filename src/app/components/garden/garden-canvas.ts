import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  getDepthZIndex,
  getPerspectiveScale,
  validatePlacement,
  type EarnedFlower,
  type PointPct,
} from '../../core/campus-garden';
import { CampusBackground } from './campus-background';
import { FlowerDetails } from './flower-details';
import { FlowerSprite } from './flower-sprite';
import { GardenControls } from './garden-controls';
import { PlantingPreview } from './planting-preview';
import { PlantingZone } from './planting-zone';

@Component({
  selector: 'app-garden-canvas',
  imports: [
    CampusBackground,
    PlantingZone,
    FlowerSprite,
    PlantingPreview,
    FlowerDetails,
    GardenControls,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:fullscreenchange)': 'onFullscreenChange()',
  },
  template: `
    <div
      #fullscreenHost
      class="flex flex-col gap-3 rounded-[2rem] border border-[#49634D]/15 bg-[#F4F2EC] p-3 shadow-sm sm:p-4"
      [class.bg-[#EEF2EC]]="isFullscreen()"
      [class.h-full]="isFullscreen()"
      [class.justify-center]="isFullscreen()"
    >
      <!-- Top controls row -->
      <app-garden-controls
        [plantingMode]="plantingMode()"
        [movingMode]="movingFlower() !== null"
        [statusLabel]="modeBannerText()"
        [zoom]="zoom()"
        [isFullscreen]="isFullscreen()"
        (enterPlanting)="requestPlanting.emit()"
        (cancelMode)="cancelAllModes()"
        (zoomIn)="stepZoom(0.25)"
        (zoomOut)="stepZoom(-0.25)"
        (resetZoom)="resetView()"
        (toggleFullscreen)="toggleFullscreen()"
      />

      <!-- Interactive 2.5D YouCode Youssoufia Viewport -->
      <div
        class="relative w-full overflow-auto rounded-[1.5rem] border border-[#49634D]/12 bg-[#FBFAF7]"
      >
        <div
          class="relative mx-auto w-full origin-top-left transition-transform duration-200 ease-out"
          [style.width.%]="zoom() * 100"
        >
          <!-- Exact 1672:941 aspect ratio locked container so coordinates never drift -->
          <div
            #stageRef
            class="relative aspect-[1672/941] w-full overflow-hidden select-none"
            [class.cursor-crosshair]="isInteractiveMode()"
            (pointermove)="onStagePointerMove($event)"
            (pointerleave)="onStagePointerLeave()"
            (pointerup)="onStagePointerUp($event)"
          >
            <!-- Layer 1: Original exact YouCode Youssoufia campus image -->
            <app-campus-background />

            <!-- Layers 2 & 3: Interactive green lawn polygons & subtle planting plots (ONLY visible in planting/move mode) -->
            <app-planting-zone
              [visible]="isInteractiveMode()"
              [hoveredZoneId]="hoveredZoneId()"
              [showObstacles]="isInteractiveMode()"
            />

            <!-- Layer 4 & 5: Planted flowers with depth ordering, perspective scaling, proportional width, and soft shadows -->
            @for (item of renderedFlowers(); track item.flower.id) {
              <button
                type="button"
                (pointerup)="onFlowerClick($event, item.flower)"
                [attr.aria-label]="item.flower.flowerName + ' planted in the garden, ' + item.flower.activity"
                class="group absolute -translate-x-1/2 -translate-y-[88%] rounded-full p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#49634D]"
                [class.pointer-events-none]="isInteractiveMode() && movingFlower()?.id !== item.flower.id"
                [class.opacity-45]="movingFlower()?.id === item.flower.id"
                [style.left.%]="item.flower.x"
                [style.top.%]="item.flower.y"
                [style.width.%]="4.8"
                [style.zIndex]="item.zIndex"
              >
                <span
                  class="relative block aspect-[64/78] w-full transition-transform duration-200 group-hover:-translate-y-0.5"
                  [class.animate-plant-pop]="recentlyPlantedId() === item.flower.id"
                  [style.transform]="'scale(' + item.scale + ')'"
                  style="transform-origin: 50% 88%;"
                >
                  <span
                    class="absolute bottom-[4%] left-1/2 h-[22%] w-[78%] -translate-x-1/2 rounded-full border-2 border-[#49634D] bg-[#A8BFA0]/35 transition-opacity"
                    [class.opacity-100]="selectedPlantedId() === item.flower.id"
                    [class.opacity-0]="selectedPlantedId() !== item.flower.id"
                  ></span>
                  <app-flower-sprite
                    [slug]="item.flower.flowerSlug"
                    [sway]="true"
                    [swayOffset]="item.index"
                    sizeClass="h-full w-full"
                  />
                </span>
              </button>
            }

            <!-- Layer 5b: Subtle ambient CSS butterflies over the YouCode meadows -->
            <div class="animate-butterfly-a pointer-events-none absolute top-[58%] left-[22%] z-[600] w-[2.1%] min-w-[10px]" aria-hidden="true">
              <svg viewBox="0 0 24 20" class="animate-wing h-auto w-full drop-shadow-sm">
                <ellipse cx="7" cy="8" rx="5.5" ry="4" fill="#F4C6D7" transform="rotate(-24 7 8)" />
                <ellipse cx="17" cy="8" rx="5.5" ry="4" fill="#F4C6D7" transform="rotate(24 17 8)" />
                <ellipse cx="8" cy="13" rx="3.8" ry="2.8" fill="#EBA6BF" transform="rotate(-12 8 13)" />
                <ellipse cx="16" cy="13" rx="3.8" ry="2.8" fill="#EBA6BF" transform="rotate(12 16 13)" />
                <rect x="11.2" y="5" width="1.6" height="10" rx="0.8" fill="#49634D" />
              </svg>
            </div>
            <div class="animate-butterfly-b pointer-events-none absolute top-[62%] left-[72%] z-[600] w-[1.8%] min-w-[9px]" aria-hidden="true">
              <svg viewBox="0 0 24 20" class="animate-wing h-auto w-full drop-shadow-sm">
                <ellipse cx="7" cy="8" rx="5.5" ry="4" fill="#D8C9E8" transform="rotate(-24 7 8)" />
                <ellipse cx="17" cy="8" rx="5.5" ry="4" fill="#D8C9E8" transform="rotate(24 17 8)" />
                <ellipse cx="8" cy="13" rx="3.8" ry="2.8" fill="#BFA8DA" transform="rotate(-12 8 13)" />
                <ellipse cx="16" cy="13" rx="3.8" ry="2.8" fill="#BFA8DA" transform="rotate(12 16 13)" />
                <rect x="11.2" y="5" width="1.6" height="10" rx="0.8" fill="#49634D" />
              </svg>
            </div>

            <!-- Layer 6: Hover / touch preview flower during planting or move mode -->
            @if (isInteractiveMode() && activePreviewSlug(); as slug) {
              <app-planting-preview
                [position]="hoverPoint()"
                [slug]="slug"
                [valid]="hoverValidation().valid"
                [reason]="hoverValidation().reason"
              />
            }

            <!-- Feedback banner inside viewport -->
            @if (feedbackToast()) {
              <div
                role="status"
                aria-live="polite"
                class="pointer-events-none absolute bottom-3 left-1/2 z-[980] -translate-x-1/2 rounded-full bg-[#263328]/92 px-4 py-1.5 text-xs font-medium text-[#FFF9F0] shadow-md"
              >
                {{ feedbackToast() }}
              </div>
            }
          </div>
        </div>

        <!-- Desktop floating FlowerDetails anchored inside viewport corner (no page jump/clip) -->
        @if (selectedPlantedFlower(); as detailsFlower) {
          <div class="hidden w-[290px] sm:block sm:absolute sm:right-3 sm:bottom-3 sm:z-[990]">
            <app-flower-details
              [flower]="detailsFlower"
              (dismiss)="selectedPlantedId.set(null)"
              (moveRequested)="startMove($event)"
              (returnToInventory)="handleReturnToInventory($event)"
            />
          </div>
        }
      </div>

      <!-- Mobile stacked FlowerDetails card -->
      @if (selectedPlantedFlower(); as detailsFlower) {
        <div class="w-full sm:hidden">
          <app-flower-details
            [flower]="detailsFlower"
            (dismiss)="selectedPlantedId.set(null)"
            (moveRequested)="startMove($event)"
            (returnToInventory)="handleReturnToInventory($event)"
          />
        </div>
      }

      <!-- Subtle bottom legend -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#556657]">
        <span>
          @if (isInteractiveMode()) {
            Tap or click anywhere inside the sage-green lawns. Buildings, sidewalks, benches, lamps, and the YouCode sign are protected.
          } @else {
            Click any planted flower to inspect its focus session, move it, or return it to your inventory.
          }
        </span>
        <span class="font-mono-num text-[11px] text-[#49634D]">
          {{ plantedFlowers().length }} planted · 1672 × 941 campus
        </span>
      </div>
    </div>
  `,
})
export class GardenCanvas {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly stageRef = viewChild<ElementRef<HTMLElement>>('stageRef');
  private readonly fullscreenHost = viewChild<ElementRef<HTMLElement>>('fullscreenHost');

  readonly plantedFlowers = input<EarnedFlower[]>([]);
  readonly plantingMode = input<boolean>(false);
  readonly selectedInventoryFlower = input<EarnedFlower | null>(null);

  readonly requestPlanting = output<void>();
  readonly cancelPlanting = output<void>();
  readonly plantAt = output<{ flower: EarnedFlower; x: number; y: number; zoneId: string }>();
  readonly moveFlowerTo = output<{ flowerId: string; x: number; y: number; zoneId: string }>();
  readonly returnFlower = output<EarnedFlower>();

  protected readonly zoom = signal<number>(1);
  protected readonly isFullscreen = signal<boolean>(false);
  protected readonly hoverPoint = signal<PointPct | null>(null);
  protected readonly selectedPlantedId = signal<string | null>(null);
  protected readonly movingFlower = signal<EarnedFlower | null>(null);
  protected readonly recentlyPlantedId = signal<string | null>(null);
  protected readonly feedbackToast = signal<string>('');

  private toastTimer: number | null = null;
  private popTimer: number | null = null;

  constructor() {
    effect(() => {
      if (this.plantingMode()) {
        this.selectedPlantedId.set(null);
      }
    });
  }

  protected readonly isInteractiveMode = computed(
    () => this.movingFlower() !== null || (this.plantingMode() && this.selectedInventoryFlower() !== null),
  );

  protected readonly activePreviewSlug = computed(() => {
    const moving = this.movingFlower();
    if (moving) return moving.flowerSlug;
    return this.selectedInventoryFlower()?.flowerSlug ?? null;
  });

  protected readonly hoverValidation = computed(() => {
    const pt = this.hoverPoint();
    if (!pt) {
      return { valid: false, zoneId: null as string | null, reason: '' };
    }
    return validatePlacement(
      pt,
      this.plantedFlowers(),
      this.movingFlower()?.id ?? null,
    );
  });

  protected readonly hoveredZoneId = computed(() =>
    this.hoverValidation().valid ? this.hoverValidation().zoneId : null,
  );

  protected readonly modeBannerText = computed(() => {
    const moving = this.movingFlower();
    if (moving) return `Moving ${moving.flowerName} — pick a lawn spot`;
    const inv = this.selectedInventoryFlower();
    if (inv) return `Planting ${inv.flowerName} — tap a green lawn`;
    return 'Select a flower from your inventory';
  });

  protected readonly renderedFlowers = computed(() =>
    [...this.plantedFlowers()]
      .filter((f) => f.x !== null && f.y !== null)
      .sort((a, b) => (a.y ?? 0) - (b.y ?? 0))
      .map((flower, index) => ({
        flower,
        index,
        scale: getPerspectiveScale(flower.y ?? 70),
        zIndex: getDepthZIndex(flower.y ?? 70),
      })),
  );

  protected readonly selectedPlantedFlower = computed(() => {
    const id = this.selectedPlantedId();
    if (!id) return null;
    return this.plantedFlowers().find((f) => f.id === id) ?? null;
  });

  private toNormalizedPoint(event: PointerEvent): PointPct | null {
    const el = this.stageRef()?.nativeElement;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = Math.round(((event.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((event.clientY - rect.top) / rect.height) * 1000) / 10;
    return { x, y };
  }

  protected onStagePointerMove(event: PointerEvent): void {
    if (!this.isInteractiveMode()) return;
    const pt = this.toNormalizedPoint(event);
    if (pt) {
      this.hoverPoint.set(pt);
    }
  }

  protected onStagePointerLeave(): void {
    this.hoverPoint.set(null);
  }

  protected onStagePointerUp(event: PointerEvent): void {
    if (!this.isInteractiveMode()) {
      return;
    }
    const pt = this.toNormalizedPoint(event);
    if (!pt) return;
    this.hoverPoint.set(pt);

    const check = validatePlacement(
      pt,
      this.plantedFlowers(),
      this.movingFlower()?.id ?? null,
    );

    if (!check.valid || !check.zoneId) {
      this.showToast(check.reason);
      return;
    }

    const moving = this.movingFlower();
    if (moving) {
      this.moveFlowerTo.emit({
        flowerId: moving.id,
        x: pt.x,
        y: pt.y,
        zoneId: check.zoneId,
      });
      this.triggerPop(moving.id);
      this.movingFlower.set(null);
      this.hoverPoint.set(null);
      this.showToast(`Moved ${moving.flowerName} to its new spot`);
      return;
    }

    const invFlower = this.selectedInventoryFlower();
    if (invFlower) {
      this.plantAt.emit({
        flower: invFlower,
        x: pt.x,
        y: pt.y,
        zoneId: check.zoneId,
      });
      this.triggerPop(invFlower.id);
      this.hoverPoint.set(null);
      this.showToast(`Planted ${invFlower.flowerName} on the YouCode lawn`);
    }
  }

  protected onFlowerClick(event: PointerEvent, flower: EarnedFlower): void {
    event.stopPropagation();
    if (this.isInteractiveMode()) return;
    this.selectedPlantedId.update((prev) => (prev === flower.id ? null : flower.id));
  }

  protected startMove(flower: EarnedFlower): void {
    this.selectedPlantedId.set(null);
    this.movingFlower.set(flower);
    this.showToast(`Tap a green lawn spot to move ${flower.flowerName}`);
  }

  protected handleReturnToInventory(flower: EarnedFlower): void {
    this.selectedPlantedId.set(null);
    this.returnFlower.emit(flower);
    this.showToast(`${flower.flowerName} returned to your inventory`);
  }

  protected cancelAllModes(): void {
    this.movingFlower.set(null);
    this.hoverPoint.set(null);
    this.cancelPlanting.emit();
  }

  protected stepZoom(delta: number): void {
    this.zoom.update((current) => Math.max(1, Math.min(2, Math.round((current + delta) * 100) / 100)));
  }

  protected resetView(): void {
    this.zoom.set(1);
  }

  protected async toggleFullscreen(): Promise<void> {
    if (!this.isBrowser) return;
    const hostEl = this.fullscreenHost()?.nativeElement;
    if (!hostEl) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await hostEl.requestFullscreen();
      }
    } catch {
      this.showToast('Fullscreen is unavailable in this viewport');
    }
  }

  protected onFullscreenChange(): void {
    if (!this.isBrowser) return;
    this.isFullscreen.set(Boolean(document.fullscreenElement));
  }

  private triggerPop(flowerId: string): void {
    if (!this.isBrowser) return;
    this.recentlyPlantedId.set(flowerId);
    if (this.popTimer) window.clearTimeout(this.popTimer);
    this.popTimer = window.setTimeout(() => this.recentlyPlantedId.set(null), 650);
  }

  private showToast(message: string): void {
    if (!this.isBrowser) return;
    this.feedbackToast.set(message);
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.feedbackToast.set(''), 2400);
  }
}
