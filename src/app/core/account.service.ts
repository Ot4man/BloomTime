import { inject, Injectable, signal } from '@angular/core';
import { BloomtimeApiService } from './bloomtime-api.service';
import { GardenStore } from './garden.store';

export const avatars = ['rabbit', 'cat', 'bear', 'bird', 'daisy', 'mushroom', 'fox', 'deer',
  'hedgehog', 'owl', 'squirrel', 'frog'] as const;
export type Avatar = typeof avatars[number];
export interface ProfileDraft {
  displayName: string;
  username: string;
  biography: string;
  avatar: Avatar;
}
export interface Profile extends ProfileDraft {
  id: number;
  createdAt: string;
  planted: number;
  focusMinutes: number;
}
export interface Overview {
  users: number;
  active: number;
  blocked: number;
  gardens: number;
  personal: number;
  shared: number;
}
export interface Account extends ProfileDraft {
  id: number;
  email: string;
  createdAt: string;
  role: 'ADMIN' | 'USER';
  status: 'ACTIVE' | 'BLOCKED' | 'REMOVED';
}
export interface Garden {
  id: number;
  name: string;
  owner: string | null;
  visibility: 'PERSONAL' | 'PUBLIC' | 'PRIVATE';
  createdAt: string | null;
  status: 'ACTIVE' | 'ARCHIVED' | 'REMOVED';
  description: string;
  planted: number;
}
export interface Page<T> { items: T[]; more: boolean }

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(BloomtimeApiService);
  private readonly store = inject(GardenStore);
  private requestId = 0;
  readonly profile = signal<Profile | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly saveError = signal('');
  readonly notice = signal('');

  resetProfile(): void {
    this.requestId++;
    this.profile.set(null);
    this.loading.set(false);
    this.saving.set(false);
    this.error.set('');
    this.saveError.set('');
    this.notice.set('');
  }

  async loadProfile(): Promise<void> {
    const id = this.store.currentUser()?.id;
    if (!id || this.loading() || this.saving()) return;
    const request = ++this.requestId;
    this.loading.set(true);
    this.error.set('');
    try {
      const profile = await this.api.get<Profile>('/profile');
      if (request !== this.requestId || id !== this.store.currentUser()?.id) return;
      this.acceptProfile(profile);
    } catch (error) {
      if (request !== this.requestId || id !== this.store.currentUser()?.id) return;
      this.error.set(this.profile()
        ? 'Your changes were saved, but the latest profile could not be loaded.'
        : error instanceof Error ? error.message : 'Could not load your profile.');
    } finally {
      if (request === this.requestId) this.loading.set(false);
    }
  }

  async save({ displayName, username, biography, avatar }: ProfileDraft): Promise<boolean> {
    const id = this.store.currentUser()?.id;
    if (!id || this.saving() || this.loading()) return false;
    const request = ++this.requestId;
    this.saving.set(true);
    this.saveError.set('');
    this.notice.set('');
    try {
      const saved = await this.api.put<Profile>('/profile', { displayName, username, biography, avatar });
      if (request !== this.requestId || id !== this.store.currentUser()?.id) return false;
      this.acceptProfile(saved);
      this.notice.set('Profile saved.');
      return true;
    } catch (error) {
      if (request === this.requestId && id === this.store.currentUser()?.id) {
        this.saveError.set(error instanceof Error ? error.message : 'Could not save your profile.');
      }
      return false;
    } finally {
      if (request === this.requestId) this.saving.set(false);
    }
  }

  private acceptProfile(profile: Profile): void {
    const user = this.store.currentUser();
    if (!user || profile.id !== user.id) throw new Error('The profile does not match this account.');
    this.profile.set(profile);
    if (user.displayName !== profile.displayName) {
      this.store.currentUser.set({ ...user, displayName: profile.displayName });
    }
  }

  overview(): Promise<Overview> {
    return this.api.get('/admin/overview');
  }

  list(kind: 'users' | 'gardens', search: string, page: number): Promise<Page<Account | Garden>> {
    return this.api.get(`/admin/${kind}?search=${encodeURIComponent(search)}&page=${page}`);
  }

  changeUser(id: number, status: Account['status']): Promise<void> {
    return this.api.patch(`/admin/users/${id}`, { status });
  }

  changeGarden(id: number, status: Garden['status']): Promise<void> {
    return this.api.patch(`/admin/gardens/${id}`, { status });
  }
}
