import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeService, THEME_STORAGE_KEY, parseTheme } from './theme.service';

describe('global theme', () => {
  let listener: (event: { matches: boolean }) => void;
  let dark: boolean;
  const remove = vi.fn();
  beforeEach(() => {
    localStorage.clear();
    dark = false;
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      get matches() { return dark; },
      addEventListener: (_: string, callback: typeof listener) => { listener = callback; },
      removeEventListener: remove,
    })));
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    document.documentElement.style.colorScheme = '';
  });

  it('defaults to System and reacts to device appearance changes', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.preference()).toBe('system');
    expect(theme.resolved()).toBe('light');
    listener({ matches: true });
    expect(theme.resolved()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it.each(['light', 'dark'] as const)('restores explicit %s without following the system', preference => {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
    dark = true;
    const theme = TestBed.inject(ThemeService);
    expect(theme.preference()).toBe(preference);
    listener({ matches: false });
    expect(theme.resolved()).toBe(preference);
  });

  it('persists changes, follows the device again in System and toggles from the resolved theme', () => {
    const theme = TestBed.inject(ThemeService);
    theme.setPreference('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    theme.toggle();
    expect(theme.preference()).toBe('light');
    listener({ matches: true });
    theme.setPreference('system');
    expect(theme.resolved()).toBe('dark');
    theme.toggle();
    expect(theme.preference()).toBe('light');
    TestBed.resetTestingModule();
    expect(TestBed.inject(ThemeService).preference()).toBe('light');
  });

  it('synchronizes another tab and falls back to System when storage is cleared', () => {
    const theme = TestBed.inject(ThemeService);
    window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' }));
    expect(theme.resolved()).toBe('dark');
    window.dispatchEvent(new StorageEvent('storage', { key: 'bloomtime.sound.v1', newValue: 'light' }));
    expect(theme.resolved()).toBe('dark');
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(theme.preference()).toBe('system');
  });

  it.each([null, '', 'invalid', 'DARK', '{}'])('validates stored preference %s', preference => {
    expect(parseTheme(preference)).toBe('system');
  });

  it('handles blocked storage and browsers without matchMedia', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
    vi.stubGlobal('matchMedia', undefined);
    const theme = TestBed.inject(ThemeService);
    expect(theme.resolved()).toBe('light');
    expect(() => theme.setPreference('dark')).not.toThrow();
    expect(theme.resolved()).toBe('dark');
  });

  it('removes device and storage listeners on destruction', () => {
    const removeStorage = vi.spyOn(window, 'removeEventListener');
    TestBed.inject(ThemeService);
    TestBed.resetTestingModule();
    expect(remove).toHaveBeenCalledWith('change', listener);
    expect(removeStorage).toHaveBeenCalledWith('storage', expect.any(Function));
  });

  it('is safe during server rendering and leaves document appearance to the prepaint script', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const theme = TestBed.inject(ThemeService);
    theme.setPreference('dark');
    expect(get).not.toHaveBeenCalled();
    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });
});
