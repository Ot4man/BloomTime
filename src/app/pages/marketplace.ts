import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { IsoPlantSvg } from '../components/iso/iso-plant-svg';
import { AnimalSprite } from '../components/iso/animal-sprite';
import { EconomyStore, type MarketplaceCategory } from '../core/economy.store';
import type { MarketplaceItem } from '../core/bloomtime-data.service';
import { GardenStore } from '../core/garden.store';
import { PLANT_CATALOG, type PlantId } from '../core/isometric-world';

const CATEGORIES: { id: MarketplaceCategory; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'FLOWER', label: 'Flowers' },
  { id: 'TREE', label: 'Trees' },
  { id: 'DECORATION', label: 'Decorations' },
  { id: 'ANIMAL', label: 'Animals' },
];

@Component({
  selector: 'app-marketplace-page',
  imports: [RouterLink, MatIconModule, IsoPlantSvg, AnimalSprite, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-6xl px-6 py-10 text-bloom-ink">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-semibold">
            {{ inventoryOnly() ? 'My Inventory' : 'Garden Marketplace' }}
          </h1>
          <a
            [routerLink]="inventoryOnly() ? '/marketplace' : '/inventory'"
            class="mt-3 inline-block text-sm text-bloom-forest underline"
          >
            {{ inventoryOnly() ? 'Browse marketplace' : 'View my inventory' }}
          </a>
        </div>
        @if (economy.snapshot(); as snapshot) {
          <div class="storybook-panel flex flex-wrap items-center gap-4 rounded-2xl px-5 py-3 font-medium">
            <span>{{ snapshot.wallet.xp }} lifetime XP</span>
            @if (snapshot.exchangeRate; as rate) {
              <span>{{ snapshot.wallet.availableXp }} available XP</span>
              <span>{{ snapshot.wallet.coins }} Bloom Coins</span>
              <button type="button" class="storybook-btn-primary rounded-full px-4 py-2 text-sm"
                (click)="openExchange(exchangeDialog, rate.xp)">Exchange XP</button>
            } @else {
              <span>{{ snapshot.wallet.coins }} Bloom Coins</span>
            }
          </div>
          <dialog #exchangeDialog aria-labelledby="exchange-title"
            class="m-auto max-h-[90dvh] w-[min(92vw,28rem)] overflow-y-auto rounded-3xl bg-bloom-card p-6 text-bloom-ink backdrop:bg-black/40">
            @if (snapshot.exchangeRate; as rate) {
              <div class="flex items-center justify-between">
                <h2 id="exchange-title" class="font-display text-2xl font-semibold">Exchange XP</h2>
                <button type="button" aria-label="Close exchange" (click)="exchangeDialog.close()"><mat-icon>close</mat-icon></button>
              </div>
              <p class="mt-3 text-sm">{{ snapshot.wallet.availableXp }} available XP · {{ snapshot.wallet.coins }} Bloom Coins</p>
              <p class="mt-1 text-sm">Every {{ rate.xp }} XP earns {{ rate.coins }} coins. Your lifetime XP and level stay the same.</p>
              <label class="mt-5 block text-sm font-medium" for="exchange-xp">XP to exchange</label>
              <input id="exchange-xp" type="number" class="mt-1 w-full rounded-xl border border-bloom-moss bg-bloom-white-surface px-4 py-2"
                [min]="rate.xp" [step]="rate.xp" [max]="snapshot.wallet.availableXp" [value]="amount()"
                [disabled]="economy.exchanging() || economy.retryXp() !== null"
                (input)="amount.set($any($event.target).valueAsNumber)" />
              @if (validAmount()) {
                <p class="my-3 rounded-xl bg-bloom-success-tint p-3 text-center font-semibold">
                  {{ amount() }} XP → {{ amount() / rate.xp * rate.coins }} Bloom Coins
                </p>
              } @else {
                <p class="my-3 text-sm">{{ snapshot.wallet.availableXp < rate.xp
                  ? 'Earn more XP to reach the minimum exchange.'
                  : 'Choose a multiple of ' + rate.xp + ' within your available balance.' }}</p>
              }
              @if (economy.exchangeError()) { <p role="alert" class="mb-3 text-bloom-danger">{{ economy.exchangeError() }}</p> }
              @if (economy.exchangeNotice()) { <p role="status" class="mb-3">{{ economy.exchangeNotice() }}</p> }
              <button type="button" class="storybook-btn-primary w-full rounded-full px-4 py-3 disabled:opacity-50"
                [disabled]="!validAmount() || economy.loading() || economy.exchanging() || economy.pendingItemId() !== null"
                (click)="economy.exchange(amount())">
                {{ economy.exchanging() ? 'Exchanging…' : economy.retryXp() !== null ? 'Retry exchange' : 'Confirm exchange' }}
              </button>
              <h3 class="font-display mt-6 text-xl">Exchange history</h3>
              @if (economy.historyError()) {
                <p role="alert">{{ economy.historyError() }} <button class="underline" (click)="economy.loadHistory()">Retry</button></p>
              }
              <ul class="divide-y divide-bloom-ink/15 text-sm">
                @for (entry of economy.history(); track entry.id) {
                  <li class="flex flex-wrap justify-between gap-2 py-2">
                    <time [attr.datetime]="entry.createdAt">{{ entry.createdAt | date:'mediumDate' }}</time>
                    <span>{{ entry.xpSpent }} XP → {{ entry.coinsEarned }} coins</span>
                  </li>
                } @empty {
                  @if (!economy.historyLoading() && !economy.historyError()) { <li class="py-2">No exchanges yet.</li> }
                }
              </ul>
              @if (economy.historyLoading()) { <p role="status">Loading history…</p> }
              @else if (economy.moreHistory()) { <button class="underline" (click)="economy.loadHistory(true)">Older exchanges</button> }
            }
          </dialog>
        }
      </div>

      @if (!auth.isAuthenticated()) {
        <p class="mt-6 rounded-xl bg-bloom-parchment p-4 text-sm">
          Sign in to view your account balance and garden items.
          <a routerLink="/auth" class="font-semibold underline">Sign in</a>
        </p>
      } @else {
        @if (economy.error()) {
          <p role="alert" class="mt-4 text-sm text-bloom-danger">
            {{ economy.error() }}
            <button type="button" (click)="refresh()" class="ml-2 underline">Retry</button>
          </p>
        }
        @if (economy.notice()) {
          <p role="status" class="mt-4 text-sm text-bloom-forest">{{ economy.notice() }}</p>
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
                [class.bg-bloom-forest-fill]="selectedCategory() === category.id"
                [class.text-bloom-white-ink]="selectedCategory() === category.id"
                [class.bg-bloom-parchment-muted]="selectedCategory() !== category.id"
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
                    class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-bloom-ink/14 bg-bloom-paper p-1.5"
                    [class.opacity-60]="!inventoryOnly() && !economy.hasPendingKey(item.id) && snapshot.wallet.xp < item.unlockXp"
                  >
                    @if (item.category === 'ANIMAL') {
                      <app-animal-sprite [species]="item.assetId" role="img" [attr.aria-label]="item.name"
                        class="h-full w-full" />
                    } @else if (resolvePlantId(item); as plantId) {
                      <app-iso-plant-svg [plantId]="plantId" [sway]="false" sizeClass="h-full w-full" />
                    } @else {
                      <mat-icon class="!h-8 !w-8 !text-[32px] text-bloom-moss">eco</mat-icon>
                    }
                  </div>
                  <div class="min-w-0">
                    <h2 class="font-display text-xl font-semibold">{{ item.name }}</h2>
                    <p class="mt-1 text-sm text-bloom-muted-shop">{{ item.description }}</p>
                    <p class="mt-2 text-xs">
                      @if (item.category !== 'ANIMAL') {
                        {{ item.footprint }} × {{ item.footprint }} tiles ·
                      }
                      {{ economy.ownedCount(item.id) }} owned
                    </p>
                  </div>
                </div>
                @if (inventoryOnly() && item.category === 'ANIMAL') {
                  @for (animal of snapshot.animals ?? []; track animal.id) {
                    @if (animal.itemId === item.id) {
                      <a routerLink="/garden" [queryParams]="{ animal: animal.id }"
                        class="mt-3 self-start text-sm text-bloom-forest underline">
                        Place {{ animal.customName || animal.name }} · #{{ animal.id }}
                      </a>
                      <form class="mt-2 flex gap-2" (submit)="$event.preventDefault(); economy.renameInventoryAnimal(animal.id, name.value)">
                        <input #name class="min-w-0 flex-1 rounded-lg border border-bloom-moss bg-bloom-white-surface px-2"
                          [attr.aria-label]="'Name for ' + animal.name + ' #' + animal.id"
                          [value]="animal.customName || animal.name" maxlength="40" required />
                        <button type="submit" class="text-sm underline">Rename</button>
                      </form>
                    }
                  }
                } @else if (inventoryOnly()) {
                  <a
                    [routerLink]="['/garden']"
                    [queryParams]="{ item: item.id }"
                    class="mt-3 self-start text-sm text-bloom-forest underline"
                  >
                    Place in my garden
                  </a>
                } @else if (!inventoryOnly()) {
                  <div class="mt-auto pt-4">
                    @if (!economy.hasPendingKey(item.id) && snapshot.wallet.xp < item.unlockXp) {
                      <p class="mb-2 text-sm">Unlocks at {{ item.unlockXp }} XP</p>
                    } @else if (!economy.hasPendingKey(item.id) && snapshot.wallet.coins < item.coinPrice) {
                      <p class="mb-2 text-sm">Not enough Bloom Coins</p>
                    }
                    <button
                      type="button"
                      (click)="buy(item)"
                      [disabled]="economy.exchanging() || economy.pendingItemId() !== null || (!economy.hasPendingKey(item.id) && (economy.error() !== '' || snapshot.wallet.xp < item.unlockXp || snapshot.wallet.coins < item.coinPrice))"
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
  protected readonly amount = signal(0);
  protected readonly validAmount = computed(() => {
    const snapshot = this.economy.snapshot();
    const xp = this.amount();
    if (!snapshot?.exchangeRate || !Number.isSafeInteger(xp)) return false;
    const step = snapshot.exchangeRate.xp;
    return xp >= step && xp % step === 0 && xp <= (this.economy.retryXp() ?? snapshot.wallet.availableXp);
  });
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

  protected openExchange(dialog: HTMLDialogElement, step: number): void {
    this.amount.set(this.economy.retryXp() ?? step);
    dialog.showModal();
    void this.economy.loadHistory();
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
