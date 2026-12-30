import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BloomtimeDataService, type PersonalGardenSummary, type SharedGardenSummary } from '../core/bloomtime-data.service';
import { IsoPlantSvg } from '../components/iso/iso-plant-svg';
import {
  PLANT_CATALOG, gridToScreen, PERSONAL_GARDEN_IMAGE_PATH, PERSONAL_ISO_BASIS, WORLD_HEIGHT, WORLD_WIDTH, type PlantId,
} from '../core/isometric-world';
import { GardenStore } from '../core/garden.store';

interface GardenPreview {
  id: number;
  plantId: PlantId;
  x: number;
  y: number;
  width: number;
}

@Component({
  selector: 'app-shared-gardens-page',
  imports: [FormsModule, RouterLink, IsoPlantSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl px-6 py-10 text-bloom-ink">
      <h1 class="font-display text-4xl font-semibold">Discover gardens</h1>

      @if (!auth.isAuthenticated()) {
        <p class="mt-6 rounded-xl bg-bloom-parchment p-4 text-sm">
          Sign in to visit personal gardens or join a community garden.
          <a routerLink="/auth" [queryParams]="{ returnTo }" class="font-semibold underline">Sign in</a>
        </p>
      } @else {
        @if (error()) {
          <p role="alert" class="mt-5 text-sm text-bloom-danger">{{ error() }}</p>
        }
        <div class="mt-7 flex items-center justify-between gap-4">
          <h2 class="font-display text-2xl font-semibold">Personal gardens</h2>
          <button type="button" (click)="refreshPersonal()" [disabled]="personalLoading()" class="text-sm underline">Refresh</button>
        </div>
        @if (personalError()) {
          <p role="alert" class="mt-3 text-sm text-bloom-danger">{{ personalError() }}</p>
        } @else if (personalLoading()) {
          <p role="status" class="mt-3 text-sm">Loading personal gardens…</p>
        } @else if (!personalGardens().length) {
          <p class="mt-3 text-sm">No personal gardens available.</p>
        }
        <ul class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (garden of visibleGardens(); track garden.id) {
            <li class="storybook-panel rounded-2xl p-4">
              <div class="relative aspect-[1376/768] overflow-hidden rounded-xl bg-bloom-meadow-tint" aria-hidden="true">
                <img [src]="personalImagePath" alt="" class="absolute inset-0 h-full w-full" loading="lazy" />
                @for (plant of previews().get(garden.id) ?? []; track plant.id) {
                  <app-iso-plant-svg class="absolute -translate-x-1/2 -translate-y-[92%] aspect-[80/96]"
                    [plantId]="plant.plantId" [style.width.%]="plant.width"
                    [style.left.%]="plant.x" [style.top.%]="plant.y" />
                }
              </div>
              <div class="mt-3 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <h3 class="font-display break-words text-lg font-semibold">{{ garden.ownerName }}</h3>
                  <p class="text-xs text-bloom-ink-soft">
                    @if (previews().get(garden.id); as plants) {
                      {{ plants.length }} planted
                    } @else {
                      {{ previews().has(garden.id) ? 'Preview unavailable' : 'Loading preview…' }}
                    }
                  </p>
                </div>
                <a routerLink="/garden" [queryParams]="{ visit: garden.id }"
                  [attr.aria-label]="'Visit ' + garden.ownerName + '’s garden'"
                  class="storybook-btn-primary shrink-0 rounded-full px-4 py-2 text-sm">Visit Garden</a>
              </div>
            </li>
          }
        </ul>
        @if (personalGardens().length > pageSize) {
          <div class="mt-4 flex items-center justify-end gap-4 text-sm">
            <button type="button" [disabled]="page() === 0" (click)="loadPage(page() - 1)" class="underline disabled:opacity-40">Previous</button>
            <button type="button" [disabled]="(page() + 1) * pageSize >= personalGardens().length"
              (click)="loadPage(page() + 1)" class="underline disabled:opacity-40">Next</button>
          </div>
        }

        <h2 class="mt-10 font-display text-2xl font-semibold">Shared gardens</h2>
        <div class="mt-4 grid gap-6 lg:grid-cols-2">
          <form (ngSubmit)="createGarden()" class="storybook-panel rounded-2xl p-5">
            <h2 class="font-display text-xl font-semibold">Create a garden</h2>
            <label class="mt-4 block text-sm font-medium" for="shared-name">Garden name</label>
            <input id="shared-name" name="name" [(ngModel)]="name" maxlength="80" required
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2" />
            <label class="mt-3 block text-sm font-medium" for="shared-description">Description</label>
            <textarea id="shared-description" name="description" [(ngModel)]="description" maxlength="300" required
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2"></textarea>
            <label class="mt-3 block text-sm font-medium" for="shared-visibility">Visibility</label>
            <select id="shared-visibility" name="visibility" [(ngModel)]="visibility"
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2">
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Invitation only</option>
            </select>
            <button type="submit" [disabled]="busy()" class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-60">
              Create shared garden
            </button>
          </form>

          <form (ngSubmit)="redeemInvitation()" class="storybook-panel rounded-2xl p-5">
            <h2 class="font-display text-xl font-semibold">Join with an invitation</h2>
            <label class="mt-4 block text-sm font-medium" for="invitation-code">Invitation code</label>
            <input id="invitation-code" name="invitationCode" [(ngModel)]="invitationCode" required
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2" />
            <button type="submit" [disabled]="busy()" class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-60">
              Redeem invitation
            </button>
          </form>
        </div>

        <div class="mt-10 flex items-center justify-between gap-4">
          <h2 class="font-display text-xl font-semibold">Community gardens</h2>
          <button type="button" (click)="refresh()" class="text-sm underline">Refresh</button>
        </div>
        @if (loading()) {
          <p role="status" class="mt-4">Loading gardens…</p>
        } @else if (gardens().length === 0) {
          <p class="mt-4 text-sm text-bloom-ink-soft">No public or joined gardens are available yet.</p>
        } @else {
          <ul class="mt-4 grid gap-4 sm:grid-cols-2">
            @for (garden of gardens(); track garden.id) {
              <li class="storybook-panel rounded-2xl p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h3 class="font-display text-xl font-semibold">{{ garden.name }}</h3>
                    <p class="mt-1 text-sm text-bloom-ink-soft">{{ garden.description }}</p>
                    <p class="mt-2 text-xs">{{ garden.visibility === 'PUBLIC' ? 'Public' : 'Invitation only' }}</p>
                  </div>
                  @if (garden.role) {
                    <a [routerLink]="['/shared-gardens', garden.id]" class="text-sm font-semibold underline">Manage</a>
                  }
                </div>
                @if (garden.role) {
                  <a [routerLink]="['/garden']" [queryParams]="{ shared: garden.id }"
                    class="mt-4 inline-block text-sm underline">Open garden</a>
                } @else {
                  <a [routerLink]="['/garden']" [queryParams]="{ shared: garden.id }"
                    class="mr-4 mt-4 inline-block text-sm underline">Visit garden</a>
                  <button type="button" (click)="join(garden)" [disabled]="busy() || garden.visibility !== 'PUBLIC'"
                    class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-50">
                    Join garden
                  </button>
                }
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class SharedGardensPage {
  protected readonly personalImagePath = PERSONAL_GARDEN_IMAGE_PATH;
  private readonly api = inject(BloomtimeDataService);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(GardenStore);
  protected readonly gardens = signal<SharedGardenSummary[]>([]);
  protected readonly personalGardens = signal<PersonalGardenSummary[]>([]);
  protected readonly personalLoading = signal(false);
  protected readonly personalError = signal('');
  protected readonly pageSize = 6;
  protected readonly page = signal(0);
  protected readonly previews = signal(new Map<number, GardenPreview[] | null>());
  private personalGeneration = 0;
  private readonly pendingPreviews = new Set<number>();
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly returnTo: string;
  protected name = '';
  protected description = '';
  protected visibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC';
  protected invitationCode = '';

  constructor() {
    const invite = this.route.snapshot.queryParamMap.get('invite');
    this.invitationCode = invite ?? '';
    this.returnTo = invite
      ? `/shared-gardens?invite=${encodeURIComponent(invite)}`
      : '/shared-gardens';
    effect(() => {
      if (this.auth.restoringSession()) return;
      this.gardens.set([]);
      this.loading.set(false);
      this.error.set('');
      this.personalGeneration++;
      this.personalLoading.set(false);
      this.personalError.set('');
      this.personalGardens.set([]);
      this.previews.set(new Map());
      this.pendingPreviews.clear();
      if (this.auth.currentUser()) {
        void this.refresh();
        void this.refreshPersonal();
      }
    });
  }

  protected visibleGardens(): PersonalGardenSummary[] {
    const start = this.page() * this.pageSize;
    return this.personalGardens().slice(start, start + this.pageSize);
  }

  protected async refreshPersonal(): Promise<void> {
    const generation = ++this.personalGeneration;
    this.personalLoading.set(true);
    this.personalError.set('');
    this.personalGardens.set([]);
    this.previews.set(new Map());
    this.pendingPreviews.clear();
    try {
      const gardens = await this.api.discoverPersonalGardens();
      if (generation !== this.personalGeneration || !this.auth.isAuthenticated()) return;
      this.personalGardens.set(gardens);
      this.loadPage(0);
    } catch (error) {
      if (generation === this.personalGeneration) {
        this.personalError.set(error instanceof Error ? error.message : 'Could not load personal gardens.');
      }
    } finally {
      if (generation === this.personalGeneration) this.personalLoading.set(false);
    }
  }

  protected loadPage(page: number): void {
    this.page.set(page);
    const generation = this.personalGeneration;
    for (const garden of this.visibleGardens()) {
      if (!this.previews().has(garden.id) && !this.pendingPreviews.has(garden.id)) {
        this.pendingPreviews.add(garden.id);
        void this.loadPreview(garden.id, generation);
      }
    }
  }

  private async loadPreview(id: number, generation: number): Promise<void> {
    let plants: GardenPreview[] | null = null;
    try {
      const snapshot = await this.api.getGarden({ kind: 'visit', id });
      if (snapshot.id !== id || snapshot.mapKey !== 'personal-v1') throw new Error('Unexpected garden.');
      plants = [...snapshot.objects]
        .sort((a, b) => a.gridRow + a.gridCol - b.gridRow - b.gridCol)
        .map((object) => {
          const plant = PLANT_CATALOG.find(entry => entry.id === object.assetId || entry.id === object.itemId);
          if (!plant) throw new Error('Unknown garden object.');
          const offset = (object.footprint - 1) / 2;
          const point = gridToScreen(object.gridRow + offset, object.gridCol + offset, PERSONAL_ISO_BASIS);
          return {
            id: object.id, plantId: plant.id,
            x: point.x * 100 / WORLD_WIDTH,
            y: point.y * 100 / WORLD_HEIGHT,
            width: object.width * 100 / WORLD_WIDTH,
          };
        });
    } catch {
      // A failed preview must not prevent visiting the other gardens.
    }
    if (generation === this.personalGeneration) {
      this.pendingPreviews.delete(id);
      this.previews.update((current) => new Map(current).set(id, plants));
    }
  }

  protected async refresh(): Promise<void> {
    const user = this.auth.currentUser();
    this.error.set('');
    this.loading.set(true);
    try {
      const gardens = await this.api.discoverGardens();
      if (this.auth.currentUser() === user) this.gardens.set(gardens);
    } catch (error) {
      if (this.auth.currentUser() === user) {
        this.error.set(error instanceof Error ? error.message : 'Could not load shared gardens.');
      }
    } finally {
      if (this.auth.currentUser() === user) this.loading.set(false);
    }
  }

  protected async createGarden(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const created = await this.api.createGarden({
        name: this.name.trim(),
        description: this.description.trim(),
        visibility: this.visibility,
      });
      this.name = '';
      this.description = '';
      this.gardens.update((list) => [created, ...list.filter((garden) => garden.id !== created.id)]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not create the shared garden.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async join(garden: SharedGardenSummary): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const joined = await this.api.joinGarden(garden.id);
      this.gardens.update((list) => list.map((item) => item.id === joined.id ? joined : item));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not join this garden.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async redeemInvitation(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      let code = this.invitationCode.trim();
      if (code.startsWith('http://') || code.startsWith('https://')) {
        try {
          code = new URL(code).searchParams.get('invite') ?? '';
        } catch {
          code = '';
        }
      }
      if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(code)) {
        throw new Error('Enter a valid garden invitation link or code.');
      }
      const joined = await this.api.redeemInvitation(code);
      this.invitationCode = '';
      this.gardens.update((list) => [joined, ...list.filter((garden) => garden.id !== joined.id)]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not redeem the invitation.');
    } finally {
      this.busy.set(false);
    }
  }
}
