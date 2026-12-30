import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';
export const THEME_STORAGE_KEY = 'bloomtime.theme.v1';

export function parseTheme(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly preferenceState = signal<ThemePreference>('system');
  private readonly systemDark = signal(false);
  private media?: MediaQueryList;
  readonly preference = this.preferenceState.asReadonly();
  readonly resolved = computed<'light' | 'dark'>(() => {
    const preference = this.preference();
    return preference === 'system' ? (this.systemDark() ? 'dark' : 'light') : preference;
  });

  constructor() {
    if (!this.isBrowser) return;
    try { this.preferenceState.set(parseTheme(localStorage.getItem(THEME_STORAGE_KEY))); } catch { /* Use system without storage. */ }
    if (typeof window.matchMedia === 'function') {
      this.media = window.matchMedia('(prefers-color-scheme: dark)');
      this.systemDark.set(this.media.matches);
    }
    const onSystemChange = (event: MediaQueryListEvent) => {
      this.systemDark.set(event.matches);
      this.apply();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        this.preferenceState.set(parseTheme(event.newValue));
        this.apply();
      }
    };
    this.media?.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
    this.apply();
    inject(DestroyRef).onDestroy(() => {
      this.media?.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    });
  }

  setPreference(value: ThemePreference): void {
    this.preferenceState.set(parseTheme(value));
    if (!this.isBrowser) return;
    try { localStorage.setItem(THEME_STORAGE_KEY, this.preference()); } catch { /* Retain preference for this visit. */ }
    this.apply();
  }

  toggle(): void {
    this.setPreference(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  private apply(): void {
    this.document.documentElement.dataset['theme'] = this.resolved();
    this.document.documentElement.style.colorScheme = this.resolved();
  }
}
