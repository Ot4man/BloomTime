import { Injectable, inject } from '@angular/core';
import { BloomtimeApiService } from './bloomtime-api.service';

export interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  category: 'FLOWER' | 'TREE' | 'DECORATION';
  coinPrice: number;
  unlockXp: number;
  assetId: string;
  footprint: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export interface EconomySnapshot {
  wallet: { xp: number; coins: number };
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
  id: number;
  mapKey: string;
  rows: number;
  cols: number;
  revision: number;
  objects: GardenObject[];
  terrain: string[];
  name: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
}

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

  purchase(itemId: string, purchaseKey: string): Promise<{ purchaseKey: string; itemId: string; coinsSpent: number }> {
    return this.api.post('/economy/purchases', { itemId, purchaseKey });
  }

  getGarden(target: string | number): Promise<GardenSnapshot> {
    if (typeof target === 'number') {
      return this.api.get(`/gardens/${target}`);
    }
    return this.api.get(`/gardens/personal?map=${encodeURIComponent(target)}`);
  }

  placeGardenItem(target: string | number, itemId: string, row: number, col: number, revision: number): Promise<GardenSnapshot> {
    const body = { itemId, row, col, revision };
    if (typeof target === 'number') {
      return this.api.post(`/gardens/${target}/objects`, body);
    }
    return this.api.post(`/gardens/personal/objects?map=${encodeURIComponent(target)}`, body);
  }

  moveGardenItem(target: string | number, objectId: number, row: number, col: number, revision: number): Promise<GardenSnapshot> {
    const body = { row, col, revision };
    if (typeof target === 'number') {
      return this.api.patch(`/gardens/${target}/objects/${objectId}`, body);
    }
    return this.api.patch(`/gardens/personal/objects/${objectId}?map=${encodeURIComponent(target)}`, body);
  }

  removeGardenItem(target: string | number, objectId: number, revision: number): Promise<GardenSnapshot> {
    if (typeof target === 'number') {
      return this.api.delete(`/gardens/${target}/objects/${objectId}?revision=${revision}`);
    }
    return this.api.delete(`/gardens/personal/objects/${objectId}?map=${encodeURIComponent(target)}&revision=${revision}`);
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
