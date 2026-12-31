import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink, type ParamMap } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import {
  PERSONAL_ISO_BASIS,
  PERSONAL_GARDEN_IMAGE_PATH,
  YOUCODE_ISO_BASIS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  PLANT_CATALOG,
  buildTerrainTiles,
  checkFootprintPlacement,
  createInitialGardenState,
  getFootprintCoords,
  getPlantDef,
  getTileDiamond,
  gridToScreen,
  screenToGrid,
  type GardenSaveState,
  type IsoBasis,
  type IsoTile,
  type PlantCategory,
  type PlantDefinition,
  type PlantId,
  type PlantedObject,
} from '../../core/isometric-world';
import {
  BloomtimeDataService, type EconomySnapshot, type EditableGarden, type GardenSnapshot, type GardenTarget,
} from '../../core/bloomtime-data.service';
import { EconomyStore } from '../../core/economy.store';
import { GardenStore } from '../../core/garden.store';
import { IsoContextMenu } from './iso-context-menu';
import { IsoPlantSvg } from './iso-plant-svg';
import { IsoAnimals } from './iso-animals';
import { AnimalSprite } from './animal-sprite';
import type { Animal } from '../../core/bloomtime-data.service';
import { IsoStatusPanel } from './iso-status-panel';
import { IsoTimerPanel } from './iso-timer-panel';
import { IsoToolbar, type GardenToolMode } from './iso-toolbar';
import { ThemeSelector } from '../theme-controls';
import { ThemeService } from '../../core/theme.service';
import { GardenBackgroundService } from '../../core/garden-background.service';

@Component({
  selector: 'app-iso-garden-world',
  imports: [
    ThemeSelector,
    RouterLink,
    MatIconModule,
    IsoPlantSvg,
    IsoAnimals,
    AnimalSprite,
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
      @if (!gardenSnapshot()) {
        <div class="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-bloom-loading-start to-bloom-loading-end">
          <div class="flex flex-col items-center gap-3 text-bloom-ink">
            <mat-icon class="!h-12 !w-12 !text-5xl text-bloom-moss motion-safe:animate-pulse" aria-hidden="true">spa</mat-icon>
            @if (auth.restoringSession() || loadingGarden()) {
              <p class="font-display text-xl" role="status">Growing your garden…</p>
            }
          </div>
        </div>
      }
      <!-- Interactive Fullscreen Viewport -->
      <div
        #viewportRef
        [class.invisible]="!gardenSnapshot()"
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
        @if (gardenSnapshot()) {
        <!-- Transformed World Stage (Exact 1376 x 768 coordinates) -->
        <div
          class="relative origin-top-left will-change-transform"
          [style.width.px]="worldWidth"
          [style.height.px]="worldHeight"
          [style.transform]="stageTransform()"
        >
            <img
              [src]="backgroundPath()"
              [alt]="isYouCode() ? 'YouCode Community Garden' : 'Nature Garden'"
              draggable="false"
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
              @for (tile of overlayTiles(); track tile.id) {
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
                  <span class="absolute bottom-[4%] left-1/2 h-[22%] w-[76%] -translate-x-1/2 rounded-full border-2 border-white bg-bloom-forest-fill/25"></span>
                }
                <app-iso-plant-svg [plantId]="item.obj.plantId" [sway]="true" sizeClass="h-full w-full" />
              </div>
            </div>
          }

          @if (animals().length) {
            <app-iso-animals [animals]="animals()" [tiles]="tiles()" [cols]="gridCols()"
              [basis]="worldBasis()" [width]="animalWidth()" [selectedId]="selectedAnimal()?.id ?? null"
              (inspect)="chooseAnimal($event, 'inspect')" />
          }
          @if (animalPreview(); as tile) {
            <app-animal-sprite class="pointer-events-none absolute -translate-x-1/2 -translate-y-[90%] opacity-75"
              [style.left.px]="tile.screenX" [style.top.px]="tile.screenY" [style.width.px]="animalWidth()"
              [style.zIndex]="(tile.row + tile.col) * 10 + 100"
              [species]="selectedAnimal()?.itemId ?? ''" role="img" aria-label="Placement preview" />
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
        }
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
      @if (editable() && gardenState().plantedObjects.length === 0 && !selectedTile() && toolMode() === 'SELECT') {
        <div class="storybook-panel pointer-events-none absolute top-4 left-1/2 z-20 hidden -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold text-bloom-ink lg:block">
          Click any empty green lawn tile to plant your first flower
        </div>
      }

      <!-- Upper-Left Navigation & Floating Focus Timer Panel -->
      <div class="absolute top-3 left-3 z-30 flex max-w-[calc(100vw-24px)] flex-col items-start gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <a
            routerLink="/"
            class="storybook-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-bloom-ink transition-colors hover:bg-bloom-card"
          >
            <mat-icon class="!h-[15px] !w-[15px] !text-[15px] text-bloom-moss">eco</mat-icon>
            BloomTime
          </a>
          <a routerLink="/shared-gardens" class="storybook-panel rounded-full px-3 py-1.5 text-xs font-semibold text-bloom-ink hover:bg-bloom-card">
            Discover gardens
          </a>
          @if (gardenTarget()?.kind !== 'personal') {
            <a routerLink="/garden" class="storybook-panel rounded-full px-3 py-1.5 text-xs font-semibold text-bloom-ink hover:bg-bloom-card">
              My garden
            </a>
          }
          @if (editable()) {
            <button type="button" class="storybook-panel rounded-full px-3 py-1.5 text-xs font-semibold text-bloom-ink"
              (click)="chooseAnimal(null, 'inventory')">Animals</button>
          }
          @if (editable() && !isSharedGarden()) {
            <a routerLink="/marketplace" class="storybook-panel rounded-full px-3 py-1.5 text-xs font-semibold text-bloom-ink transition-colors hover:bg-bloom-card">
              Marketplace
            </a>
          }
          @if (!auth.isAuthenticated() && !auth.restoringSession()) {
            <a routerLink="/auth" [queryParams]="{ returnTo: returnTo }" class="rounded-full bg-bloom-inverse px-3 py-1.5 text-xs font-semibold text-bloom-on-accent shadow">
              Sign in
            </a>
          }
        </div>
        <app-iso-timer-panel [returnTo]="returnTo" />
        @if (gardenSnapshot() && loadingGarden()) {
          <p role="status" class="storybook-panel rounded-xl px-3 py-2 text-xs">Loading garden…</p>
        } @else if (gardenSnapshot(); as garden) {
          @if (!garden.canEdit || gardenTarget()?.kind === 'visit') {
          <p class="storybook-panel rounded-xl px-3 py-2 text-xs">
            {{ garden.name }} · Read-only · {{ garden.objects.length }} planted
          </p>
          }
        }
        @if (gardenError()) {
          <p role="alert" class="storybook-panel max-w-[min(90vw,28rem)] rounded-xl px-4 py-2 text-xs text-bloom-danger">
            {{ gardenError() }}
            <button type="button" (click)="refreshGarden()" class="ml-2 font-semibold underline">Retry</button>
          </p>
        }
      </div>

      <!-- Upper-Right Floating Status Panel -->
      @if (editable()) {
      <div class="absolute top-3 right-3 z-30 hidden sm:block">
        <app-iso-status-panel
          [xp]="gardenState().xp"
          [focusMinutes]="gardenState().focusMinutes"
          [plantedCount]="gardenState().plantedObjects.length"
          [lastSavedAt]="gardenState().lastSavedAt"
        />
      </div>
      }

      @if (animalMode(); as mode) {
        <section aria-label="Animals" class="storybook-panel absolute bottom-4 left-1/2 z-50 max-h-[45dvh] w-[min(92vw,22rem)] -translate-x-1/2 overflow-y-auto rounded-2xl p-4 text-sm text-bloom-ink">
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-display text-lg font-semibold">Animals</h2>
            <button type="button" class="underline" (click)="clearSelection()">Close</button>
          </div>
          @if (mode === 'inventory') {
            @for (animal of economy.snapshot()?.animals ?? []; track animal.id) {
              <button type="button" class="mt-2 flex w-full items-center gap-3 rounded-xl bg-bloom-card p-2 text-left"
                (click)="chooseAnimal(animal, 'place')">
                <app-animal-sprite [species]="animal.itemId" class="h-12 w-12" />
                <span class="break-all">{{ animal.customName || animal.name }} · #{{ animal.id }}</span>
              </button>
            } @empty {
              <p class="mt-2">No animals available to place. <a routerLink="/marketplace" class="underline">Visit marketplace</a></p>
            }
          } @else if (selectedAnimal(); as animal) {
            <p class="my-2 break-words">{{ animal.customName || animal.name }} · {{ animal.name }} #{{ animal.id }}</p>
            <p>Owned by {{ animal.ownerName }}</p>
            @if (canEditAnimal(animal)) {
              @if (mode === 'place') {
                @if (animalPreview(); as tile) {
                  <p class="my-2">Tile {{ tile.row }}, {{ tile.col }}</p>
                  <button type="button" class="storybook-btn-primary rounded-full px-4 py-2"
                    [disabled]="savingGarden()" (click)="saveAnimal('position')">
                    {{ animal.gardenId === null ? 'Confirm placement' : 'Confirm move' }}
                  </button>
                } @else {
                  <p class="mt-2">Choose an empty grass tile to preview placement.</p>
                }
              } @else {
                <form class="my-3 flex gap-2" (submit)="$event.preventDefault(); saveAnimal('rename', animalName.value)">
                  <input #animalName [value]="animal.customName || animal.name" aria-label="Animal name"
                    maxlength="40" required class="min-w-0 flex-1 rounded-lg border border-bloom-moss bg-bloom-white-surface px-2" />
                  <button type="submit" class="storybook-btn-primary rounded-full px-3 py-2" [disabled]="savingGarden()">Rename</button>
                </form>
                <div class="flex flex-wrap gap-3">
                  <button type="button" class="underline" [disabled]="savingGarden()" (click)="chooseAnimal(animal, 'place')">Move</button>
                  <button type="button" class="underline" [disabled]="savingGarden()" (click)="saveAnimal('return')">Return to inventory</button>
                </div>
              }
            }
          }
        </section>
      }

      <!-- Contextual Planting Menu anchored near clicked grass tile -->
      @if (editable() && selectedTile(); as st) {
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
              <div class="h-9 w-9 rounded-lg border border-bloom-ink/15 bg-bloom-paper p-0.5">
                <app-iso-plant-svg [plantId]="selObj.plantId" [sway]="false" sizeClass="h-full w-full" />
              </div>
              <div>
                <h3 class="font-display text-sm font-semibold text-bloom-ink">
                  {{ plantName(selObj.plantId) }}
                </h3>
                <p class="font-mono-num text-[10px] text-bloom-ink-soft">
                  Row {{ selObj.row }} · Col {{ selObj.col }}
                </p>
                @if (selObj.contributorName) {
                  <p class="mt-0.5 text-[11px] font-medium text-bloom-forest">
                    Planted by {{ selObj.contributorName }}
                  </p>
                }
              </div>
            </div>
            <button
              type="button"
              (click)="selectedObjectId.set(null); confirmRemoveId.set(null)"
              aria-label="Close plant actions"
              class="flex h-6 w-6 items-center justify-center rounded-full text-bloom-ink-soft hover:bg-bloom-inverse/10"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">close</mat-icon>
            </button>
          </div>

          @if (!editable()) {
            <p class="mt-3 text-xs text-bloom-ink-soft">Read-only visit</p>
          } @else if (!canMoveObject(selObj) && !canRemoveObject(selObj)) {
            <p class="mt-3 text-xs text-bloom-ink-soft">
              Only {{ selObj.contributorName || 'the person who planted this' }} can remove this item.
            </p>
          } @else {
            @if (confirmRemoveId() === selObj.id && canRemoveObject(selObj)) {
              <p class="mt-2.5 rounded-xl border border-bloom-danger-strong/20 bg-bloom-rose-surface px-2.5 py-2 text-[11px] text-bloom-danger-detail">
                Return this {{ plantName(selObj.plantId) }} to your inventory?
              </p>
              <div class="mt-2 flex items-center gap-1.5">
                <button type="button" (click)="executeRemove(selObj)"
                  class="flex-1 rounded-full bg-bloom-danger-fill py-1.5 text-xs font-semibold text-bloom-on-accent hover:bg-bloom-danger-hover">
                  Confirm Return
                </button>
                <button type="button" (click)="confirmRemoveId.set(null)"
                  class="rounded-full border border-bloom-ink/22 bg-bloom-parchment px-3 py-1.5 text-xs font-semibold text-bloom-ink">
                  Cancel
                </button>
              </div>
            } @else {
              <div class="mt-3 flex items-center gap-1.5">
                @if (canMoveObject(selObj)) {
                  <button type="button" (click)="startMovingObject(selObj)"
                    class="storybook-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold">
                    <mat-icon class="!h-[14px] !w-[14px] !text-[14px]">open_with</mat-icon>
                    Move
                  </button>
                }
                @if (canRemoveObject(selObj)) {
                  <button type="button" (click)="confirmRemoveId.set(selObj.id)"
                    class="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-bloom-danger-strong/30 bg-bloom-rose-surface py-1.5 text-xs font-semibold text-bloom-danger-strong hover:bg-bloom-rose-hover">
                    <mat-icon class="!h-[14px] !w-[14px] !text-[14px]">inventory_2</mat-icon>
                    Remove
                  </button>
                }
              </div>
              @if (!canRemoveObject(selObj)) {
                <p class="mt-2 text-[11px] text-bloom-ink-soft">
                  Only {{ selObj.contributorName || 'the person who planted this' }} can remove this item.
                </p>
              }
            }
          }
        </div>
      }

      <!-- Settings Popover -->
      @if (editable() && settingsOpen()) {
        <div
          class="storybook-panel absolute right-3 bottom-20 z-40 w-[264px] rounded-2xl p-4"
          role="dialog"
          aria-modal="false"
          aria-label="Garden settings"
        >
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-bloom-ink/15">
            <h3 class="font-display text-sm font-semibold text-bloom-ink">Garden Settings</h3>
            <button
              type="button"
              (click)="settingsOpen.set(false)"
              aria-label="Close settings"
              class="flex h-7 w-7 items-center justify-center rounded-full text-bloom-ink-soft hover:bg-bloom-inverse/10"
            >
              <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">close</mat-icon>
            </button>
          </div>
          <div class="mt-3 space-y-3 text-xs">
            <app-theme-selector />
            <button
              type="button"
              (click)="showTerrainGrid.set(!showTerrainGrid())"
              class="flex w-full items-center justify-between rounded-xl border border-bloom-ink/18 bg-bloom-paper px-3 py-2 font-medium text-bloom-ink"
            >
              <span>Show terrain grid</span>
              <span class="font-mono-num text-[11px] font-semibold text-bloom-moss">
                {{ showTerrainGrid() ? 'ON' : 'OFF' }}
              </span>
            </button>

            <button
              type="button"
              (click)="refreshGarden()"
              [disabled]="loadingGarden()"
              class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-bloom-ink/18 bg-bloom-paper px-3 py-2 font-semibold text-bloom-ink disabled:opacity-60"
            >
              <mat-icon class="!h-[15px] !w-[15px] !text-[15px]">sync</mat-icon>
              {{ loadingGarden() ? 'Syncing…' : 'Sync garden' }}
            </button>

            <p class="text-[10px] leading-relaxed text-bloom-ink-soft">
              Garden layout and inventory are synced to your BloomTime account.
            </p>
            <p class="text-[10px] leading-relaxed text-bloom-ink-soft">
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
            class="rounded-full border border-bloom-cream/25 bg-bloom-inverse/94 px-3.5 py-1 text-[11px] font-medium text-bloom-on-accent shadow-md"
          >
            {{ statusBanner() }}
          </div>
        }
        <app-iso-toolbar
          [editable]="editable()"
          [mode]="toolMode()"
          [zoom]="zoom()"
          [isFullscreen]="isFullscreen()"
          (modeChange)="setToolMode($event)"
          (openCatalog)="openCatalogQuick($event)"
          (zoomIn)="stepZoom(0.2)"
          (zoomOut)="stepZoom(-0.2)"
          (resetCamera)="fitCameraToViewport()"
          (toggleFullscreen)="toggleFullscreen()"
          (openSettings)="toggleSettings()"
        />
      </div>
    </div>
  `,
})
export class IsoGardenWorld {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly viewportRef = viewChild<ElementRef<HTMLElement>>('viewportRef');
  private readonly route = inject(ActivatedRoute);
  private readonly dataApi = inject(BloomtimeDataService);
  protected readonly economy = inject(EconomyStore);
  protected readonly auth = inject(GardenStore);
  private readonly theme = inject(ThemeService);
  private readonly background = inject(GardenBackgroundService);

  protected readonly worldWidth = WORLD_WIDTH;
  protected readonly worldHeight = WORLD_HEIGHT;
  protected readonly backgroundPath = signal(PERSONAL_GARDEN_IMAGE_PATH);
  private backgroundGeneration = 0;
  protected readonly gardenTarget = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => this.resolveTarget(params)),
      distinctUntilChanged((a, b) => a?.kind === b?.kind && a?.id === b?.id),
    ),
    { initialValue: this.resolveTarget(this.route.snapshot.queryParamMap) },
  );
  protected readonly requestedItemId = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('item'))),
    { initialValue: this.route.snapshot.queryParamMap.get('item') },
  );
  private readonly requestedAnimalId = toSignal(
    this.route.queryParamMap.pipe(map(params => Number(params.get('animal')))),
    { initialValue: Number(this.route.snapshot.queryParamMap.get('animal')) },
  );
  private preselectedAnimalId = 0;
  protected readonly isSharedGarden = computed(() => this.gardenTarget()?.kind === 'shared');
  protected readonly isYouCode = computed(() => this.gardenSnapshot()?.communityCampus === true);
  protected get returnTo(): string {
    const target = this.gardenTarget();
    return target && target.kind !== 'personal' ? `/garden?${target.kind}=${target.id}` : '/garden';
  }
  protected readonly editable = computed(() => {
    const target = this.gardenTarget();
    const snapshot = this.gardenSnapshot();
    return !!target && target.kind !== 'visit' && this.auth.isAuthenticated() &&
      snapshot?.canEdit === true && !this.loadingGarden() &&
      (target.kind === 'personal' ? snapshot.role === 'OWNER' && snapshot.mapKey === 'personal-v1'
        : snapshot.id === target.id &&
          (snapshot.role === 'MEMBER' || snapshot.role === 'ADMIN' || snapshot.role === 'OWNER'));
  });
  protected readonly worldBasis = computed<IsoBasis>(() =>
    this.isYouCode() ? YOUCODE_ISO_BASIS : PERSONAL_ISO_BASIS,
  );
  protected readonly gridRows = computed(() => this.gardenSnapshot()?.rows ?? 0);
  protected readonly gridCols = computed(() => this.gardenSnapshot()?.cols ?? 0);

  protected readonly gardenState = signal<GardenSaveState>({
    ...createInitialGardenState(),
    inventory: {},
  });
  protected readonly gardenSnapshot = signal<GardenSnapshot | null>(null);
  protected readonly gardenError = signal('');
  protected readonly loadingGarden = signal(false);
  protected readonly savingGarden = signal(false);
  protected readonly animals = computed(() => this.gardenSnapshot()?.animals ?? []);
  protected readonly tiles = computed<IsoTile[]>(() => {
    const cols = this.gridCols();
    const tiles = buildTerrainTiles(this.gardenState().plantedObjects, this.worldBasis(),
      this.gridRows(), cols, this.gardenSnapshot()?.terrain ?? []);
    for (const animal of this.animals()) {
      const tile = tiles[animal.gridRow * cols + animal.gridCol];
      if (tile) {
        tile.animalId = animal.id;
        tile.occupied = true;
        tile.canPlant = false;
      }
    }
    return tiles;
  });
  protected readonly overlayTiles = computed(() => this.tiles().filter(tile => tile.available || tile.occupied));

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
  private fitTimer: number | null = null;
  private loadGeneration = 0;
  private readonly backgrounds = new Map<string, Promise<void>>();
  private preselectedItem: string | null = null;

  constructor() {
    effect(() => {
      const snapshot = this.gardenSnapshot();
      const dark = this.theme.resolved() === 'dark';
      const generation = ++this.backgroundGeneration;
      if (!snapshot) return;
      const day = this.background.dayPath(snapshot.communityCampus);
      if (!dark || !this.isBrowser) {
        this.backgroundPath.set(day);
      } else {
        void this.background.path(snapshot.communityCampus, true).then(path => {
          if (generation === this.backgroundGeneration) this.backgroundPath.set(path);
        });
      }
    });
    if (this.isBrowser) {
      effect(() => {
        if (this.gardenSnapshot()) this.fitCameraToViewport();
      });
      window.addEventListener('resize', this.handleWindowResize);
      this.destroyRef.onDestroy(() => {
        this.loadGeneration++;
        this.backgroundGeneration++;
        window.removeEventListener('resize', this.handleWindowResize);
        if (this.fitTimer !== null) window.clearTimeout(this.fitTimer);
        if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
        if (this.popTimer !== null) window.clearTimeout(this.popTimer);
      });
    }
    effect(() => {
      const currentUser = this.auth.currentUser();
      const restoring = this.auth.restoringSession();
      const target = this.gardenTarget();
      this.loadGeneration++;
      this.gardenSnapshot.set(null);
      this.gardenState.set({ ...createInitialGardenState(), inventory: {} });
      this.gardenError.set('');
      this.loadingGarden.set(false);
      this.savingGarden.set(false);
      this.preselectedItem = null;
      this.preselectedAnimalId = 0;
      this.hoveredTile.set(null);
      this.clearSelection();
      this.isPanning.set(false);
      this.spaceHeld.set(false);
      this.toastMessage.set('');
      this.recentlyPlantedId.set(null);
      if (this.isBrowser && currentUser && !restoring) {
        void this.refreshGarden(target);
      }
    });
    effect(() => {
      const economy = this.economy.snapshot();
      const stats = this.auth.stats();
      if (!economy || !this.editable()) return;
      this.gardenState.update((state) => ({
        ...state,
        xp: economy.wallet.xp,
        focusMinutes: stats.totalMinutes,
        sessionsCompleted: stats.totalSessions,
        inventory: this.toLocalInventory(economy),
      }));
    });
    effect(() => {
      const id = this.requestedAnimalId();
      const animal = this.economy.snapshot()?.animals?.find(candidate => candidate.id === id);
      if (!id) this.preselectedAnimalId = 0;
      if (animal && id !== this.preselectedAnimalId && this.canEditAnimal(animal)) {
        this.preselectedAnimalId = id;
        this.chooseAnimal(animal, 'place');
      }
    });
    effect(() => {
      const itemId = this.requestedItemId();
      const economy = this.economy.snapshot();
      if (!itemId) this.preselectedItem = null;
      if (!itemId || itemId === this.preselectedItem || !economy || !this.editable()) return;
      const definition = PLANT_CATALOG.find((item) => item.id === itemId);
      const owned = economy.inventory.find((entry) => entry.itemId === itemId)?.quantity ?? 0;
      if (definition && owned > 0) {
        this.preselectedItem = itemId;
        this.catalogTab.set(definition.category);
        this.selectedSeedId.set(definition.id);
        this.toolMode.set('PLANT');
        this.showToast(`Selected ${definition.name} — click any empty green grass tile to plant`);
      }
    });
  }

  private resolveTarget(params: ParamMap): GardenTarget | null {
    if (params.has('shared') && params.has('visit')) return null;
    const kind = params.has('visit') ? 'visit' : params.has('shared') ? 'shared' : null;
    if (!kind) {
      const maps = params.getAll('map');
      return !maps.length || (maps.length === 1 && maps[0] === 'personal-v1') ? { kind: 'personal' } : null;
    }
    if (params.has('map')) return null;
    if (params.getAll(kind).length !== 1) return null;
    const value = params.get(kind) ?? '';
    const id = Number(value);
    return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? { kind, id } : null;
  }

  protected async refreshGarden(target = this.gardenTarget()): Promise<void> {
    if (!target) {
      this.gardenError.set('Invalid garden link.');
      return;
    }
    if (!this.auth.isAuthenticated()) {
      if (!this.auth.restoringSession()) {
        this.gardenError.set('Sign in to load and save this garden.');
      }
      return;
    }

    const generation = ++this.loadGeneration;
    this.loadingGarden.set(true);
    this.gardenError.set('');
    try {
      const snapshot = await this.dataApi.getGarden(target);
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return;
      const darkAtLoad = this.theme.resolved() === 'dark';
      const [backgroundPath] = await Promise.all([
        this.background.path(snapshot.communityCampus, darkAtLoad),
        this.preloadBackground(this.background.dayPath(snapshot.communityCampus)),
      ]);
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return;
      this.backgroundPath.set((this.theme.resolved() === 'dark') === darkAtLoad
        ? backgroundPath : this.background.dayPath(snapshot.communityCampus));
      this.applyGardenSnapshot(snapshot);
      if (target.kind === 'visit' || !snapshot.canEdit || !snapshot.role) return;
      await this.economy.refresh();
      if (generation !== this.loadGeneration) return;
      if (this.economy.error()) this.gardenError.set(this.economy.error());
    } catch (error) {
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return;
      this.gardenSnapshot.set(null);
      this.gardenState.set({ ...createInitialGardenState(), inventory: {} });
      this.clearSelection();
      this.gardenError.set(error instanceof Error ? error.message : 'Could not load the garden.');
    } finally {
      if (generation === this.loadGeneration) this.loadingGarden.set(false);
    }
  }

  private toLocalInventory(economy: EconomySnapshot): Partial<Record<PlantId, number>> {
    const inventory: Partial<Record<PlantId, number>> = {};
    for (const entry of economy.inventory) {
      const definition = PLANT_CATALOG.find((item) => item.id === entry.itemId);
      if (definition) inventory[definition.id] = entry.quantity;
    }
    return inventory;
  }

  protected readonly animalMode = signal<'inventory' | 'inspect' | 'place' | null>(null);
  protected readonly selectedAnimal = signal<Animal | null>(null);
  protected readonly animalPreview = signal<IsoTile | null>(null);

  protected canEditAnimal(animal: Animal): boolean {
    return this.editable() && animal.ownerId === this.auth.currentUser()?.id &&
      (animal.gardenId === null || animal.gardenId === this.gardenSnapshot()?.id);
  }

  protected chooseAnimal(animal: Animal | null, mode: 'inventory' | 'inspect' | 'place'): void {
    if (this.savingGarden() || (mode !== 'inspect' && !this.editable())) return;
    if (mode === 'place' && (!animal || !this.canEditAnimal(animal))) return;
    this.clearSelection();
    this.selectedAnimal.set(animal);
    this.animalMode.set(mode);
  }

  protected async saveAnimal(action: 'position' | 'rename' | 'return', name = ''): Promise<void> {
    const animal = this.selectedAnimal();
    const garden = this.gardenSnapshot();
    const tile = this.animalPreview();
    if (!animal || !garden || !this.canEditAnimal(animal)) return;
    if (action === 'position' && (!tile?.canPlant || this.animalMode() !== 'place')) return;
    if (action !== 'position' && (this.animalMode() !== 'inspect' || animal.gardenId !== garden.id)) return;
    if (action === 'rename' && !name.trim()) {
      this.showToast('Enter an animal name.');
      return;
    }
    const saved = await this.mutateGarden(() => {
      if (action === 'rename') return this.dataApi.renameAnimal(animal.id, name.trim(), garden);
      if (action === 'return') return this.dataApi.returnAnimal(animal.id, garden);
      return this.dataApi.positionAnimal(animal, garden, tile!.row, tile!.col);
    });
    if (saved) {
      this.clearSelection();
      this.showToast(action === 'return' ? 'Returned to inventory' : action === 'rename' ? 'Name saved' :
        animal.gardenId === null ? 'Animal placed' : 'Animal moved');
    }
  }

  protected clearSelection(): void {
    this.animalMode.set(null);
    this.selectedAnimal.set(null);
    this.animalPreview.set(null);
    this.selectedTile.set(null);
    this.selectedSeedId.set(null);
    this.selectedObjectId.set(null);
    this.movingObject.set(null);
    this.confirmRemoveId.set(null);
    this.toolMode.set('SELECT');
    this.settingsOpen.set(false);
  }

  private preloadBackground(path: string): Promise<void> {
    const cached = this.backgrounds.get(path);
    if (cached) return cached;
    const image = new Image();
    image.src = path;
    const ready = image.decode().catch(() => {
      this.backgrounds.delete(path);
      throw new Error('The garden background could not load. Please try again.');
    });
    this.backgrounds.set(path, ready);
    return ready;
  }

  private applyGardenSnapshot(snapshot: GardenSnapshot): void {
    const target = this.gardenTarget();
    const expectedMap = target?.kind === 'shared'
      ? (snapshot.communityCampus ? 'youcode-v1' : 'shared-nature-v1') : 'personal-v1';
    const size = snapshot.communityCampus ? 80 : 44;
    if (!target || snapshot.mapKey !== expectedMap ||
        (snapshot.communityCampus && target.kind !== 'shared') ||
        snapshot.rows !== size || snapshot.cols !== size || snapshot.terrain?.length !== size ||
        snapshot.terrain.some(row => row.length !== size) ||
        (target.kind !== 'personal' && snapshot.id !== target.id) ||
        (this.gardenSnapshot() && snapshot.id !== this.gardenSnapshot()?.id)) {
      throw new Error('The server returned a different garden. Please try again.');
    }
    const plantedObjects: PlantedObject[] = snapshot.objects.map((object) => {
      const definition = PLANT_CATALOG.find(
        (item) => item.id === object.assetId || item.id === object.itemId,
      );
      if (!definition) {
        throw new Error(`Unknown garden item received from the server: ${object.itemId}.`);
      }
      if (object.footprint !== 1 && object.footprint !== 2) {
        throw new Error(`Invalid footprint received for ${object.itemId}.`);
      }
      return {
        id: String(object.id),
        plantId: definition.id,
        row: object.gridRow,
        col: object.gridCol,
        footprint: object.footprint,
        plantedAt: object.placedAt,
        contributorId: object.contributorId,
        contributorName: object.contributorName,
      };
    });

    this.gardenSnapshot.set(snapshot);
    this.gardenState.update((state) => ({
      ...state,
      plantedObjects,
      lastSavedAt: new Date().toISOString(),
    }));
  }

  private async moveGardenObject(obj: PlantedObject, tile: IsoTile): Promise<boolean> {
    if (!this.canMoveObject(obj)) return false;
    const objectId = Number(obj.id);
    if (!Number.isSafeInteger(objectId) || objectId <= 0) {
      this.gardenError.set('This garden item has an invalid server ID. Reload the garden and try again.');
      return false;
    }
    return this.mutateGarden((target, revision) =>
      this.dataApi.moveGardenItem(
        target,
        objectId,
        tile.row,
        tile.col,
        revision,
      ),
    );
  }

  private async mutateGarden(action: (target: EditableGarden, revision: number) => Promise<GardenSnapshot>): Promise<boolean> {
    const target = this.gardenTarget();
    const current = this.gardenSnapshot();
    if (!this.editable() || !target || target.kind === 'visit' || !current || this.savingGarden()) return false;
    const generation = this.loadGeneration;
    this.savingGarden.set(true);
    this.gardenError.set('');
    try {
      const snapshot = await action(target, current.revision);
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return false;
      this.applyGardenSnapshot(snapshot);
      this.movingObject.set(null);
      if (this.toolMode() === 'MOVE') this.toolMode.set('SELECT');
      await this.economy.refresh();
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return false;
      if (this.economy.error()) this.gardenError.set(this.economy.error());
      return true;
    } catch (error) {
      if (generation !== this.loadGeneration || target !== this.gardenTarget()) return false;
      const message = error instanceof Error ? error.message : 'Could not save this garden change.';
      this.clearSelection();
      this.showToast(message);
      await this.refreshGarden();
      return false;
    } finally {
      if (target === this.gardenTarget()) this.savingGarden.set(false);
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
        const anchor = gridToScreen(obj.row + offset, obj.col + offset, this.worldBasis());
        return {
          obj,
          anchor,
          spriteWidth: this.spriteWidth(def.footprint),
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
        .filter((c) => c.row >= 0 && c.row < this.gridRows() && c.col >= 0 && c.col < this.gridCols())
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
        .filter((c) => c.row >= 0 && c.row < this.gridRows() && c.col >= 0 && c.col < this.gridCols())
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
      anchor: gridToScreen(tile.row + offset, tile.col + offset, this.worldBasis()),
      spriteWidth: this.spriteWidth(def.footprint),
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
    const pt = gridToScreen(obj.row, obj.col, this.worldBasis());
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
    const hovered = this.hoveredTile();
    if (hovered?.occupied && hovered.plantedObjectId) {
      const obj = this.gardenState().plantedObjects.find((o) => o.id === hovered.plantedObjectId);
      if (obj) {
        return obj.contributorName
          ? `${this.plantName(obj.plantId)} · Planted by ${obj.contributorName}`
          : this.plantName(obj.plantId);
      }
    }
    return '';
  });

  protected diamondPoints(row: number, col: number): string {
    return getTileDiamond(row, col, this.worldBasis())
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

  protected canMoveObject(object: PlantedObject): boolean {
    return this.editable() && (object.contributorId === this.auth.currentUser()?.id ||
      (this.isSharedGarden() && (this.gardenSnapshot()?.role === 'OWNER' || this.gardenSnapshot()?.role === 'ADMIN')));
  }

  protected canRemoveObject(object: PlantedObject): boolean {
    return this.editable() && object.contributorId === this.auth.currentUser()?.id;
  }

  protected readonly animalWidth = computed(() => this.spriteWidth(1) * 1.35);

  protected spriteWidth(footprint: 1 | 2): number {
    if (this.isYouCode()) return footprint === 2 ? 62 : 32;
    return footprint === 2 ? 84 : 44;
  }

  protected fitCameraToViewport(): void {
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    const scale = Math.max(vw / WORLD_WIDTH, vh / WORLD_HEIGHT);
    this.zoom.set(scale);
    this.panX.set((vw - WORLD_WIDTH * scale) / 2);
    this.panY.set((vh - WORLD_HEIGHT * scale) / 2);
  }

  protected stepZoom(delta: number): void {
    const vp = this.viewportRef()?.nativeElement;
    const cx = vp ? vp.clientWidth / 2 : WORLD_WIDTH / 2;
    const cy = vp ? vp.clientHeight / 2 : WORLD_HEIGHT / 2;
    this.zoomAround(cx, cy, delta);
  }

  private zoomAround(viewX: number, viewY: number, delta: number): void {
    const oldZoom = this.zoom();
    const vp = this.viewportRef()?.nativeElement;
    const cover = vp
      ? Math.max(vp.clientWidth / WORLD_WIDTH, vp.clientHeight / WORLD_HEIGHT)
      : 0.45;
    const newZoom = Math.max(cover, Math.min(Math.max(2.6, cover * 2), oldZoom + delta));
    if (newZoom === oldZoom) return;
    const worldX = (viewX - this.panX()) / oldZoom;
    const worldY = (viewY - this.panY()) / oldZoom;
    this.zoom.set(newZoom);
    this.panTo(viewX - worldX * newZoom, viewY - worldY * newZoom);
  }

  private panTo(x: number, y: number): void {
    const vp = this.viewportRef()?.nativeElement;
    if (vp) {
      x = Math.min(0, Math.max(vp.clientWidth - WORLD_WIDTH * this.zoom(), x));
      y = Math.min(0, Math.max(vp.clientHeight - WORLD_HEIGHT * this.zoom(), y));
    }
    this.panX.set(x);
    this.panY.set(y);
  }

  private clientToTile(clientX: number, clientY: number): IsoTile | null {
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return null;
    const rect = vp.getBoundingClientRect();
    const worldX = (clientX - rect.left - this.panX()) / this.zoom();
    const worldY = (clientY - rect.top - this.panY()) / this.zoom();
    const cont = screenToGrid(worldX, worldY, this.worldBasis());
    const row = Math.round(cont.row);
    const col = Math.round(cont.col);
    if (row < 0 || row >= this.gridRows() || col < 0 || col >= this.gridCols()) return null;
    const tile = this.tiles()[row * this.gridCols() + col];
    return !tile.available && !tile.occupied ? null : tile;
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
      this.panTo(this.panOriginX + event.clientX - this.panStartX, this.panOriginY + event.clientY - this.panStartY);
      return;
    }

    const tile = this.clientToTile(event.clientX, event.clientY);
    this.hoveredTile.set(tile);
  }

  protected async onViewportPointerUp(event: PointerEvent): Promise<void> {
    const wasPanning = this.isPanning() || this.pointerMovedDist > 6;
    this.isPanning.set(false);
    if (wasPanning || event.button === 2 || this.savingGarden()) return;
    if (!this.auth.isAuthenticated()) {
      this.showToast('Sign in to plant, move, or remove garden items');
      return;
    }
    if (!this.gardenSnapshot()) {
      this.showToast('Your garden is still loading. Please try again.');
      return;
    }

    const tile = this.clientToTile(event.clientX, event.clientY);
    if (!tile) {
      this.closeContextualMenu();
      this.selectedObjectId.set(null);
      return;
    }

    this.settingsOpen.set(false);

    if (this.animalMode() === 'place') {
      this.animalPreview.set(null);
      if (this.editable() && tile.canPlant) this.animalPreview.set(tile);
      else this.showToast('Choose an empty grass tile.');
      return;
    }
    if (tile.animalId !== undefined) {
      const animal = this.animals().find(a => a.id === tile.animalId);
      if (animal) this.chooseAnimal(animal, 'inspect');
      return;
    }
    if (this.animalMode()) this.clearSelection();

    // Moving an existing plant to a new grass tile
    const moving = this.movingObject();
    if (moving && this.editable()) {
      const check = checkFootprintPlacement(tile.row, tile.col, moving.footprint, this.tiles(), moving.id);
      if (!check.valid) {
        this.showToast(check.reason);
        return;
      }
      if (!await this.moveGardenObject(moving, tile)) return;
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
        if (!this.canMoveObject(obj)) {
          this.showToast('Only the contributor or a garden admin can move this item.');
          return;
        }
        this.startMovingObject(obj);
      } else if (this.toolMode() === 'REMOVE') {
        this.selectedObjectId.set(obj.id);
        if (this.canRemoveObject(obj)) {
          this.confirmRemoveId.set(obj.id);
        } else {
          this.confirmRemoveId.set(null);
          this.showToast(`Only ${obj.contributorName || 'the person who planted this'} can remove this item.`);
        }
      } else {
        this.selectedObjectId.set(obj.id);
        this.confirmRemoveId.set(null);
      }
      return;
    }

    if (!this.editable()) {
      this.selectedObjectId.set(null);
      return;
    }

    // Clicked an empty non-grass tile (building, path, sign monument)
    if (tile.terrain !== 'GRASS') {
      this.closeContextualMenu();
      this.selectedObjectId.set(null);
      this.showToast(
        tile.terrain === 'BUILDING'
          ? 'Cannot plant on a building'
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
        await this.plantOnTile(tile, seedId);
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
    const target = event.target;
    const isEditable =
      target instanceof HTMLElement &&
      (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

    if (event.key === 'Escape') {
      this.clearSelection();
      return;
    }

    if (isEditable) return;

    if (event.code === 'Space' && !this.spaceHeld()) {
      this.spaceHeld.set(true);
    } else if (this.editable() && (event.key === 'Delete' || event.key === 'Backspace')) {
      const selected = this.selectedObject();
      if (selected && this.canRemoveObject(selected)) {
        this.confirmRemoveId.set(selected.id);
      } else if (selected) {
        this.showToast(`Only ${selected.contributorName || 'the person who planted this'} can remove this item.`);
      }
    }
  }

  protected onKeyUp(event: KeyboardEvent): void {
    if (event.code === 'Space') {
      this.spaceHeld.set(false);
      this.isPanning.set(false);
    }
  }

  protected toggleSettings(): void {
    if (this.editable()) this.settingsOpen.update(open => !open);
  }

  protected setToolMode(mode: GardenToolMode): void {
    if (mode !== 'SELECT' && !this.editable()) return;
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
    if (!this.editable()) return;
    this.catalogTab.set(tab);
    this.settingsOpen.set(false);
    // Open contextual menu near center grass if no tile is selected yet
    if (!this.selectedTile()) {
      const vp = this.viewportRef()?.nativeElement;
      const sampleGrass = this.tiles().find((tile) => {
        if (!tile.canPlant || !vp) return false;
        const x = tile.screenX * this.zoom() + this.panX();
        const y = tile.screenY * this.zoom() + this.panY();
        return x > 0 && x < vp.clientWidth && y > 0 && y < vp.clientHeight;
      }) ?? this.tiles().find(tile => tile.canPlant) ?? null;
      if (sampleGrass) {
        this.selectedTile.set(sampleGrass);
      }
    }
  }

  protected onSelectSeedFromMenu(item: PlantDefinition): void {
    if (!this.editable()) return;
    const qty = this.gardenState().inventory[item.id] ?? 0;
    if (qty <= 0) return;
    this.selectedSeedId.set(item.id);
    this.toolMode.set('PLANT');
  }

  protected confirmPlantOnSelectedTile(): void {
    if (!this.editable()) return;
    const tile = this.selectedTile();
    const seedId = this.selectedSeedId();
    if (!tile || !seedId) return;
    void this.plantOnTile(tile, seedId);
  }

  private async plantOnTile(tile: IsoTile, plantId: PlantId): Promise<void> {
    if (!this.editable()) return;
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

    const saved = await this.mutateGarden((target, revision) =>
      this.dataApi.placeGardenItem(target, plantId, tile.row, tile.col, revision),
    );
    if (!saved) return;
    const newObj = this.gardenState().plantedObjects.find(
      (object) => object.row === tile.row && object.col === tile.col && object.plantId === plantId,
    );
    if (newObj) this.triggerPop(newObj.id);
    if ((this.gardenState().inventory[plantId] ?? 0) <= 0) this.selectedSeedId.set(null);
    this.selectedTile.set(null);
    this.showToast(`Planted ${def.name}! Saved to your garden.`);
  }

  protected startMovingObject(obj: PlantedObject): void {
    if (!this.canMoveObject(obj)) return;
    this.selectedObjectId.set(null);
    this.confirmRemoveId.set(null);
    this.closeContextualMenu();
    this.movingObject.set(obj);
    this.toolMode.set('MOVE');
    this.showToast(`Click an empty green grass tile to move ${this.plantName(obj.plantId)}`);
  }

  protected async executeRemove(obj: PlantedObject): Promise<void> {
    if (!this.canRemoveObject(obj)) return;
    const removed = await this.mutateGarden((target, revision) =>
      this.dataApi.removeGardenItem(target, Number(obj.id), revision),
    );
    if (!removed) return;
    this.selectedObjectId.set(null);
    this.confirmRemoveId.set(null);
    this.showToast(`Returned ${this.plantName(obj.plantId)} to your inventory`);
  }

  protected closeContextualMenu(): void {
    this.selectedTile.set(null);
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
    if (this.fitTimer !== null) window.clearTimeout(this.fitTimer);
    this.fitTimer = window.setTimeout(() => this.fitCameraToViewport(), 80);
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
