import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerSoundService } from './timer-sound.service';

describe('timer sound', () => {
  const start = vi.fn();
  const stop = vi.fn();
  const frequencyStart = vi.fn();
  const frequencyGlide = vi.fn();
  const resume = vi.fn();
  let state = 'running';
  let peak = vi.fn();
  let contexts = 0;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    state = 'running';
    contexts = 0;
    peak = vi.fn();
    resume.mockImplementation(async () => { state = 'running'; });
    vi.stubGlobal('AudioContext', class {
      constructor() { contexts++; }
      get state() { return state; }
      currentTime = 0;
      destination = {};
      resume = resume;
      close = vi.fn().mockResolvedValue(undefined);
      createOscillator = () => ({
        type: 'sine',
        frequency: { value: 0, setValueAtTime: frequencyStart, exponentialRampToValueAtTime: frequencyGlide },
        connect: vi.fn(), disconnect: vi.fn(), start, stop,
      });
      createGain = () => ({
        gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: peak, exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(), disconnect: vi.fn(),
      });
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('defaults to enabled and persists validated preferences', () => {
    let sound = TestBed.inject(TimerSoundService);
    expect(sound.enabled()).toBe(true);
    expect(sound.volume()).toBe(0.5);
    sound.setVolume(0.23);
    sound.setEnabled(false);
    TestBed.resetTestingModule();
    sound = TestBed.inject(TimerSoundService);
    expect(sound.enabled()).toBe(false);
    expect(sound.volume()).toBe(0.23);
    sound.setVolume(10);
    expect(sound.volume()).toBe(1);
    sound.setVolume(Number.NaN);
    expect(sound.volume()).toBe(1);
  });

  it.each(['{bad json', '{"enabled":"false","volume":"loud"}', 'null', '42'])(
    'falls back to defaults for invalid storage: %s', value => {
      localStorage.setItem('bloomtime.sound.v1', value);
      const sound = TestBed.inject(TimerSoundService);
      expect(sound.enabled()).toBe(true);
      expect(sound.volume()).toBe(0.5);
    },
  );

  it('works when localStorage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
    const sound = TestBed.inject(TimerSoundService);
    expect(() => sound.setEnabled(false)).not.toThrow();
    expect(sound.enabled()).toBe(false);
  });

  it('plays one birdsong per session and allows independent previews at the selected volume', async () => {
    const sound = TestBed.inject(TimerSoundService);
    await sound.unlock();
    sound.setVolume(0.25);
    sound.complete(1, 7);
    sound.complete(1, 7);
    expect(start).toHaveBeenCalledTimes(4);
    expect(frequencyStart).toHaveBeenNthCalledWith(1, 1480, 0);
    expect(frequencyGlide).toHaveBeenNthCalledWith(1, 1930, 0.07);
    expect(peak).toHaveBeenNthCalledWith(1, 0.25 * 0.12, 0.012);
    expect(stop).toHaveBeenNthCalledWith(1, 0.2);
    expect(start).toHaveBeenNthCalledWith(2, 0.23);
    await sound.preview();
    expect(start).toHaveBeenCalledTimes(8);
    sound.complete(1, 8);
    expect(start).toHaveBeenCalledTimes(12);
    expect(contexts).toBe(1);
  });

  it('repeats a confirmed birdsong three times without overlap and stops when disabled', async () => {
    vi.useFakeTimers();
    try {
      const sound = TestBed.inject(TimerSoundService);
      await sound.unlock();
      sound.complete(1, 7);
      sound.complete(1, 7);
      expect(start).toHaveBeenCalledTimes(4);
      await vi.advanceTimersByTimeAsync(2100);
      expect(start).toHaveBeenCalledTimes(8);
      await vi.advanceTimersByTimeAsync(2100);
      expect(start).toHaveBeenCalledTimes(12);
      await vi.advanceTimersByTimeAsync(5000);
      expect(start).toHaveBeenCalledTimes(12);
      sound.complete(1, 8);
      expect(start).toHaveBeenCalledTimes(16);
      sound.setEnabled(false);
      await vi.advanceTimersByTimeAsync(5000);
      expect(start).toHaveBeenCalledTimes(16);
    } finally { vi.useRealTimers(); }
  });

  it('consumes muted completions without replaying them when enabled', async () => {
    const sound = TestBed.inject(TimerSoundService);
    await sound.unlock();
    sound.setEnabled(false);
    sound.complete(1, 7);
    await sound.preview();
    sound.setEnabled(true);
    sound.complete(1, 7);
    sound.setVolume(0);
    sound.complete(1, 8);
    expect(start).not.toHaveBeenCalled();
  });

  it('handles autoplay rejection and never replays a blocked completion', async () => {
    state = 'suspended';
    resume.mockRejectedValueOnce(new Error('NotAllowedError'));
    const sound = TestBed.inject(TimerSoundService);
    expect(await sound.unlock()).toBe(false);
    sound.complete(1, 7);
    expect(sound.unavailable()).toBe(true);
    expect(start).not.toHaveBeenCalled();
    await sound.preview();
    expect(sound.unavailable()).toBe(false);
    sound.complete(1, 7);
    expect(start).toHaveBeenCalledTimes(4);
  });

  it('unlocks on interaction and removes listeners on destruction', async () => {
    const sound = TestBed.inject(TimerSoundService);
    const unlock = vi.spyOn(sound, 'unlock');
    document.dispatchEvent(new Event('pointerdown'));
    document.dispatchEvent(new KeyboardEvent('keydown'));
    expect(unlock).toHaveBeenCalledTimes(2);
    TestBed.resetTestingModule();
    document.dispatchEvent(new Event('pointerdown'));
    expect(unlock).toHaveBeenCalledTimes(2);
  });

  it('degrades gracefully without Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const sound = TestBed.inject(TimerSoundService);
    expect(await sound.unlock()).toBe(false);
    expect(() => sound.complete(1, 7)).not.toThrow();
    expect(sound.unavailable()).toBe(true);
  });

  it('does not access audio or storage during server rendering', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const read = vi.spyOn(Storage.prototype, 'getItem');
    const sound = TestBed.inject(TimerSoundService);
    await sound.unlock();
    sound.complete(1, 7);
    sound.setVolume(0.4);
    expect(contexts).toBe(0);
    expect(read).not.toHaveBeenCalled();
  });
});
