import {TestBed, type ComponentFixture} from '@angular/core/testing';
import {App} from './app';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { BloomtimeApiError, BloomtimeApiService } from './core/bloomtime-api.service';
import type { GardenObject, GardenSnapshot } from './core/bloomtime-data.service';
import { gridToScreen, PERSONAL_ISO_BASIS, YOUCODE_ISO_BASIS } from './core/isometric-world';
import { GardenStore } from './core/garden.store';
import { TimerSoundService } from './core/timer-sound.service';
import { ThemeService } from './core/theme.service';
import { vi } from 'vitest';

describe('App', () => {
  const daisy: GardenObject = {
    id: 17, itemId: 'daisy', assetId: 'daisy', name: 'Daisy', contributorId: 1,
    contributorName: 'Alice', gridRow: 17, gridCol: 23, footprint: 1,
    placedAt: '2026-12-26T10:00:00Z', modifiedAt: '2026-12-26T10:00:00Z',
    width: 44, height: 53, anchorX: 0.5, anchorY: 0.92,
  };
  const personal: GardenSnapshot = {
    id: 2, mapKey: 'personal-v1', rows: 44, cols: 44, revision: 3, objects: [],
    terrain: Array(44).fill('G'.repeat(44)), name: 'Alice', role: 'OWNER',
    canEdit: true, communityCampus: false,
  };
  const community: GardenSnapshot = {
    ...personal, id: 3, mapKey: 'youcode-v1', rows: 80, cols: 80, communityCampus: true,
    role: 'MEMBER', terrain: Array(80).fill('G'.repeat(80)),
    objects: [{ ...daisy, gridRow: 43, gridCol: 24 }],
  };
  const decode = vi.fn(async (): Promise<void> => undefined);

  async function render(url: string) {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl(url);
    await settle(fixture);
    return fixture;
  }

  async function settle(fixture: ComponentFixture<App>) {
    fixture.detectChanges();
    // Let the component's asynchronous snapshot and inventory requests settle.
    await new Promise(resolve => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function clickTile(fixture: ComponentFixture<App>, row: number, col: number, community = false) {
    const viewport: HTMLElement = fixture.nativeElement.querySelector('app-iso-garden-world .touch-none');
    const stage = viewport.firstElementChild as HTMLElement;
    const [x, y, scale] = stage.style.transform.match(/-?[\d.]+/g)!.map(Number);
    const center = gridToScreen(row, col, community ? YOUCODE_ISO_BASIS : PERSONAL_ISO_BASIS);
    viewport.dispatchEvent(new MouseEvent('pointerup', {
      clientX: x + center.x * scale, clientY: y + center.y * scale, bubbles: true,
    }));
    fixture.detectChanges();
  }

  function clickButton(fixture: ComponentFixture<App>, label: string) {
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button');
    const button = Array.from(buttons).find(element => element.textContent?.trim().endsWith(label));
    expect(button).toBeDefined();
    button!.click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    decode.mockClear();
    vi.stubGlobal('Image', class {
      src = '';
      decode = decode;
    });
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        {
          provide: BloomtimeApiService,
          useValue: {
            post: async () => ({ user: { id: 1 }, token: 'test' }),
            patch: vi.fn(),
            delete: vi.fn(),
            setAccessToken: vi.fn(),
            get: async (path: string) => path === '/sessions' ? [{
              id: 1, flowerId: 1, durationMinutes: 25, status: 'PAUSED',
              elapsedSeconds: 600, startedAt: null, completedAt: null,
              createdAt: '2026-12-26T10:00:00Z',
            }] : path === '/economy' ? { wallet: { xp: 0, coins: 0 }, inventory: [{ itemId: 'daisy', quantity: 1 }], catalog: [] }
              : path === '/gardens/personal' ? personal : path === '/gardens/3' ? community : [],
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('retains the selected theme and sound service while navigating', async () => {
    const fixture = await render('/focus');
    const theme = TestBed.inject(ThemeService);
    const sound = TestBed.inject(TimerSoundService);
    theme.setPreference('dark');
    await TestBed.inject(Router).navigateByUrl('/marketplace');
    await settle(fixture);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(TestBed.inject(TimerSoundService)).toBe(sound);
    expect(fixture.nativeElement.querySelector('app-theme-toggle button').getAttribute('aria-label')).toBe('Switch to light theme');
    theme.setPreference('system');
    localStorage.removeItem('bloomtime.theme.v1');
  });

  it('keeps completion audio and the message working after leaving the focus page', async () => {
    const fixture = await render('/focus');
    const store = TestBed.inject(GardenStore);
    const active = { ...store.activeSession()!, status: 'RUNNING' as const };
    store.sessions.set([active]);
    const sound = TestBed.inject(TimerSoundService);
    const complete = vi.spyOn(sound, 'complete');
    const settings = fixture.nativeElement.querySelector('app-sound-settings');
    await TestBed.inject(Router).navigateByUrl('/stats');
    await settle(fixture);
    vi.spyOn(TestBed.inject(BloomtimeApiService), 'patch').mockResolvedValueOnce({ ...active, status: 'COMPLETED' });
    await store.completeSession(active.id);
    await settle(fixture);
    expect(complete).toHaveBeenCalledExactlyOnceWith(1, active.id);
    expect(fixture.nativeElement.textContent).toContain('Great work! Time to take a break.');
    expect(fixture.nativeElement.querySelector('app-sound-settings')).toBe(settings);
    await TestBed.inject(Router).navigateByUrl('/focus');
    await settle(fixture);
    expect(complete).toHaveBeenCalledTimes(1);
    clickButton(fixture, 'Dismiss');
    expect(fixture.nativeElement.textContent).not.toContain('Great work! Time to take a break.');
  });

  it('buys an animal and displays its sprite and quantity in inventory without reloading the wallet', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const get = vi.spyOn(api, 'get');
    const post = vi.spyOn(api, 'post');
    const snapshot = {
      wallet: { xp: 1000, availableXp: 0, coins: 100 },
      exchangeRate: { xp: 100, coins: 10 },
      catalog: [{ id: 'duck', assetId: 'duck', name: 'Duck', category: 'ANIMAL', coinPrice: 100, unlockXp: 0 }],
      inventory: [],
    };
    get.mockResolvedValueOnce([]).mockResolvedValueOnce(snapshot);
    const fixture = await render('/marketplace');
    const root: HTMLElement = fixture.nativeElement;
    clickButton(fixture, 'Animals');
    expect(root.querySelector('app-animal-sprite[aria-label="Duck"] svg')).toBeTruthy();
    const wallet = { ...snapshot.wallet, coins: 0 };
    post.mockResolvedValueOnce({ itemId: 'duck', quantity: 1, wallet });
    clickButton(fixture, 'Buy for 100 Bloom Coins');
    await settle(fixture);
    expect(post).toHaveBeenCalledWith('/economy/purchases', { itemId: 'duck', purchaseKey: expect.any(String) });
    expect(root.textContent).toContain('0 Bloom Coins');
    expect(root.textContent).toContain('1 owned');
    expect(get.mock.calls.filter(([path]) => path === '/economy')).toHaveLength(1);
    get.mockResolvedValue({ ...snapshot, wallet, inventory: [{ itemId: 'duck', quantity: 1 }], animals: [duck] });
    await TestBed.inject(Router).navigateByUrl('/inventory');
    await settle(fixture);
    expect(root.querySelector('app-animal-sprite[aria-label="Duck"] svg')).toBeTruthy();
    expect(root.textContent).toContain('1 owned');
    expect(root.textContent).not.toContain('Place in my garden');
    const name = root.querySelector<HTMLInputElement>('[aria-label="Name for Duck #19"]')!;
    name.value = 'Fern';
    vi.mocked(api.patch).mockResolvedValueOnce(undefined);
    name.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(fixture);
    expect(api.patch).toHaveBeenCalledWith('/animals/19/name', { customName: 'Fern' });
    expect(root.textContent).toContain('Place Fern');
  });

  it('previews and confirms XP exchange, then updates the wallet and history without a balance reload', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const get = vi.spyOn(api, 'get');
    const post = vi.spyOn(api, 'post');
    const snapshot = { wallet: { xp: 250, coins: 5, availableXp: 200 }, exchangeRate: { xp: 100, coins: 10 },
      catalog: [], inventory: [] };
    get.mockResolvedValueOnce([]).mockResolvedValueOnce(snapshot);
    const fixture = await render('/marketplace');
    const root: HTMLElement = fixture.nativeElement;
    const dialog = root.querySelector<HTMLDialogElement>('#exchange-title')!.closest('dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    get.mockResolvedValueOnce([]);
    clickButton(fixture, 'Exchange XP');
    await settle(fixture);
    expect(get).toHaveBeenCalledWith('/economy/exchanges');
    const input = root.querySelector<HTMLInputElement>('#exchange-xp')!;
    const confirm = dialog.querySelector<HTMLButtonElement>('.storybook-btn-primary')!;
    input.value = '150';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(confirm.disabled).toBe(true);
    input.value = '200';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(dialog.textContent).toContain('200 XP → 20 Bloom Coins');
    post.mockResolvedValueOnce({ wallet: { xp: 250, coins: 25, availableXp: 0 },
      exchange: { id: 1, xpSpent: 200, coinsEarned: 20, createdAt: '2026-12-26T10:00:00Z' } });
    confirm.click();
    confirm.click();
    await settle(fixture);
    expect(post).toHaveBeenCalledWith('/economy/exchanges', { xp: 200, exchangeKey: expect.any(String) });
    expect(post.mock.calls.filter(([path]) => path === '/economy/exchanges')).toHaveLength(1);
    expect(get.mock.calls.filter(([path]) => path === '/economy')).toHaveLength(1);
    expect(root.textContent).toContain('250 lifetime XP');
    expect(root.textContent).toContain('0 available XP');
    expect(root.textContent).toContain('25 Bloom Coins');
    expect(dialog.textContent).toContain('200 XP → 20 coins');
  });

  it('displays one shared countdown across focus, personal and community gardens, and history', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const store = TestBed.inject(GardenStore);
    fixture.detectChanges();
    await fixture.whenStable();
    for (const url of ['/focus', '/garden', '/garden?visit=2', '/garden?shared=3', '/session-history']) {
      await router.navigateByUrl(url);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(store.activeSession()?.id).toBe(1);
      expect(fixture.nativeElement.textContent.match(/15:00/g)?.length).toBe(1);
    }
  });

  it('keeps visits read-only and ignores responses from a previous garden', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const api = TestBed.inject(BloomtimeApiService);
    const originalGet = api.get.bind(api);
    let finishVisit!: (value: unknown) => void;
    const delayed = new Promise(resolve => { finishVisit = resolve; });
    const garden = { ...personal, id: 1, name: 'My garden' };
    const get = vi.spyOn(api, 'get').mockImplementation(async path => {
      if (path === '/gardens/personal') return garden;
      if (path === '/gardens/personal/2') return delayed;
      if (path === '/gardens/personal/3') return { ...garden, id: 3, name: 'Visitor garden', canEdit: false, role: null };
      return originalGet(path);
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await router.navigateByUrl('/garden');
    await settle(fixture);
    expect(get).toHaveBeenCalledWith('/gardens/personal');
    expect(fixture.nativeElement.querySelector('[title="Plant flowers"]')).toBeTruthy();
    await router.navigateByUrl('/garden?visit=2');
    fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('/gardens/personal/2');
    await router.navigateByUrl('/garden?visit=3&item=daisy');
    fixture.detectChanges();
    finishVisit({ ...garden, id: 2, name: 'Old garden' });
    await settle(fixture);
    expect(fixture.nativeElement.textContent).toContain('Visitor garden');
    expect(fixture.nativeElement.textContent).not.toContain('Old garden');
    expect(fixture.nativeElement.querySelector('[title="Plant flowers"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[title="Settings"]')).toBeNull();
    await router.navigateByUrl('/garden?visit=2&shared=3');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Invalid garden link.');
    expect(get).not.toHaveBeenCalledWith('/gardens/3');
  });

  it('uses the same owner endpoint for both personal links and rejects the retired map', async () => {
    const get = vi.spyOn(TestBed.inject(BloomtimeApiService), 'get');
    const fixture = await render('/garden?map=personal-v1');
    expect(get).toHaveBeenCalledWith('/gardens/personal');
    expect(fixture.nativeElement.querySelector('[title="Plant flowers"]')).toBeTruthy();
    await TestBed.inject(Router).navigateByUrl('/garden?map=youcode-v1');
    await settle(fixture);
    expect(fixture.nativeElement.textContent).toContain('Invalid garden link.');
    expect(fixture.nativeElement.querySelector('[title="Plant flowers"]')).toBeNull();
  });

  const duck = {
    id: 19, ownerId: 1, ownerName: 'Alice', itemId: 'duck', name: 'Duck', customName: 'Pip',
    gardenId: null, gridRow: null, gridCol: null, roamingRadius: 2, anchorX: .5, anchorY: .9,
  };

  it('previews an owned animal before placement and uses the current garden revision for changes', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const get = vi.spyOn(api, 'get');
    const post = vi.spyOn(api, 'post');
    const available = { wallet: { xp: 0, coins: 0 }, inventory: [{ itemId: 'duck', quantity: 1 }], catalog: [], animals: [duck] };
    get.mockResolvedValueOnce([]).mockResolvedValueOnce({ ...personal, objects: [daisy] }).mockResolvedValueOnce(available);
    const fixture = await render('/garden?animal=19');
    const root: HTMLElement = fixture.nativeElement;
    clickTile(fixture, 17, 23);
    expect(root.querySelector('[aria-label="Placement preview"]')).toBeNull();
    clickTile(fixture, 18, 23);
    expect(root.querySelector('[aria-label="Placement preview"]')).toBeTruthy();
    expect(post).not.toHaveBeenCalledWith('/animals/19/placement', expect.anything());
    const placed = { ...duck, gardenId: 2, gridRow: 18, gridCol: 23 };
    post.mockResolvedValueOnce({ ...personal, revision: 4, animals: [placed] });
    clickButton(fixture, 'Confirm placement');
    await settle(fixture);
    expect(post).toHaveBeenCalledWith('/animals/19/placement', { gardenId: 2, revision: 3, row: 18, col: 23 });
    expect(root.querySelector('app-iso-animals svg')).toBeTruthy();
    clickTile(fixture, 18, 23);
    clickButton(fixture, 'Move');
    clickTile(fixture, 19, 23);
    vi.mocked(api.patch).mockResolvedValueOnce({ ...personal, revision: 5, animals: [{ ...placed, gridRow: 19 }] });
    clickButton(fixture, 'Confirm move');
    await settle(fixture);
    expect(api.patch).toHaveBeenCalledWith('/animals/19/placement', { gardenId: 2, revision: 4, row: 19, col: 23 });
    clickTile(fixture, 19, 23);
    vi.mocked(api.delete).mockResolvedValueOnce({ ...personal, revision: 6 });
    clickButton(fixture, 'Return to inventory');
    await settle(fixture);
    expect(api.delete).toHaveBeenCalledWith('/animals/19/placement?gardenId=2&revision=5');
    expect(root.querySelector('app-iso-animals')).toBeNull();
  });

  it('shows a shared animal to a visitor without permission to edit it', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    vi.spyOn(api, 'get').mockResolvedValueOnce([]).mockResolvedValueOnce({
      ...community, role: null, canEdit: false, animals: [{ ...duck, ownerId: 2, gardenId: 3, gridRow: 43, gridCol: 25 }],
    });
    const fixture = await render('/garden?shared=3');
    clickTile(fixture, 43, 25, true);
    const panel: HTMLElement = fixture.nativeElement.querySelector('section[aria-label="Animals"]');
    expect(panel.textContent).toContain('Owned by Alice');
    expect(panel.querySelector('form')).toBeNull();
    expect(panel.textContent).not.toContain('Return to inventory');
    expect(panel.textContent).not.toContain('Move');
  });

  it('inspects a visitor object without inventory or mutation controls', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const get = vi.spyOn(api, 'get');
    get.mockResolvedValueOnce([]).mockResolvedValueOnce({
      ...personal, id: 8, role: null, canEdit: false, objects: [daisy],
    });
    const fixture = await render('/garden?visit=8&item=daisy');
    clickTile(fixture, 17, 23);
    expect(fixture.nativeElement.textContent).toContain('Planted by Alice');
    expect(fixture.nativeElement.textContent).toContain('Read-only visit');
    expect(fixture.nativeElement.querySelector('[aria-label="Zoom in"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[title="Open flower inventory"]')).toBeNull();
    expect(get).not.toHaveBeenCalledWith('/economy');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    clickTile(fixture, 18, 23);
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('app-iso-context-menu')).toBeNull();
  });

  it('plants and returns an item using the latest server revision', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const post = vi.spyOn(api, 'post');
    const fixture = await render('/garden?item=daisy');
    post.mockResolvedValueOnce({ ...personal, revision: 4, objects: [daisy] });
    clickTile(fixture, 17, 23);
    await settle(fixture);
    expect(post).toHaveBeenCalledWith('/gardens/personal/objects', { itemId: 'daisy', row: 17, col: 23, revision: 3 });
    clickTile(fixture, 17, 23);
    clickButton(fixture, 'Remove');
    vi.mocked(api.delete).mockResolvedValueOnce({ ...personal, revision: 5 });
    clickButton(fixture, 'Confirm Return');
    await settle(fixture);
    expect(api.delete).toHaveBeenCalledWith('/gardens/personal/objects/17?revision=4');
    expect(fixture.nativeElement.textContent).not.toContain('Planted by Alice');
  });

  it('reloads a conflicting garden without resubmitting the placement', async () => {
    const api = TestBed.inject(BloomtimeApiService);
    const post = vi.spyOn(api, 'post');
    const get = vi.spyOn(api, 'get');
    const fixture = await render('/garden?item=daisy');
    get.mockResolvedValueOnce({ ...personal, revision: 4, objects: [daisy] });
    post.mockRejectedValueOnce(new BloomtimeApiError('Garden changed', 409));
    clickTile(fixture, 17, 23);
    await settle(fixture);
    expect(post.mock.calls.filter(([path]) => path === '/gardens/personal/objects')).toHaveLength(1);
    expect(get.mock.calls.filter(([path]) => path === '/gardens/personal')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Garden changed');
    clickTile(fixture, 17, 23);
    expect(fixture.nativeElement.textContent).toContain('Planted by Alice');
  });

  it.each(['MEMBER', 'ADMIN', 'OWNER'] as const)('enforces shared %s contribution permissions', async role => {
    const api = TestBed.inject(BloomtimeApiService);
    const get = vi.spyOn(api, 'get');
    get.mockResolvedValueOnce([]).mockResolvedValueOnce({
      ...personal, id: 8, mapKey: 'shared-nature-v1', role,
      objects: [daisy, { ...daisy, id: 18, contributorId: 2, contributorName: 'Bob', gridRow: 18 }],
    });
    const fixture = await render('/garden?shared=8');
    expect(get).toHaveBeenCalledWith('/gardens/8');
    expect(fixture.nativeElement.querySelector('.touch-none img')?.getAttribute('src')).toBe('/assets/gardens/personal-cottage.png');
    clickTile(fixture, 18, 23);
    const actions = () => fixture.nativeElement.querySelector('[role="dialog"]')?.textContent;
    expect(actions()).toContain('Planted by Bob');
    expect(actions()).not.toContain('inventory_2');
    expect(actions()?.includes('open_with')).toBe(role !== 'MEMBER');
    clickTile(fixture, 17, 23);
    expect(actions()).toContain('inventory_2');
    expect(actions()).toContain('open_with');
  });

  it('waits for the official lawn image and ignores a stale decode after navigation', async () => {
    let finish!: () => void;
    decode.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    const fixture = await render('/garden?shared=3');
    const image = () => fixture.nativeElement.querySelector('.touch-none img')?.getAttribute('src');
    expect(image()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('Growing your garden');
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/garden');
    await settle(fixture);
    expect(image()).toBe('/assets/gardens/personal-cottage.png');
    finish();
    await settle(fixture);
    expect(image()).toBe('/assets/gardens/personal-cottage.png');
    await router.navigateByUrl('/garden?shared=3');
    await settle(fixture);
    expect(image()).toBe('/assets/gardens/youcode-lawn.png');
    expect(decode).toHaveBeenCalledTimes(2);
    clickTile(fixture, 43, 24, true);
    expect(fixture.nativeElement.textContent).toContain('Planted by Alice');
  });

  it('retries a failed image without displaying an incorrect background', async () => {
    decode.mockRejectedValueOnce(new Error('offline'));
    const fixture = await render('/garden?shared=3');
    expect(fixture.nativeElement.querySelector('.touch-none img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('background could not load');
    clickButton(fixture, 'Retry');
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('.touch-none img')?.getAttribute('src')).toBe('/assets/gardens/youcode-lawn.png');
  });

  it('does not show a fallback campus while waiting for a shared snapshot', async () => {
    let finish!: (value: GardenSnapshot) => void;
    const pending = new Promise<unknown>(resolve => { finish = resolve; });
    const get = vi.spyOn(TestBed.inject(BloomtimeApiService), 'get');
    get.mockResolvedValueOnce([]).mockResolvedValueOnce(pending);
    const fixture = await render('/garden?shared=3');
    expect(fixture.nativeElement.querySelector('.touch-none img')).toBeNull();
    expect(decode).not.toHaveBeenCalled();
    finish(community);
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('.touch-none img')?.getAttribute('src')).toBe('/assets/gardens/youcode-lawn.png');
  });

  it('loads six discovery previews at a time and reuses them when paging back', async () => {
    const get = vi.spyOn(TestBed.inject(BloomtimeApiService), 'get');
    const summaries = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, ownerName: 'Owner ' + (i + 1) }));
    get.mockImplementation(async path => {
      if (path === '/gardens/personal/discover') return summaries as never;
      if (path.startsWith('/gardens/personal/')) {
        return { ...personal, id: Number(path.split('/').pop()), objects: [daisy] } as never;
      }
      return [] as never;
    });
    const fixture = await render('/shared-gardens');
    const links = () => fixture.nativeElement.querySelectorAll('a[href*="visit="]');
    expect(links()).toHaveLength(6);
    expect(fixture.nativeElement.textContent).toContain('1 planted');
    expect(get).not.toHaveBeenCalledWith('/gardens/personal/7');
    clickButton(fixture, 'Next');
    await settle(fixture);
    expect(links()).toHaveLength(1);
    expect(links()[0].getAttribute('href')).toBe('/garden?visit=7');
    clickButton(fixture, 'Previous');
    await settle(fixture);
    expect(links()).toHaveLength(6);
    expect(get.mock.calls.filter(([path]) => /^\/gardens\/personal\/\d+$/.test(path))).toHaveLength(7);
  });
});
