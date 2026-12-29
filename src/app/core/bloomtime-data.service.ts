import { Injectable, inject } from '@angular/core';
import { BloomtimeApiService } from './bloomtime-api.service';

export interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  category: 'FLOWER' | 'TREE' | 'DECORATION' | 'ANIMAL';
  roamingRadius?: number | null;
  coinPrice: number;
  unlockXp: number;
  assetId: string;
  footprint: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export interface Exchange {
  id: number;
  exchangeKey: string;
  xpSpent: number;
  coinsEarned: number;
  createdAt: string;
}

export interface Animal {
  id: number;
  ownerId: number;
  ownerName: string;
  itemId: string;
  name: string;
  customName: string | null;
  gardenId: number | null;
  gridRow: number | null;
  gridCol: number | null;
  roamingRadius: number;
  anchorX: number;
  anchorY: number;
}

export type PlacedAnimal = Animal & { gardenId: number; gridRow: number; gridCol: number };

export interface EconomySnapshot {
  animals?: Animal[];
  wallet: { xp: number; coins: number; availableXp: number };
  exchangeRate: { xp: number; coins: number };
  catalog: MarketplaceItem[];
  inventory: { itemId: string; quantity: number }[];
}

export interface GardenObject {
  id: number;
  itemId: string;
  contributorId: number;
  contributorName: string;
  gridRow: number;
  gridCol: number;
  footprint: number;
  placedAt: string;
  modifiedAt: string;
  name: string;
  assetId: string;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export interface GardenSnapshot {
  animals?: PlacedAnimal[];
  id: number;
  mapKey: string;
  rows: number;
  cols: number;
  revision: number;
  objects: GardenObject[];
  terrain: string[];
  name: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | null;
  canEdit: boolean;
  communityCampus: boolean;
}

export interface PersonalGardenSummary {
  id: number;
  ownerName: string;
}

export type EditableGarden = { kind: 'personal'; id?: never } | { kind: 'shared'; id: number };
export type GardenTarget = EditableGarden | { kind: 'visit'; id: number };

export interface SharedGardenSummary {
  id: number;
  name: string;
  description: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | null;
}

export interface SharedGardenMember {
  userId: number;
  displayName: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  joinedAt: string;
}

export interface GardenInvitation {
  code: string;
  expiresAt: string;
  revokedAt: string | null;
  redeemedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class BloomtimeDataService {
  private readonly api = inject(BloomtimeApiService);

  getEconomy(): Promise<EconomySnapshot> {
    return this.api.get<EconomySnapshot>('/economy');
  }

  exchange(xp: number, exchangeKey: string): Promise<{ wallet: EconomySnapshot['wallet']; exchange: Exchange }> {
    return this.api.post('/economy/exchanges', { xp, exchangeKey });
  }

  exchangeHistory(before?: number): Promise<Exchange[]> {
    return this.api.get('/economy/exchanges' + (before ? `?before=${before}` : ''));
  }

  purchase(itemId: string, purchaseKey: string): Promise<{
    purchaseKey: string;
    itemId: string;
    coinsSpent: number;
    animal?: Animal | null;
    wallet: EconomySnapshot['wallet'];
    quantity: number;
  }> {
    return this.api.post('/economy/purchases', { itemId, purchaseKey });
  }

  discoverPersonalGardens(): Promise<PersonalGardenSummary[]> {
    return this.api.get('/gardens/personal/discover');
  }

  positionAnimal(animal: Animal, garden: GardenSnapshot, row: number, col: number): Promise<GardenSnapshot> {
    const path = `/animals/${animal.id}/placement`;
    const body = { gardenId: garden.id, revision: garden.revision, row, col };
    return animal.gardenId === null ? this.api.post(path, body) : this.api.patch(path, body);
  }

  returnAnimal(id: number, garden: GardenSnapshot): Promise<GardenSnapshot> {
    return this.api.delete(`/animals/${id}/placement?gardenId=${garden.id}&revision=${garden.revision}`);
  }

  renameAnimal(id: number, customName: string, garden: GardenSnapshot): Promise<GardenSnapshot> {
    return this.api.patch(`/animals/${id}/name`, { customName, gardenId: garden.id, revision: garden.revision });
  }

  renameInventoryAnimal(id: number, customName: string): Promise<void> {
    return this.api.patch(`/animals/${id}/name`, { customName });
  }

  getGarden(target: GardenTarget): Promise<GardenSnapshot> {
    if (target.kind === 'visit') return this.api.get(`/gardens/personal/${target.id}`);
    return this.api.get(this.editablePath(target));
  }

  private editablePath(target: EditableGarden): string {
    if (target.kind === 'personal') return '/gardens/personal';
    if (target.kind === 'shared') return `/gardens/${target.id}`;
    throw new Error('This garden is read-only.');
  }

  placeGardenItem(target: EditableGarden, itemId: string, row: number, col: number, revision: number): Promise<GardenSnapshot> {
    const body = { itemId, row, col, revision };
    return this.api.post(`${this.editablePath(target)}/objects`, body);
  }

  moveGardenItem(target: EditableGarden, objectId: number, row: number, col: number, revision: number): Promise<GardenSnapshot> {
    const body = { row, col, revision };
    return this.api.patch(`${this.editablePath(target)}/objects/${objectId}`, body);
  }

  removeGardenItem(target: EditableGarden, objectId: number, revision: number): Promise<GardenSnapshot> {
    return this.api.delete(`${this.editablePath(target)}/objects/${objectId}?revision=${revision}`);
  }

  discoverGardens(): Promise<SharedGardenSummary[]> {
    return this.api.get('/gardens');
  }

  createGarden(settings: { name: string; description: string; visibility: 'PUBLIC' | 'PRIVATE' }): Promise<SharedGardenSummary> {
    return this.api.post('/gardens', settings);
  }

  updateGarden(id: number, settings: { name: string; description: string; visibility: 'PUBLIC' | 'PRIVATE' }): Promise<SharedGardenSummary> {
    return this.api.patch(`/gardens/${id}`, settings);
  }
  joinGarden(id: number): Promise<SharedGardenSummary> {
    return this.api.post(`/gardens/${id}/join`);
  }

  redeemInvitation(code: string): Promise<SharedGardenSummary> {
    return this.api.post('/gardens/invitations/redeem', { code });
  }

  getMembers(id: number): Promise<SharedGardenMember[]> {
    return this.api.get(`/gardens/${id}/members`);
  }

  changeMemberRole(id: number, userId: number, role: 'ADMIN' | 'MEMBER'): Promise<void> {
    return this.api.patch(`/gardens/${id}/members/${userId}`, { role });
  }

  removeMember(id: number, userId: number): Promise<void> {
    return this.api.delete(`/gardens/${id}/members/${userId}`);
  }

  getInvitations(id: number): Promise<GardenInvitation[]> {
    return this.api.get(`/gardens/${id}/invitations`);
  }

  createInvitation(id: number): Promise<GardenInvitation> {
    return this.api.post(`/gardens/${id}/invitations`);
  }

  revokeInvitation(id: number, code: string): Promise<void> {
    return this.api.delete(`/gardens/${id}/invitations/${encodeURIComponent(code)}`);
  }
}
