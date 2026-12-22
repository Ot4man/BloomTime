import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import {
  CLEAN_CAMPUS_IMAGE_PATH,
  GRID_COLS,
  GRID_ROWS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  buildTerrainTiles,
  checkFootprintPlacement,
  createInitialGardenState,
  getFootprintCoords,
  getPlantDef,
  getTileDiamond,
  gridToScreen,
  loadGardenState,
  saveGardenState,
  screenToGrid,
  type GardenSaveState,
  type IsoTile,
  type PlantCategory,
  type PlantDefinition,
  type PlantId,
  type PlantedObject,
} from '../../core/isometric-world';
import { IsoContextMenu } from './iso-context-menu';
import { IsoPlantSvg } from './iso-plant-svg';
import { IsoStatusPanel } from './iso-status-panel';
import { IsoTimerPanel } from './iso-timer-panel';
import { IsoToolbar, type GardenToolMode } from './iso-toolbar';

@Component({
  selector: 'app-iso-garden-world',
  imports: [
    RouterLink,
    MatIconModule,
    IsoPlantSvg,
    IsoTimerPanel,
    IsoStatusPanel,
    IsoContextMenu,
    IsoToolbar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onKeyDown($event)',
    '(window:keyup)': 'onKeyUp($event)',
    '(document:fullscreenchange)': 'onFullscreenChange()',
  },
  template: `
    <div
      #rootRef
      class="relative h-dvh w-full overflow-hidden bg-[#A7C15D] select-none"
    >
      <!-- Interactive Fullscreen Viewport -->
      <div
        #viewportRef
        class="absolute inset-0 overflow-hidden touch-none"
        [class.cursor-grab]="spaceHeld() && !isPanning()"
        [class.cursor-grabbing]="isPanning()"
        [class.cursor-crosshair]="!spaceHeld() && toolMode() === 'PLANT'"
        (pointerdown)="onViewportPointerDown($event)"
        (pointermove)="onViewportPointerMove($event)"
        (pointerup)="onViewportPointerUp($event)"
        (pointerleave)="hoveredTile.set(null)"
        (wheel)="onWheel($event)"
        (contextmenu)="onContextMenu($event)"
      >
        <!-- Transformed World Stage (Exact 1376 x 768 coordinates) -->
        <div
          class="relative origin-top-left will-change-transform"
          [style.width.px]="worldWidth"
          [style.height.px]="worldHeight"
          [style.transform]="stageTransform()"
        >
          <!-- Layer 1: Clean Empty YouCode Youssoufia Campus (Zero pre-planted vegetation) -->
          <img
            [src]="cleanImagePath"
            [attr.width]="worldWidth"
            [attr.height]="worldHeight"
            alt="Clean empty YouCode Youssoufia isometric campus ready for planting"
            draggable="false"
            referrerpolicy="no-referrer"
            style="-webkit-mask-image: radial-gradient(ellipse 96% 96% at 50% 50%, #000 88%, transparent 100%); mask-image: radial-gradient(ellipse 96% 96% at 50% 50%, #000 88%, transparent 100%);"
            class="pointer-events-none block h-full w-full select-none"
          />

          <!-- Layer 2: Isometric Terrain Grid Overlay (Grid invisible by default!) -->
          <svg
            [attr.viewBox]="'0 0 ' + worldWidth + ' ' + worldHeight"
            class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <!-- Optional Settings Debug Overlay -->
            @if (showTerrainGrid()) {
              @for (tile of tiles(); track tile.id) {
                <polygon
                  [attr.points]="diamondPoints(tile.row, tile.col)"
                  [attr.fill]="debugTileFill(tile)"
                  [attr.stroke]="debugTileStroke(tile)"
                  stroke-width="0.9"
                />
              }
            }

            <!-- Hover Tile Highlight (only visible when hovering valid grass or invalid feedback) -->
            @if (hoverOutline(); as ho) {
              @for (poly of ho.polygons; track poly.key) {
                <polygon
                  [attr.points]="poly.points"
                  [attr.fill]="ho.valid ? 'rgba(168, 191, 160, 0.34)' : 'rgba(181, 86, 108, 0.28)'"
                  [attr.stroke]="ho.valid ? 'rgba(255, 255, 255, 0.92)' : '#B5566C'"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
              }
            }

            <!-- Selected Grass Tile Highlight -->
            @if (selectedTileOutline(); as sto) {
              @for (poly of sto.polygons; track poly.key) {
                <polygon
                  [attr.points]="poly.points"
                  [attr.fill]="sto.valid ? 'rgba(73, 99, 77, 0.24)' : 'rgba(181, 86, 108, 0.24)'"
                  [attr.stroke]="sto.valid ? '#FFFFFF' : '#B5566C'"
                  stroke-width="2.4"
                  stroke-linejoin="round"
                />
              }
            }
          </svg>

          <!-- Layer 3: Dynamically Planted Objects (strictly depth sorted by row + col) -->
          @for (item of sortedPlantedObjects(); track item.obj.id) {
            <div
              class="pointer-events-none absolute -translate-x-1/2 -translate-y-[92%]"
              [style.left.px]="item.anchor.x"
              [style.top.px]="item.anchor.y"
              [style.width.px]="item.spriteWidth"
              [style.zIndex]="item.zIndex"
              [class.opacity-45]="movingObject()?.id === item.obj.id"
              [class.animate-plant-pop]="recentlyPlantedId() === item.obj.id"
            >
              <div class="relative aspect-[80/96] w-full">
                @if (selectedObjectId() === item.obj.id) {
                  <span class="absolute bottom-[4%] left-1/2 h-[22%] w-[76%] -translate-x-1/2 rounded-full border-2 border-[#FFFFFF] bg-[#49634D]/25"></span>
                }
                <app-iso-plant-svg [plantId]="item.obj.plantId" [sway]="true" sizeClass="h-full w-full" />
              </div>
            </div>
          }

          <!-- Layer 4: Live Translucent Placement Preview on Terrain -->
          @if (previewGhost(); as ghost) {
            <div
              class="pointer-events-none absolute -translate-x-1/2 -translate-y-[92%] transition-opacity duration-100"
              [style.left.px]="ghost.anchor.x"
              [style.top.px]="ghost.anchor.y"
              [style.width.px]="ghost.spriteWidth"
              [style.zIndex]="1900"
              [class]="ghost.valid ? 'opacity-80' : 'opacity-45 grayscale'"
            >
              <div class="aspect-[80/96] w-full">
                <app-iso-plant-svg [plantId]="ghost.plantId" [sway]="false" sizeClass="h-full w-full" />
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Ambient Storybook Sunlight, Cherry Petals & Butterflies (pointer-events-none, reduced-motion safe) -->
      <div class="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
        <div
          class="animate-sunlight absolute -top-24 -left-24 h-[460px] w-[520px] rounded-full blur-3xl"
          style="background: radial-gradient(circle, rgba(255,245,205,0.55) 0%, rgba(255,245,205,0) 70%)"
        ></div>
        <span class="animate-cherry-drift absolute top-0 left-[14%] h-2.5 w-3.5 rounded-[70%_30%_65%_35%] bg-[#F3B8CB]/85" style="animation-delay: 0s; animation-duration: 15s"></span>
        <span class="animate-cherry-drift absolute top-0 left-[32%] h-2 w-3 rounded-[65%_35%_70%_30%] bg-[#FAD7E3]/85" style="animation-delay: -4s; animation-duration: 18s"></span>
        <span class="animate-cherry-drift absolute top-0 left-[54%] h-2.5 w-3 rounded-[70%_30%_60%_40%] bg-[#F3B8CB]/75" style="animation-delay: -9s; animation-duration: 16s"></span>
        <span class="animate-cherry-drift absolute top-0 left-[73%] h-2 w-3 rounded-[65%_35%_70%_30%] bg-[#F7CBD9]/85" style="animation-delay: -12s; animation-duration: 20s"></span>
        <span class="animate-cherry-drift absolute top-0 left-[86%] h-2.5 w-3.5 rounded-[70%_30%_65%_35%] bg-[#FAD7E3]/80" style="animation-delay: -6s; animation-duration: 17s"></span>

        @if (gardenState().plantedObjects.length > 0) {
          <svg viewBox="0 0 36 32" class="animate-butterfly-a absolute top-[54%] left-[26%] h-6 w-7 drop-shadow-xs">
            <g class="animate-wing" stroke="#3E352A" stroke-width="1">
              <ellipse cx="12" cy="12" rx="7" ry="8" transform="rotate(-24 12 12)" fill="#F3B8CB" />
              <ellipse cx="24" cy="12" rx="7" ry="8" transform="rotate(24 24 12)" fill="#C8B6DF" />
              <ellipse cx="13" cy="21" rx="5" ry="5.5" transform="rotate(18 13 21)" fill="#FAD7E3" />
              <ellipse cx="23" cy="21" rx="5" ry="5.5" transform="rotate(-18 23 21)" fill="#E2D6F2" />
              <ellipse cx="18" cy="16" rx="1.6" ry="7" fill="#35452E" />
            </g>
          </svg>
          <svg viewBox="0 0 36 32" class="animate-butterfly-b absolute top-[46%] right-[24%] h-5 w-6 drop-shadow-xs">
            <g class="animate-wing" stroke="#3E352A" stroke-width="1">
              <ellipse cx="12" cy="12" rx="7" ry="8" transform="rotate(-24 12 12)" fill="#FFF5DF" />
              <ellipse cx="24" cy="12" rx="7" ry="8" transform="rotate(24 24 12)" fill="#F3B8CB" />
              <ellipse cx="13" cy="21" rx="5" ry="5.5" transform="rotate(18 13 21)" fill="#F4E7CA" />
              <ellipse cx="23" cy="21" rx="5" ry="5.5" transform="rotate(-18 23 21)" fill="#FAD7E3" />
              <ellipse cx="18" cy="16" rx="1.6" ry="7" fill="#35452E" />
            </g>
          </svg>
        }
      </div>

      <!-- Subtle Empty Campus Onboarding Hint (auto-hides once user plants their first flower) -->
      @if (gardenState().plantedObjects.length === 0 && !selectedTile() && toolMode() === 'SELECT') {
        <div class="storybook-panel pointer-events-none absolute top-4 left-1/2 z-20 hidden -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold text-[#35452E] lg:block">
          Click any empty green lawn tile to plant your first flower
        </div>
      }

      <!-- Upper-Left Floating Focus Timer Panel -->
      <div class="absolute top-3 left-3 z-30 flex flex-col gap-2">
        <div class="flex items-center gap-2">
          <a
            routerLink="/"
            class="storybook-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#35452E] transition-colors hover:bg-[#FFF9EB]"
          >
            <mat-icon class="!h-[15px] !w-[15px] !text-[15px] text-[#718F43]">eco</mat-icon>
            BloomTime
          </a>
        </div>
        <app-iso-timer-panel (sessionPreviewNotice)="showToast($event)" />
      </div>

      <!-- Upper-Right Floating Status Panel -->
      <div class="absolute top-3 right-3 z-30 hidden sm:block">
        <app-iso-status-panel
          [xp]="gardenState().xp"
          [focusMinutes]="gardenState().focusMinutes"
          [plantedCount]="gardenState().plantedObjects.length"
          [lastSavedAt]="gardenState().lastSavedAt"
        />
      </div>

      <!-- Contextual Planting Menu anchored near clicked grass tile -->
      @if (selectedTile(); as st) {
        <div
          class="absolute z-40"
          [style.left.px]="contextMenuPos().left"
          [style.top.px]="contextMenuPos().top"
        >
          <app-iso-context-menu
            [tileRow]="st.row"
            [tileCol]="st.col"
            [activeTab]="catalogTab()"
            [inventory]="gardenState().inventory"
            [selectedPlantId]="selectedSeedId()"
            [canConfirm]="selectedPlacementCheck().valid"
            [confirmLabel]="selectedSeedId() ? 'Plant ' + plantName(selectedSeedId()!) : 'Place Here'"
            (tabChange)="catalogTab.set($event)"
            (selectPlant)="onSelectSeedFromMenu($event)"
            (confirmPlant)="confirmPlantOnSelectedTile()"
            (dismiss)="closeContextualMenu()"
          />
        </div>
      }

      <!-- Contextual Actions for Selected Planted Object -->
      @if (selectedObject(); as selObj) {
        <div
          class="storybook-panel absolute z-40 w-[238px] rounded-2xl p-3"
          [style.left.px]="objectMenuPos().left"
          [style.top.px]="objectMenuPos().top"
          role="dialog"
          aria-modal="false"
          [attr.aria-label]="plantName(selObj.plantId) + ' options'"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <div class="h-9 w-9 rounded-lg border border-[#35452E]/15 bg-[#FFFDF8] p-0.5">
                <app-iso-plant-svg [plantId]="selObj.plantId" [sway]="false" sizeClass="h-full w-full" />
              </div>
              <div>
                <h3 class="font-display text-sm font-semibold text-[#35452E]">
                  {{ plantName(selObj.plantId) }}
                </h3>
                <p class="font-mono-num text-[10px] text-[#5A6B4F]">
                  Row {{ selObj.row }} · Col {{ selObj.col }}
                </p>
              </div>
            </div>
            <button
              type="button"
              (click)="selectedObjectId.set(null); confirmRemoveId.set(null)"
              aria-label="Close plant actions"
              class="flex h-6 w-6 items-center justify-center rounded-full text-[#5A6B4F] hover:bg-[#35452E]/10"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">close</mat-icon>
            </button>
          </div>

          @if (confirmRemoveId() === selObj.id) {
            <p class="mt-2.5 rounded-xl border border-[#8F3147]/20 bg-[#F9E3EB] px-2.5 py-2 text-[11px] text-[#6F2C45]">
              Return this {{ plantName(selObj.plantId) }} to your inventory?
            </p>
            <div class="mt-2 flex items-center gap-1.5">
              <button
                type="button"
                (click)="executeRemove(selObj)"
                class="flex-1 rounded-full bg-[#8F3147] py-1.5 text-xs font-semibold text-[#FFF5DF] hover:bg-[#732638]"
              >
                Confirm Return
              </button>
              <button
                type="button"
                (click)="confirmRemoveId.set(null)"
                class="rounded-full border border-[#35452E]/22 bg-[#F4E7CA] px-3 py-1.5 text-xs font-semibold text-[#35452E]"
              >
                Cancel
              </button>
            </div>
          } @else {
            <div class="mt-3 flex items-center gap-1.5">
              <button
                type="button"
                (click)="startMovingObject(selObj)"
                class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold"
              >
                <mat-icon class="!h-[14px] !w-[14px] !text-[14px]">open_with</mat-icon>
                Move
              </button>
              <button
                type="button"
                (click)="confirmRemoveId.set(selObj.id)"
                class="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#8F3147]/30 bg-[#F9E3EB] py-1.5 text-xs font-semibold text-[#8F3147] hover:bg-[#F3D1DE]"
              >
                <mat-icon class="!h-[14px] !w-[14px] !text-[14px]">inventory_2</mat-icon>
                Remove
              </button>
            </div>
          }
        </div>
      }

      <!-- Settings Popover -->
      @if (settingsOpen()) {
        <div
          class="storybook-panel absolute right-3 bottom-20 z-40 w-[264px] rounded-2xl p-4"
          role="dialog"
          aria-modal="false"
          aria-label="Garden settings"
        >
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-[#35452E]/15">
            <h3 class="font-display text-sm font-semibold text-[#35452E]">Garden Settings</h3>
            <button
              type="button"
              (click)="settingsOpen.set(false)"
              aria-label="Close settings"
              class="flex h-7 w-7 items-center justify-center rounded-full text-[#5A6B4F] hover:bg-[#35452E]/10"
            >
              <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">close</mat-icon>
            </button>
          </div>
          <div class="mt-3 space-y-3 text-xs">
            <button
              type="button"
              (click)="showTerrainGrid.set(!showTerrainGrid())"
              class="flex w-full items-center justify-between rounded-xl border border-[#35452E]/18 bg-[#FFFDF8] px-3 py-2 font-medium text-[#35452E]"
            >
              <span>Show terrain grid</span>
              <span class="font-mono-num text-[11px] font-semibold text-[#718F43]">
                {{ showTerrainGrid() ? 'ON' : 'OFF' }}
              </span>
            </button>

            <button
              type="button"
              (click)="resetGardenToEmpty()"
              class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#8F3147]/25 bg-[#F9E3EB] px-3 py-2 font-semibold text-[#8F3147] hover:bg-[#F3D1DE]"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">restart_alt</mat-icon>
              Reset Empty Campus
            </button>

            <p class="text-[10px] leading-relaxed text-[#5A6B4F]">
              Phase 1 uses temporary browser <code class="font-mono-num">localStorage</code> persistence.
              Real Spring Boot + PostgreSQL sync arrives in Phase 3.
            </p>
            <p class="text-[10px] leading-relaxed text-[#5A6B4F]">
              Shortcuts: Wheel zoom · Space+drag pan · Right-click cancel · Esc exit · Del return plant.
            </p>
          </div>
        </div>
      }

      <!-- Bottom-Center Floating Toolbar -->
      <div class="absolute inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-2">
        @if (statusBanner()) {
          <div
            role="status"
            aria-live="polite"
            class="rounded-full border border-[#FFF5DF]/25 bg-[#35452E]/94 px-3.5 py-1 text-[11px] font-medium text-[#FFF5DF] shadow-md"
          >
            {{ statusBanner() }}
          </div>
        }
        <app-iso-toolbar
          [mode]="toolMode()"
          [zoom]="zoom()"
          [isFullscreen]="isFullscreen()"
          (modeChange)="setToolMode($event)"
          (openCatalog)="openCatalogQuick($event)"
          (zoomIn)="stepZoom(0.2)"
          (zoomOut)="stepZoom(-0.2)"
          (resetCamera)="fitCameraToViewport()"
          (toggleFullscreen)="toggleFullscreen()"
          (openSettings)="settingsOpen.set(!settingsOpen())"
        />
      </div>
    </div>
  `,
})
export class IsoGardenWorld {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly viewportRef = viewChild<ElementRef<HTMLElement>>('viewportRef');

  protected readonly worldWidth = WORLD_WIDTH;
  protected readonly worldHeight = WORLD_HEIGHT;
  protected readonly cleanImagePath = CLEAN_CAMPUS_IMAGE_PATH;

  // Garden persistent state (empty by default, saved to temporary localStorage)
  protected readonly gardenState = signal<GardenSaveState>(createInitialGardenState());
  protected readonly tiles = computed<IsoTile[]>(() =>
    buildTerrainTiles(this.gardenState().plantedObjects),
  );

  // Camera state
  protected readonly zoom = signal<number>(1);
  protected readonly panX = signal<number>(0);
  protected readonly panY = signal<number>(0);
  protected readonly isFullscreen = signal<boolean>(false);
  protected readonly spaceHeld = signal<boolean>(false);
  protected readonly isPanning = signal<boolean>(false);

  // Interaction state
  protected readonly toolMode = signal<GardenToolMode>('SELECT');
  protected readonly catalogTab = signal<PlantCategory>('FLOWER');
  protected readonly hoveredTile = signal<IsoTile | null>(null);
  protected readonly selectedTile = signal<IsoTile | null>(null);
  protected readonly selectedSeedId = signal<PlantId | null>(null);
  protected readonly selectedObjectId = signal<string | null>(null);
  protected readonly movingObject = signal<PlantedObject | null>(null);
  protected readonly confirmRemoveId = signal<string | null>(null);
  protected readonly recentlyPlantedId = signal<string | null>(null);
  protected readonly showTerrainGrid = signal<boolean>(false);
  protected readonly settingsOpen = signal<boolean>(false);
  protected readonly toastMessage = signal<string>('');

  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;
  private pointerMovedDist = 0;
  private toastTimer: number | null = null;
  private popTimer: number | null = null;

  constructor() {
    if (this.isBrowser) {
      this.gardenState.set(loadGardenState());
      window.setTimeout(() => this.fitCameraToViewport(), 0);
      window.addEventListener('resize', this.handleWindowResize);
    }
  }

  private readonly handleWindowResize = (): void => {
    this.fitCameraToViewport();
  };

  protected readonly stageTransform = computed(
    () => `translate(${this.panX()}px, ${this.panY()}px) scale(${this.zoom()})`,
  );

  protected readonly selectedObject = computed(() => {
    const id = this.selectedObjectId();
    if (!id) return null;
    return this.gardenState().plantedObjects.find((o) => o.id === id) ?? null;
  });

  protected readonly sortedPlantedObjects = computed(() =>
    [...this.gardenState().plantedObjects]
      .sort((a, b) => a.row + a.col - (b.row + b.col))
      .map((obj) => {
        const def = getPlantDef(obj.plantId);
        const offset = obj.footprint === 2 ? 0.5 : 0;
        const anchor = gridToScreen(obj.row + offset, obj.col + offset);
        return {
          obj,
          anchor,
          spriteWidth: def.footprint === 2 ? 84 : 44,
          zIndex: Math.round((obj.row + obj.col) * 10) + 100,
        };
      }),
  );

  protected readonly selectedPlacementCheck = computed(() => {
    const tile = this.selectedTile();
    const seedId = this.selectedSeedId();
    if (!tile || !seedId) return { valid: false, reason: 'Select a plant', footprintTiles: [] as IsoTile[] };
    const def = getPlantDef(seedId);
    return checkFootprintPlacement(tile.row, tile.col, def.footprint, this.tiles());
  });

  protected readonly hoverOutline = computed(() => {
    const tile = this.hoveredTile();
    if (!tile) return null;
    const activeSeed = this.movingObject()?.plantId ?? (this.toolMode() === 'PLANT' ? this.selectedSeedId() : null);
    const footprint = activeSeed ? getPlantDef(activeSeed).footprint : 1;
    const check = checkFootprintPlacement(
      tile.row,
      tile.col,
      footprint,
      this.tiles(),
      this.movingObject()?.id ?? null,
    );
    const coords = getFootprintCoords(tile.row, tile.col, footprint);
    return {
      valid: tile.terrain === 'GRASS' && check.valid,
      polygons: coords
        .filter((c) => c.row >= 0 && c.row < GRID_ROWS && c.col >= 0 && c.col < GRID_COLS)
        .map((c) => ({
          key: `${c.row}_${c.col}`,
          points: this.diamondPoints(c.row, c.col),
        })),
    };
  });

  protected readonly selectedTileOutline = computed(() => {
    const tile = this.selectedTile();
    if (!tile) return null;
    const seedId = this.selectedSeedId();
    const footprint = seedId ? getPlantDef(seedId).footprint : 1;
    const check = checkFootprintPlacement(tile.row, tile.col, footprint, this.tiles());
    const coords = getFootprintCoords(tile.row, tile.col, footprint);
    return {
      valid: check.valid,
      polygons: coords
        .filter((c) => c.row >= 0 && c.row < GRID_ROWS && c.col >= 0 && c.col < GRID_COLS)
        .map((c) => ({
          key: `${c.row}_${c.col}`,
          points: this.diamondPoints(c.row, c.col),
        })),
    };
  });

  protected readonly previewGhost = computed(() => {
    const moving = this.movingObject();
    const tile = moving ? this.hoveredTile() : this.selectedTile() ?? this.hoveredTile();
    const plantId = moving?.plantId ?? this.selectedSeedId();
    if (!tile || !plantId) return null;
    if (!moving && this.toolMode() !== 'PLANT' && !this.selectedTile()) return null;

    const def = getPlantDef(plantId);
    const check = checkFootprintPlacement(tile.row, tile.col, def.footprint, this.tiles(), moving?.id ?? null);
    const offset = def.footprint === 2 ? 0.5 : 0;
    return {
      plantId,
      anchor: gridToScreen(tile.row + offset, tile.col + offset),
      spriteWidth: def.footprint === 2 ? 84 : 44,
      valid: check.valid,
    };
  });

  protected readonly contextMenuPos = computed(() => {
    const tile = this.selectedTile();
    if (!tile || !this.isBrowser) return { left: 20, top: 96 };
    const screenX = tile.screenX * this.zoom() + this.panX();
    const screenY = tile.screenY * this.zoom() + this.panY();
    const vw = this.viewportRef()?.nativeElement.clientWidth ?? window.innerWidth;
    const vh = this.viewportRef()?.nativeElement.clientHeight ?? window.innerHeight;
    const menuW = 296;
    const menuH = 372;
    const bottomToolbarClearance = 96;
    if (vw < 640) {
      return {
        left: Math.max(12, Math.round((vw - Math.min(menuW, vw - 24)) / 2)),
        top: Math.max(76, vh - menuH - bottomToolbarClearance),
      };
    }
    let left = screenX + 26;
    if (left + menuW > vw - 12) left = screenX - menuW - 26;
    left = Math.max(12, Math.min(vw - menuW - 12, left));
    const top = Math.max(74, Math.min(vh - menuH - bottomToolbarClearance, screenY - 190));
    return { left, top };
  });

  protected readonly objectMenuPos = computed(() => {
    const obj = this.selectedObject();
    if (!obj || !this.isBrowser) return { left: 20, top: 96 };
    const pt = gridToScreen(obj.row, obj.col);
    const screenX = pt.x * this.zoom() + this.panX();
    const screenY = pt.y * this.zoom() + this.panY();
    const vw = this.viewportRef()?.nativeElement.clientWidth ?? window.innerWidth;
    const vh = this.viewportRef()?.nativeElement.clientHeight ?? window.innerHeight;
    const left = Math.max(12, Math.min(vw - 252, screenX + 24));
    const top = Math.max(76, Math.min(vh - 180, screenY - 70));
    return { left, top };
  });

  protected readonly statusBanner = computed(() => {
    const toast = this.toastMessage();
    if (toast) return toast;
    const moving = this.movingObject();
    if (moving) return `Moving ${this.plantName(moving.plantId)} — click any green grass tile (Esc to cancel)`;
    if (this.toolMode() === 'REMOVE') return 'Remove mode — click any planted flower or tree to return it to inventory';
    if (this.toolMode() === 'MOVE') return 'Move mode — click any planted object to relocate it';
    if (this.toolMode() === 'PLANT') {
      const seed = this.selectedSeedId();
      return seed
        ? `Plant mode (${this.plantName(seed)}) — click any empty green grass tile`
        : 'Plant mode — click any empty green grass tile to pick a seed';
    }
    return '';
  });

  protected diamondPoints(row: number, col: number): string {
    return getTileDiamond(row, col)
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
  }

  protected debugTileFill(tile: IsoTile): string {
    if (tile.terrain === 'GRASS') return 'rgba(104, 180, 96, 0.22)';
    if (tile.terrain === 'PATH') return 'rgba(200, 180, 140, 0.26)';
    if (tile.terrain === 'BUILDING') return 'rgba(80, 130, 210, 0.2)';
    return 'rgba(180, 90, 90, 0.12)';
  }

  protected debugTileStroke(tile: IsoTile): string {
    if (tile.terrain === 'GRASS') return 'rgba(255, 255, 255, 0.6)';
    return 'rgba(0, 0, 0, 0.18)';
  }

  protected plantName(id: PlantId): string {
    return getPlantDef(id).name;
  }

  protected fitCameraToViewport(): void {
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    const scale = Math.min((vw * 0.94) / WORLD_WIDTH, (vh * 0.88) / WORLD_HEIGHT);
    const clamped = Math.max(0.4, Math.min(1.25, Math.round(scale * 100) / 100));
    this.zoom.set(clamped);
    this.panX.set(Math.round((vw - WORLD_WIDTH * clamped) / 2));
    this.panY.set(Math.round((vh - WORLD_HEIGHT * clamped) / 2 + 8));
  }

  protected stepZoom(delta: number): void {
    const vp = this.viewportRef()?.nativeElement;
    const cx = vp ? vp.clientWidth / 2 : WORLD_WIDTH / 2;
    const cy = vp ? vp.clientHeight / 2 : WORLD_HEIGHT / 2;
    this.zoomAround(cx, cy, delta);
  }

  private zoomAround(viewX: number, viewY: number, delta: number): void {
    const oldZoom = this.zoom();
    const newZoom = Math.max(0.45, Math.min(2.6, Math.round((oldZoom + delta) * 100) / 100));
    if (newZoom === oldZoom) return;
    const worldX = (viewX - this.panX()) / oldZoom;
    const worldY = (viewY - this.panY()) / oldZoom;
    this.zoom.set(newZoom);
    this.panX.set(Math.round(viewX - worldX * newZoom));
    this.panY.set(Math.round(viewY - worldY * newZoom));
  }

  private clientToTile(clientX: number, clientY: number): IsoTile | null {
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return null;
    const rect = vp.getBoundingClientRect();
    const worldX = (clientX - rect.left - this.panX()) / this.zoom();
    const worldY = (clientY - rect.top - this.panY()) / this.zoom();
    const cont = screenToGrid(worldX, worldY);
    const row = Math.round(cont.row);
    const col = Math.round(cont.col);
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
    return this.tiles().find((t) => t.row === row && t.col === col) ?? null;
  }

  protected onViewportPointerDown(event: PointerEvent): void {
    if (event.button === 2) return;
    this.panStartX = event.clientX;
    this.panStartY = event.clientY;
    this.panOriginX = this.panX();
    this.panOriginY = this.panY();
    this.pointerMovedDist = 0;

    if (this.spaceHeld()) {
      this.isPanning.set(true);
    }
  }

  protected onViewportPointerMove(event: PointerEvent): void {
    const dist = Math.hypot(event.clientX - this.panStartX, event.clientY - this.panStartY);
    if (event.buttons === 1 && (this.spaceHeld() || (dist > 6 && this.toolMode() === 'SELECT' && !this.movingObject()))) {
      this.isPanning.set(true);
      this.pointerMovedDist = dist;
      this.panX.set(this.panOriginX + (event.clientX - this.panStartX));
      this.panY.set(this.panOriginY + (event.clientY - this.panStartY));
      return;
    }

    const tile = this.clientToTile(event.clientX, event.clientY);
    this.hoveredTile.set(tile);
  }

  protected onViewportPointerUp(event: PointerEvent): void {
    const wasPanning = this.isPanning() || this.pointerMovedDist > 6;
    this.isPanning.set(false);
    if (wasPanning || event.button === 2) return;

    const tile = this.clientToTile(event.clientX, event.clientY);
    if (!tile) {
      this.closeContextualMenu();
      this.selectedObjectId.set(null);
      return;
    }

    this.settingsOpen.set(false);

    // Moving an existing plant to a new grass tile
    const moving = this.movingObject();
    if (moving) {
      const check = checkFootprintPlacement(tile.row, tile.col, moving.footprint, this.tiles(), moving.id);
      if (!check.valid) {
        this.showToast(check.reason);
        return;
      }
      this.persistState({
        ...this.gardenState(),
        plantedObjects: this.gardenState().plantedObjects.map((o) =>
          o.id === moving.id ? { ...o, row: tile.row, col: tile.col } : o,
        ),
      });
      this.triggerPop(moving.id);
      this.movingObject.set(null);
      this.toolMode.set('SELECT');
      this.showToast(`Moved ${this.plantName(moving.plantId)} to row ${tile.row}, col ${tile.col}`);
      return;
    }

    // Clicked an occupied tile
    if (tile.occupied && tile.plantedObjectId) {
      const obj = this.gardenState().plantedObjects.find((o) => o.id === tile.plantedObjectId);
      if (!obj) return;
      this.selectedTile.set(null);
      if (this.toolMode() === 'MOVE') {
        this.startMovingObject(obj);
      } else if (this.toolMode() === 'REMOVE') {
        this.selectedObjectId.set(obj.id);
        this.confirmRemoveId.set(obj.id);
      } else {
        this.selectedObjectId.set(obj.id);
        this.confirmRemoveId.set(null);
      }
      return;
    }

    // Clicked an empty non-grass tile (building, path, sign monument)
    if (tile.terrain !== 'GRASS') {
      this.closeContextualMenu();
      this.selectedObjectId.set(null);
      this.showToast(
        tile.terrain === 'BUILDING'
          ? 'Cannot plant on the YouCode building'
          : tile.terrain === 'PATH'
            ? 'Cannot plant on pedestrian walkways'
            : 'Click directly on the green lawn grass',
      );
      return;
    }

    // Clicked a valid empty GRASS tile!
    this.selectedObjectId.set(null);
    this.confirmRemoveId.set(null);

    if (this.toolMode() === 'PLANT' && this.selectedSeedId()) {
      const seedId = this.selectedSeedId()!;
      const qty = this.gardenState().inventory[seedId] ?? 0;
      if (qty > 0) {
        this.plantOnTile(tile, seedId);
        return;
      }
    }

    this.selectedTile.set(tile);
    // Pre-select first available seed in inventory so planting takes one click or preview+confirm
    if (!this.selectedSeedId()) {
      const firstAvail = (Object.entries(this.gardenState().inventory) as [PlantId, number][])
        .find(([, count]) => count > 0);
      this.selectedSeedId.set(firstAvail ? firstAvail[0] : null);
    }
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const delta = event.deltaY < 0 ? 0.14 : -0.14;
    this.zoomAround(event.clientX - rect.left, event.clientY - rect.top, delta);
  }

  protected onContextMenu(event: MouseEvent): void {
    event.preventDefault();
    if (this.movingObject() || this.selectedTile()) {
      this.movingObject.set(null);
      this.closeContextualMenu();
      this.toolMode.set('SELECT');
      return;
    }
    const tile = this.clientToTile(event.clientX, event.clientY);
    if (tile?.occupied && tile.plantedObjectId) {
      this.selectedObjectId.set(tile.plantedObjectId);
      this.confirmRemoveId.set(null);
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (event.code === 'Space' && !this.spaceHeld()) {
      this.spaceHeld.set(true);
    } else if (event.key === 'Escape') {
      this.movingObject.set(null);
      this.closeContextualMenu();
      this.selectedObjectId.set(null);
      this.confirmRemoveId.set(null);
      this.settingsOpen.set(false);
      this.toolMode.set('SELECT');
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && this.selectedObjectId()) {
      this.confirmRemoveId.set(this.selectedObjectId());
    }
  }

  protected onKeyUp(event: KeyboardEvent): void {
    if (event.code === 'Space') {
      this.spaceHeld.set(false);
      this.isPanning.set(false);
    }
  }

  protected setToolMode(mode: GardenToolMode): void {
    this.toolMode.set(mode);
    this.movingObject.set(null);
    this.settingsOpen.set(false);
    if (mode !== 'PLANT') {
      this.closeContextualMenu();
    }
    if (mode === 'REMOVE') {
      this.showToast('Click a planted flower or tree to return it to inventory');
    }
  }

  protected openCatalogQuick(tab: PlantCategory): void {
    this.catalogTab.set(tab);
    this.settingsOpen.set(false);
    // Open contextual menu near center grass if no tile is selected yet
    if (!this.selectedTile()) {
      const sampleGrass =
        this.tiles().find((t) => t.terrain === 'GRASS' && !t.occupied && t.row >= 12 && t.col >= 8) ??
        this.tiles().find((t) => t.terrain === 'GRASS' && !t.occupied) ??
        null;
      if (sampleGrass) {
        this.selectedTile.set(sampleGrass);
      }
    }
  }

  protected onSelectSeedFromMenu(item: PlantDefinition): void {
    const qty = this.gardenState().inventory[item.id] ?? 0;
    if (qty <= 0) return;
    this.selectedSeedId.set(item.id);
    this.toolMode.set('PLANT');
  }

  protected confirmPlantOnSelectedTile(): void {
    const tile = this.selectedTile();
    const seedId = this.selectedSeedId();
    if (!tile || !seedId) return;
    this.plantOnTile(tile, seedId);
  }

  private plantOnTile(tile: IsoTile, plantId: PlantId): void {
    const def = getPlantDef(plantId);
    const qty = this.gardenState().inventory[plantId] ?? 0;
    if (qty <= 0) {
      this.showToast(`No ${def.name} seeds left in inventory`);
      return;
    }

    const check = checkFootprintPlacement(tile.row, tile.col, def.footprint, this.tiles());
    if (!check.valid) {
      this.showToast(check.reason);
      return;
    }

    const newObj: PlantedObject = {
      id: `plt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      plantId,
      row: tile.row,
      col: tile.col,
      footprint: def.footprint,
      plantedAt: new Date().toISOString(),
    };

    const nextInv = { ...this.gardenState().inventory, [plantId]: qty - 1 };
    if ((nextInv[plantId] ?? 0) <= 0) {
      delete nextInv[plantId];
      this.selectedSeedId.set(null);
    }

    this.persistState({
      ...this.gardenState(),
      inventory: nextInv,
      plantedObjects: [...this.gardenState().plantedObjects, newObj],
    });

    this.triggerPop(newObj.id);
    this.selectedTile.set(null);
    this.showToast(`Planted ${def.name}! Saved locally.`);
  }

  protected startMovingObject(obj: PlantedObject): void {
    this.selectedObjectId.set(null);
    this.confirmRemoveId.set(null);
    this.closeContextualMenu();
    this.movingObject.set(obj);
    this.toolMode.set('MOVE');
    this.showToast(`Click an empty green grass tile to move ${this.plantName(obj.plantId)}`);
  }

  protected executeRemove(obj: PlantedObject): void {
    const curQty = this.gardenState().inventory[obj.plantId] ?? 0;
    this.persistState({
      ...this.gardenState(),
      inventory: {
        ...this.gardenState().inventory,
        [obj.plantId]: curQty + 1,
      },
      plantedObjects: this.gardenState().plantedObjects.filter((o) => o.id !== obj.id),
    });
    this.selectedObjectId.set(null);
    this.confirmRemoveId.set(null);
    this.showToast(`Returned ${this.plantName(obj.plantId)} to your inventory`);
  }

  protected resetGardenToEmpty(): void {
    const fresh = createInitialGardenState();
    this.persistState(fresh);
    this.selectedTile.set(null);
    this.selectedObjectId.set(null);
    this.movingObject.set(null);
    this.settingsOpen.set(false);
    this.toolMode.set('SELECT');
    this.showToast('Campus reset to empty clean grass');
  }

  protected closeContextualMenu(): void {
    this.selectedTile.set(null);
  }

  private persistState(next: GardenSaveState): void {
    const saved = saveGardenState(next);
    this.gardenState.set(saved);
  }

  protected async toggleFullscreen(): Promise<void> {
    if (!this.isBrowser) return;
    const host = this.rootRef()?.nativeElement;
    if (!host) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await host.requestFullscreen();
    } catch {
      this.showToast('Fullscreen unavailable in this browser frame');
    }
  }

  protected onFullscreenChange(): void {
    if (!this.isBrowser) return;
    this.isFullscreen.set(Boolean(document.fullscreenElement));
    window.setTimeout(() => this.fitCameraToViewport(), 80);
  }

  private triggerPop(id: string): void {
    if (!this.isBrowser) return;
    this.recentlyPlantedId.set(id);
    if (this.popTimer) window.clearTimeout(this.popTimer);
    this.popTimer = window.setTimeout(() => this.recentlyPlantedId.set(null), 600);
  }

  protected showToast(msg: string): void {
    if (!this.isBrowser) return;
    this.toastMessage.set(msg);
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastMessage.set(''), 2800);
  }
}
