import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app';
import { routes } from '../app.routes';
import { type Profile, type ProfileDraft } from '../core/account.service';
import { BloomtimeApiError, BloomtimeApiService } from '../core/bloomtime-api.service';
import { GardenStore } from '../core/garden.store';

describe('Account pages', () => {
  const profile: Profile = {
    id: 1, username: 'alice', displayName: 'Alice', avatar: 'rabbit', biography: 'Gardener',
    createdAt: '2026-01-01T00:00:00Z', planted: 3, focusMinutes: 45,
  };
  const account = { id: 2, username: 'bob', displayName: 'Bob', biography: '', avatar: 'cat',
    email: 'test@example.test', createdAt: profile.createdAt, role: 'USER', status: 'ACTIVE' };
  const garden = { id: 3, name: 'Orchard', owner: 'Alice', visibility: 'PRIVATE',
    status: 'ACTIVE', planted: 2, createdAt: null, description: '' };
  const auth = {
    post: vi.fn(),
    get: vi.fn(async (path: string): Promise<unknown> => {
      if (path === '/profile') return profile;
      if (path === '/admin/overview') return { users: 2, active: 2, blocked: 0, gardens: 3, personal: 2, shared: 1 };
      if (path.startsWith('/admin/users?')) return { items: [account], more: true };
      if (path.startsWith('/admin/gardens?')) {
        return { items: [garden, { ...garden, id: 4, name: 'YouCode', owner: null, visibility: 'PUBLIC' }], more: false };
      }
      return [];
    }),
    patch: vi.fn(async () => undefined),
    put: vi.fn(async (_path: string, draft: ProfileDraft) => ({ ...profile, ...draft })),
    setAccessToken: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), { provide: BloomtimeApiService, useValue: auth }],
    });
  });
  afterEach(() => TestBed.resetTestingModule());

  async function render(url: string, role: 'USER' | 'ADMIN') {
    auth.post.mockResolvedValue({ token: 'test', user: { id: 1, role } });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl(url);
    const root: HTMLElement = fixture.nativeElement;
    const settle = async () => {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve, 0));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    for (const dialog of root.querySelectorAll('dialog')) {
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; };
    }
    const click = (text: string) => {
      const button = Array.from(root.querySelectorAll('button')).find(b => b.textContent?.trim().endsWith(text));
      expect(button, text).toBeDefined();
      button!.click();
      fixture.detectChanges();
    };
    return { root, settle, click };
  }

  it('renders the profile, rejects invalid input and saves a new avatar', async () => {
    const { root, click, settle } = await render('/profile', 'USER');
    expect(root.textContent).toContain('@alice');
    expect(root.textContent).toContain('45 min');
    click('Edit Profile');
    const username = root.querySelector<HTMLInputElement>('[formControlName="username"]')!;
    username.value = 'bad name';
    username.dispatchEvent(new Event('input'));
    click('Save changes');
    expect(auth.put).not.toHaveBeenCalled();
    username.value = 'alice_rose';
    username.dispatchEvent(new Event('input'));
    const name = root.querySelector<HTMLInputElement>('[formControlName="displayName"]')!;
    name.value = ' Alice Rose ';
    name.dispatchEvent(new Event('input'));
    const bio = root.querySelector<HTMLTextAreaElement>('[formControlName="biography"]')!;
    bio.value = 'Growing lavender';
    bio.dispatchEvent(new Event('input'));
    expect(root.querySelectorAll('dialog[aria-label="Edit Profile"] fieldset button')).toHaveLength(12);
    root.querySelector<HTMLButtonElement>('[aria-label="fox"]')!.click();
    auth.get.mockResolvedValueOnce({ ...profile, username: 'alice_rose', avatar: 'fox',
      displayName: 'Alice Rose', biography: 'Growing lavender', planted: 4 });
    click('Save changes');
    await settle();
    expect(auth.put).toHaveBeenCalledWith('/profile', {
      username: 'alice_rose', avatar: 'fox', displayName: 'Alice Rose', biography: 'Growing lavender',
    });
    expect(auth.get.mock.calls.filter(([path]) => path === '/profile')).toHaveLength(2);
    expect(root.textContent).toContain('@alice_rose');
    expect(root.textContent).toContain('Growing lavender');
    expect(root.textContent).toContain('Profile saved.');
    expect(root.querySelector('dd')?.textContent).toBe('4');
    expect(root.querySelector('img[alt="fox"]')).toBeTruthy();
    expect(TestBed.inject(GardenStore).currentUser()?.displayName).toBe('Alice Rose');
  });

  it('keeps the draft open on a username conflict and does not refresh', async () => {
    const { root, click, settle } = await render('/profile', 'USER');
    click('Edit Profile');
    auth.put.mockRejectedValueOnce(new BloomtimeApiError('That username is already in use.', 409));
    root.querySelector<HTMLButtonElement>('[aria-label="bear"]')!.click();
    click('Save changes');
    await settle();
    expect(root.querySelector('dialog[open]')?.textContent).toContain('That username is already in use.');
    expect(root.querySelector('[aria-label="bear"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(auth.get.mock.calls.filter(([path]) => path === '/profile')).toHaveLength(1);
  });

  it('retains the saved avatar and retries only GET when refresh fails', async () => {
    const { root, click, settle } = await render('/profile', 'USER');
    click('Edit Profile');
    root.querySelector<HTMLButtonElement>('[aria-label="owl"]')!.click();
    auth.get.mockRejectedValueOnce(new Error('Offline'));
    click('Save changes');
    await settle();
    expect(root.querySelector('img[alt="owl"]')).toBeTruthy();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Your changes were saved');
    auth.get.mockResolvedValueOnce({ ...profile, avatar: 'owl' });
    click('Retry');
    await settle();
    expect(auth.put).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('img[alt="owl"]')).toBeTruthy();
  });

  it('redirects non-admins before making admin requests', async () => {
    const { root } = await render('/admin', 'USER');
    expect(TestBed.inject(Router).url).toBe('/profile');
    expect(root.querySelector('[href="/admin"]')).toBeNull();
    expect(auth.get.mock.calls.some(([path]) => path.startsWith('/admin/'))).toBe(false);
  });

  it('requires confirmation for account and garden actions and protects YouCode', async () => {
    const { root, click, settle } = await render('/admin', 'ADMIN');
    expect(auth.get).toHaveBeenCalledWith('/admin/overview');
    expect(auth.get).toHaveBeenCalledWith('/admin/users?search=&page=0');
    expect(root.querySelector('dd')?.textContent).toBe('2');
    click('Block');
    expect(auth.patch).not.toHaveBeenCalled();
    click('Confirm');
    await settle();
    expect(auth.patch).toHaveBeenCalledWith('/admin/users/2', { status: 'BLOCKED' });
    expect(auth.get.mock.calls.filter(([path]) => path === '/admin/overview')).toHaveLength(2);
    expect(auth.get.mock.calls.filter(([path]) => path === '/admin/users?search=&page=0')).toHaveLength(2);
    click('gardens');
    await settle();
    expect(auth.get).toHaveBeenCalledWith('/admin/gardens?search=&page=0');
    expect(root.querySelectorAll('tbody tr')[1].textContent).not.toContain('Remove');
    click('Archive');
    click('Confirm');
    await settle();
    expect(auth.patch).toHaveBeenCalledWith('/admin/gardens/3', { status: 'ARCHIVED' });
  });

  it('uses zero-based pagination and resets the page on an encoded search', async () => {
    const { root, click, settle } = await render('/admin', 'ADMIN');
    click('Next');
    await settle();
    expect(auth.get).toHaveBeenCalledWith('/admin/users?search=&page=1');
    const input = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'a+b & c';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(auth.get).toHaveBeenCalledWith('/admin/users?search=a%2Bb%20%26%20c&page=0');
    expect(root.textContent).toContain('Page 1');
    click('gardens');
    await settle();
    expect(input.value).toBe('');
  });

  it.each([
    ['users', 'Unblock', 'ACTIVE'], ['users', 'Remove', 'REMOVED'],
    ['gardens', 'Restore', 'ACTIVE'], ['gardens', 'Remove', 'REMOVED'],
  ])('confirms %s %s before sending the corresponding status', async (kind, action, status) => {
    const { click, settle } = await render('/admin', 'ADMIN');
    const row = kind === 'users' ? { ...account, status: 'BLOCKED' } : { ...garden, status: 'ARCHIVED' };
    auth.get.mockResolvedValueOnce({ items: [row], more: false });
    click(kind);
    await settle();
    click(action);
    click('Cancel');
    expect(auth.patch).not.toHaveBeenCalled();
    click(action);
    click('Confirm');
    await settle();
    expect(auth.patch).toHaveBeenCalledExactlyOnceWith('/admin/' + kind + '/' + row.id, { status });
  });

  it('clears sensitive dashboard data when the server denies access', async () => {
    const { root, click, settle } = await render('/admin', 'ADMIN');
    auth.get.mockRejectedValueOnce(new BloomtimeApiError('Forbidden', 403));
    click('gardens');
    await settle();
    expect(root.textContent).toContain('Administrator access is required.');
    expect(root.querySelector('table')).toBeNull();
    expect(root.querySelector('dl')).toBeNull();
    expect(TestBed.inject(GardenStore).isAuthenticated()).toBe(true);
  });

  it('keeps a failed status change open without repeating it', async () => {
    const { root, click, settle } = await render('/admin', 'ADMIN');
    auth.patch.mockRejectedValueOnce(new BloomtimeApiError('Already blocked', 409));
    click('Block');
    click('Confirm');
    await settle();
    expect(root.querySelector('dialog[open]')?.textContent).toContain('Already blocked');
    expect(auth.patch).toHaveBeenCalledTimes(1);
  });
});
