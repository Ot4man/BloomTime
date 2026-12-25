import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { IsoPlantSvg } from '../components/iso/iso-plant-svg';
import { EconomyStore, type MarketplaceCategory } from '../core/economy.store';
import type { MarketplaceItem } from '../core/bloomtime-data.service';
import { GardenStore } from '../core/garden.store';
import { PLANT_CATALOG, type PlantId } from '../core/isometric-world';

const CATEGORIES: { id: MarketplaceCategory; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'FLOWER', label: 'Flowers' },
  { id: 'TREE', label: 'Trees' },
  { id: 'DECORATION', label: 'Decorations' },
];

@Component({
  selector: 'app-marketplace-page',
  imports: [RouterLink, MatIconModule, IsoPlantSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-6xl px-6 py-10 text-[#35452E]">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-semibold">
            {{ inventoryOnly() ? 'My Inventory' : 'Garden Marketplace' }}
          </h1>
          <a
            [routerLink]="inventoryOnly() ? '/marketplace' : '/inventory'"
            class="mt-3 inline-block text-sm text-[#49634D] underline"
          >
            {{ inventoryOnly() ? 'Browse marketplace' : 'View my inventory' }}
          </a>
        </div>
        @if (economy.snapshot(); as snapshot) {
          <div class="storybook-panel flex gap-5 rounded-xl px-4 py-3 font-medium">
            <span>{{ snapshot.wallet.xp }} XP</span>
            <span>{{ snapshot.wallet.coins }} Bloom Coins</span>
          </div>
        }
      </div>

      @if (!auth.isAuthenticated()) {
        <p class="mt-6 rounded-xl bg-[#F4E7CA] p-4 text-sm">
          Sign in to view your account balance and garden items.
          <a routerLink="/auth" class="font-semibold underline">Sign in</a>
        </p>
      } @else {
        @if (economy.error()) {
          <p role="alert" class="mt-4 text-sm text-[#7B2E43]">
            {{ economy.error() }}
            <button type="button" (click)="refresh()" class="ml-2 underline">Retry</button>
          </p>
        }
        @if (economy.notice()) {
          <p role="status" class="mt-4 text-sm text-[#49634D]">{{ economy.notice() }}</p>
        }
        @if (economy.loading() && !economy.snapshot()) {
          <p role="status" class="mt-6">Loading your garden items…</p>
        } @else if (economy.snapshot(); as snapshot) {
          <div class="my-6 flex flex-wrap gap-2" aria-label="Item categories">
            @for (category of categories; track category.id) {
              <button
                type="button"
                [attr.aria-pressed]="selectedCategory() === category.id"
                (click)="selectedCategory.set(category.id)"
                class="rounded-full px-4 py-2 text-sm"
                [class.bg-[#49634D]]="selectedCategory() === category.id"
                [class.text-white]="selectedCategory() === category.id"
                [class.bg-[#E7DECB]]="selectedCategory() !== category.id"
              >
                {{ category.label }}
              </button>
            }
          </div>
          @if (items().length === 0) {
            <p>{{ inventoryOnly() ? 'Your inventory has no items in this category.' : 'No items are available in this category.' }}</p>
          }
          <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (item of items(); track item.id) {
              <li class="storybook-panel flex flex-col rounded-2xl p-4">
                <div class="flex items-start gap-4">
                  <div
                    class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#35452E]/14 bg-[#FFFDF8] p-1.5"
                    [class.opacity-60]="!inventoryOnly() && !economy.hasPendingKey(item.id) && snapshot.wallet.xp < item.unlockXp"
                  >
                    @if (resolvePlantId(item); as plantId) {
                      <app-iso-plant-svg [plantId]="plantId" [sway]="false" sizeClass="h-full w-full" />
                    } @else {
                      <mat-icon class="!h-8 !w-8 !text-[32px] text-[#718F43]">eco</mat-icon>
                    }
                  </div>
                  <div class="min-w-0">
                    <h2 class="font-display text-xl font-semibold">{{ item.name }}</h2>
                    <p class="mt-1 text-sm text-[#58695B]">{{ item.description }}</p>
                    <p class="mt-2 text-xs">
                      {{ item.footprint }} × {{ item.footprint }} tiles · {{ economy.ownedCount(item.id) }} owned
                    </p>
                  </div>
                </div>
                @if (inventoryOnly()) {
                  <a
                    [routerLink]="['/garden']"
                    [queryParams]="{ item: item.id }"
                    class="mt-3 self-start text-sm text-[#49634D] underline"
                  >
                    Place in my garden
                  </a>
                } @else {
                  <div class="mt-auto pt-4">
                    @if (!economy.hasPendingKey(item.id) && snapshot.wallet.xp < item.unlockXp) {
                      <p class="mb-2 text-sm">Unlocks at {{ item.unlockXp }} XP</p>
                    } @else if (!economy.hasPendingKey(item.id) && snapshot.wallet.coins < item.coinPrice) {
                      <p class="mb-2 text-sm">Not enough Bloom Coins</p>
                    }
                    <button
                      type="button"
                      (click)="buy(item)"
                      [disabled]="economy.pendingItemId() !== null || (!economy.hasPendingKey(item.id) && (economy.error() !== '' || snapshot.wallet.xp < item.unlockXp || snapshot.wallet.coins < item.coinPrice))"
                      class="storybook-btn-primary w-full rounded-full px-4 py-2 text-sm disabled:opacity-60"
                    >
                      @if (economy.pendingItemId() === item.id) {
                        Purchasing…
                      } @else if (economy.hasPendingKey(item.id)) {
                        Retry purchase
                      } @else {
                        Buy for {{ item.coinPrice }} Bloom Coins
                      }
                    </button>
                  </div>
                }
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class MarketplacePage {
  protected readonly economy = inject(EconomyStore);
  protected readonly auth = inject(GardenStore);
  private readonly route = inject(ActivatedRoute);
  protected readonly categories = CATEGORIES;
  protected readonly inventoryOnly = toSignal(
    this.route.data.pipe(map((data) => data['inventoryOnly'] === true)),
    { initialValue: this.route.snapshot.data['inventoryOnly'] === true },
  );
  protected readonly selectedCategory = signal<MarketplaceCategory>('ALL');
  protected readonly items = computed(() =>
    this.economy.items(this.selectedCategory(), this.inventoryOnly()),
  );

  constructor() {
    effect(() => {
      if (!this.auth.restoringSession()) {
        void this.economy.refresh();
      }
    });
  }

  protected refresh(): void {
    void this.economy.refresh();
  }

  protected buy(item: Parameters<EconomyStore['purchase']>[0]): void {
    void this.economy.purchase(item);
  }

  protected resolvePlantId(item: MarketplaceItem): PlantId | null {
    const match = PLANT_CATALOG.find(
      (entry) => entry.id === item.assetId || entry.id === item.id,
    );
    return match?.id ?? null;
  }
}
