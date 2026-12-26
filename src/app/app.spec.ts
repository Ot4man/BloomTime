import {TestBed} from '@angular/core/testing';
import {App} from './app';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { BloomtimeApiService } from './core/bloomtime-api.service';
import { GardenStore } from './core/garden.store';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        {
          provide: BloomtimeApiService,
          useValue: {
            post: async () => ({ user: { id: 1 }, token: 'test' }),
            setAccessToken: () => {},
            get: async (path: string) => path === '/sessions' ? [{
              id: 1, flowerId: 1, durationMinutes: 25, status: 'PAUSED',
              elapsedSeconds: 600, startedAt: null, completedAt: null,
              createdAt: '2026-12-26T10:00:00Z',
            }] : { objects: [], wallet: { xp: 0 }, inventory: [], catalog: [] },
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('displays one shared countdown across focus, personal and community gardens, and history', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const store = TestBed.inject(GardenStore);
    fixture.detectChanges();
    await fixture.whenStable();
    for (const url of ['/focus', '/garden', '/garden?shared=3', '/session-history']) {
      await router.navigateByUrl(url);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(store.activeSession()?.id).toBe(1);
      expect(fixture.nativeElement.textContent.match(/15:00/g)?.length).toBe(1);
    }
  });
});
