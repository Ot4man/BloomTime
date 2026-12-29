import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { BloomtimeApiError } from './bloomtime-api.service';
import { BloomtimeDataService, type EconomySnapshot, type Exchange, type MarketplaceItem } from './bloomtime-data.service';
import { GardenStore } from './garden.store';

export type MarketplaceCategory = MarketplaceItem['category'] | 'ALL';

@Injectable({ providedIn: 'root' })
export class EconomyStore {
  private readonly api = inject(BloomtimeDataService);
  private readonly auth = inject(GardenStore);
  private readonly pendingPurchaseKeys = new Map<string, string>();
  private loadVersion = 0;
  private historyVersion = 0;
  private readonly retryKeys = new Map<number, { xp: number; key: string }>();
  readonly retryXp = signal<number | null>(null);
  readonly exchanging = signal(false);
  readonly exchangeError = signal('');
  readonly exchangeNotice = signal('');
  readonly history = signal<Exchange[]>([]);
  readonly historyLoading = signal(false);
  readonly historyError = signal('');
  readonly moreHistory = signal(false);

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
      const user = this.auth.currentUser();
      if (!this.auth.restoringSession()) {
        this.loadVersion++;
        this.historyVersion++;
        this.history.set([]);
        this.moreHistory.set(false);
        this.historyLoading.set(false);
        this.historyError.set('');
        this.exchangeNotice.set('');
        this.exchangeError.set('');
        this.exchanging.set(false);
        this.retryXp.set(user ? this.readRetry(user.id)?.xp ?? null : null);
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

  async loadHistory(older = false): Promise<void> {
    const user = this.auth.currentUser();
    if (!user || this.historyLoading()) return;
    const version = ++this.historyVersion;
    const before = older ? this.history().at(-1)?.id : undefined;
    this.historyLoading.set(true);
    this.historyError.set('');
    try {
      const entries = await this.api.exchangeHistory(before);
      if (version !== this.historyVersion || user !== this.auth.currentUser()) return;
      this.history.update(current => older ? [...current, ...entries] : entries);
      this.moreHistory.set(entries.length === 20);
    } catch (error) {
      if (version === this.historyVersion && user === this.auth.currentUser()) {
        this.historyError.set(error instanceof Error ? error.message : 'Unable to load exchanges.');
      }
    } finally {
      if (version === this.historyVersion) this.historyLoading.set(false);
    }
  }

  async exchange(xp: number): Promise<void> {
    const user = this.auth.currentUser();
    const snapshot = this.snapshot();
    if (!user || !snapshot || this.exchanging() || this.pendingItemId() || this.loading()) return;
    const retry = this.readRetry(user.id);
    const step = snapshot.exchangeRate.xp;
    if (!Number.isSafeInteger(xp) || xp < step || xp % step ||
        (retry ? retry.xp !== xp : xp > snapshot.wallet.availableXp)) return;
    const request = retry ?? { xp, key: crypto.randomUUID() };
    this.saveRetry(user.id, request);
    this.exchanging.set(true);
    this.exchangeError.set('');
    this.exchangeNotice.set('');
    try {
      const receipt = await this.api.exchange(xp, request.key);
      this.saveRetry(user.id, null);
      if (user !== this.auth.currentUser()) return;
      // An older GET must never overwrite the confirmed wallet.
      this.loadVersion++;
      this.loading.set(false);
      this.snapshot.update(current => current && { ...current, wallet: receipt.wallet });
      this.historyVersion++;
      this.historyLoading.set(false);
      this.history.update(entries => [receipt.exchange, ...entries.filter(e => e.id !== receipt.exchange.id)]);
      this.exchangeNotice.set(`Exchanged ${xp} XP for ${receipt.exchange.coinsEarned} Bloom Coins.`);
    } catch (error) {
      const rejected = error instanceof BloomtimeApiError && [400, 409].includes(error.status);
      if (rejected) this.saveRetry(user.id, null);
      if (user !== this.auth.currentUser()) return;
      this.exchangeError.set(rejected ? error.message : 'Exchange unconfirmed. Retry this amount to check the result.');
      if (rejected) await this.refresh();
    } finally {
      if (user === this.auth.currentUser()) this.exchanging.set(false);
    }
  }

  private readRetry(id: number): { xp: number; key: string } | undefined {
    const pending = this.retryKeys.get(id);
    if (pending) return pending;
    try {
      const stored = JSON.parse(sessionStorage.getItem(`bloomtime_exchange_${id}`) ?? 'null');
      if (Number.isSafeInteger(stored?.xp) && typeof stored.key === 'string') return stored;
    } catch {
      // Storage may be disabled.
    }
    return undefined;
  }

  private saveRetry(id: number, request: { xp: number; key: string } | null): void {
    if (request) this.retryKeys.set(id, request);
    else this.retryKeys.delete(id);
    if (this.auth.currentUser()?.id === id) this.retryXp.set(request?.xp ?? null);
    try {
      const key = `bloomtime_exchange_${id}`;
      if (request) sessionStorage.setItem(key, JSON.stringify(request));
      else sessionStorage.removeItem(key);
    } catch {
      // The in-memory key still protects retries in this session.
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

  async renameInventoryAnimal(id: number, name: string): Promise<void> {
    const user = this.auth.currentUser();
    const customName = name.trim();
    if (!user || this.loading() || !this.snapshot()?.animals?.some(a => a.id === id && a.ownerId === user.id)) return;
    this.error.set('');
    this.notice.set('');
    if (!customName) {
      this.error.set('Enter an animal name.');
      return;
    }
    try {
      await this.api.renameInventoryAnimal(id, customName);
      if (user !== this.auth.currentUser()) return;
      this.snapshot.update(current => current && {
        ...current,
        animals: current.animals?.map(a => a.id === id ? { ...a, customName } : a),
      });
      this.notice.set('Name saved.');
    } catch (error) {
      if (user === this.auth.currentUser()) {
        this.error.set(error instanceof Error ? error.message : 'Could not rename this animal.');
      }
    }
  }

  async purchase(item: MarketplaceItem): Promise<void> {
    if (this.pendingItemId() || this.exchanging()) return;
    const user = this.auth.currentUser();
    const snapshot = this.snapshot();
    if (!user || !snapshot) return;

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
      const receipt = await this.api.purchase(item.id, key);
      if (user !== this.auth.currentUser()) return;
      this.clearPurchaseKey(item.id);
      if (receipt.wallet && Number.isInteger(receipt.quantity)) {
        this.loadVersion++;
        this.loading.set(false);
        this.snapshot.update(current => current && {
          ...current,
          wallet: receipt.wallet,
          animals: receipt.animal
            ? [...(current.animals ?? []).filter(a => a.id !== receipt.animal?.id), receipt.animal]
            : current.animals,
          inventory: [
            ...current.inventory.filter(entry => entry.itemId !== item.id),
            { itemId: item.id, quantity: receipt.quantity },
          ],
        });
      } else {
        await this.refresh(true);
      }
      if (user !== this.auth.currentUser()) return;
      this.notice.set(`${item.name} added to your inventory.`);
    } catch (error) {
      if (user !== this.auth.currentUser()) return;
      if (error instanceof BloomtimeApiError && [400, 404, 409].includes(error.status)) {
        this.clearPurchaseKey(item.id);
      }
      this.error.set(error instanceof Error ? error.message : 'Could not confirm the purchase.');
      await this.refresh(true);
    } finally {
      if (user === this.auth.currentUser()) this.pendingItemId.set(null);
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
