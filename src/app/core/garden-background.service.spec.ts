import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { GardenBackgroundService, PERSONAL_NIGHT_IMAGE_PATH, YOUCODE_NIGHT_IMAGE_PATH } from './garden-background.service';
import { PERSONAL_GARDEN_IMAGE_PATH, YOUCODE_GARDEN_IMAGE_PATH } from './isometric-world';

afterEach(() => { TestBed.resetTestingModule(); vi.unstubAllGlobals(); });

it('uses the original day scenes and the supplied night scenes for their matching gardens', async () => {
  const decode = vi.fn().mockResolvedValue(undefined);
  const paths: string[] = [];
  vi.stubGlobal('Image', class { set src(path: string) { paths.push(path); } decode = decode; });
  const backgrounds = TestBed.inject(GardenBackgroundService);
  expect(await backgrounds.path(false, false)).toBe(PERSONAL_GARDEN_IMAGE_PATH);
  expect(await backgrounds.path(true, false)).toBe(YOUCODE_GARDEN_IMAGE_PATH);
  expect(await backgrounds.path(false, true)).toBe(PERSONAL_NIGHT_IMAGE_PATH);
  expect(await backgrounds.path(true, true)).toBe(YOUCODE_NIGHT_IMAGE_PATH);
  expect(await backgrounds.path(false, true)).toBe(PERSONAL_NIGHT_IMAGE_PATH);
  expect(paths).toEqual([PERSONAL_NIGHT_IMAGE_PATH, YOUCODE_NIGHT_IMAGE_PATH]);
});

it('uses the original day image if night preload fails', async () => {
  vi.stubGlobal('Image', class { src = ''; decode = vi.fn().mockRejectedValue(new Error('offline')); });
  const backgrounds = TestBed.inject(GardenBackgroundService);
  expect(await backgrounds.path(false, true)).toBe(PERSONAL_GARDEN_IMAGE_PATH);
});

it('shares day and night image decoding and retries a failed image', async () => {
  const decode = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const paths: string[] = [];
  vi.stubGlobal('Image', class { set src(path: string) { paths.push(path); } decode = decode; });
  const backgrounds = TestBed.inject(GardenBackgroundService);
  await expect(backgrounds.preloadDay(false)).rejects.toThrow('The garden background could not load.');
  await backgrounds.preloadDay(false);
  await backgrounds.preloadDay(false);
  expect(paths).toEqual([PERSONAL_GARDEN_IMAGE_PATH, PERSONAL_GARDEN_IMAGE_PATH]);
  expect(decode).toHaveBeenCalledTimes(2);
});
