import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { BloomtimeApiError } from './bloomtime-api.service';
import { BloomtimeDataService, type EconomySnapshot, type MarketplaceItem } from './bloomtime-data.service';
import { GardenStore } from './garden.store';

export type MarketplaceCategory = 'FLOWER' | 'TREE' | 'DECORATION' | 'ALL';

@Injectable({ providedIn: 'root' })
export class EconomyStore {
  private readonly api = inject(BloomtimeDataService);
  private readonly auth = inject(GardenStore);
  private readonly pendingPurchaseKeys = new Map<string, string>();
  private loadVersion = 0;

  readonly snapshot = signal<EconomySnapshot | null>(null);
  readonly loading = signal(false);
  readonly pendingItemId = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');

  constructor() {
    effect(() => {
      // Refresh a displayed wallet when a focus session finishes on this page.
      if (this.auth.lastCompleted() && untracked(this.snapshot)) {
        untracked(() => void this.refresh());
      }
    });
    effect(() => {
      if (!this.auth.restoringSession() && !this.auth.currentUser()) {
        this.loadVersion++;
        this.snapshot.set(null);
        this.loading.set(false);
        this.error.set('');
        this.notice.set('');
        this.pendingItemId.set(null);
      }
    });
  }

  async refresh(preserveError = false): Promise<void> {
    const version = ++this.loadVersion;
    const user = this.auth.currentUser();
    if (!preserveError) this.error.set('');
    if (!this.auth.isAuthenticated()) {
      this.snapshot.set(null);
      return;
    }
    this.loading.set(true);
    try {
      const snapshot = await this.api.getEconomy();
      if (version === this.loadVersion && user === this.auth.currentUser()) this.snapshot.set(snapshot);
    } catch (error) {
      if (version !== this.loadVersion || user !== this.auth.currentUser()) return;
      this.error.set(error instanceof Error ? error.message : 'Could not load the marketplace.');
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }

  ownedCount(itemId: string): number {
    return this.snapshot()?.inventory.find((entry) => entry.itemId === itemId)?.quantity ?? 0;
  }

  items(category: MarketplaceCategory, inventoryOnly = false): MarketplaceItem[] {
    const snapshot = this.snapshot();
    if (!snapshot) return [];
    return snapshot.catalog.filter((item) =>
      (category === 'ALL' || item.category === category) &&
      (!inventoryOnly || this.ownedCount(item.id) > 0),
    );
  }

  hasPendingKey(itemId: string): boolean {
    return this.getPurchaseKey(itemId) !== null;
  }

  async purchase(item: MarketplaceItem): Promise<void> {
    if (this.pendingItemId()) return;
    const snapshot = this.snapshot();
    if (!snapshot) return;

    const retryKey = this.getPurchaseKey(item.id);
    if (!retryKey && snapshot.wallet.xp < item.unlockXp) {
      this.error.set(`Reach ${item.unlockXp} XP to unlock ${item.name}.`);
      return;
    }
    if (!retryKey && snapshot.wallet.coins < item.coinPrice) {
      this.error.set('You do not have enough Bloom Coins for this item.');
      return;
    }

    const key = retryKey ?? globalThis.crypto.randomUUID();
    this.storePurchaseKey(item.id, key);
    this.pendingItemId.set(item.id);
    this.error.set('');
    this.notice.set('');
    try {
      await this.api.purchase(item.id, key);
      this.clearPurchaseKey(item.id);
      this.notice.set(`${item.name} added to your inventory.`);
    } catch (error) {
      if (error instanceof BloomtimeApiError && [400, 404, 409].includes(error.status)) {
        this.clearPurchaseKey(item.id);
      }
      this.error.set(error instanceof Error ? error.message : 'Could not confirm the purchase.');
    } finally {
      await this.refresh(true);
      this.pendingItemId.set(null);
    }
  }

  private storageKey(itemId: string): string {
    return `bloomtime_purchase_${this.auth.currentUser()?.id ?? 'anonymous'}_${itemId}`;
  }

  private purchaseMapKey(itemId: string): string {
    return `${this.auth.currentUser()?.id ?? 'anonymous'}:${itemId}`;
  }

  private getPurchaseKey(itemId: string): string | null {
    const mapKey = this.purchaseMapKey(itemId);
    const inMemory = this.pendingPurchaseKeys.get(mapKey);
    if (inMemory) return inMemory;
    try {
      const stored = sessionStorage.getItem(this.storageKey(itemId));
      if (stored) this.pendingPurchaseKeys.set(mapKey, stored);
      return stored;
    } catch {
      return null;
    }
  }

  private storePurchaseKey(itemId: string, key: string): void {
    this.pendingPurchaseKeys.set(this.purchaseMapKey(itemId), key);
    try {
      sessionStorage.setItem(this.storageKey(itemId), key);
    } catch {
      // The in-memory key still protects same-page retries when storage is disabled.
    }
  }

  private clearPurchaseKey(itemId: string): void {
    this.pendingPurchaseKeys.delete(this.purchaseMapKey(itemId));
    try {
      sessionStorage.removeItem(this.storageKey(itemId));
    } catch {
      // The in-memory key has already been cleared.
    }
  }
}
