import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

const STORAGE_KEY = 'bloomtime.sound.v1';
const BIRDSONG_INTERVAL_MS = 2100;

@Injectable({ providedIn: 'root' })
export class TimerSoundService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private context?: AudioContext;
  private readonly played = new Set<string>();
  private repeatTimers: number[] = [];
  private readonly enabledState = signal(true);
  private readonly volumeState = signal(0.5);
  private readonly unavailableState = signal(false);
  readonly enabled = this.enabledState.asReadonly();
  readonly volume = this.volumeState.asReadonly();
  readonly unavailable = this.unavailableState.asReadonly();

  constructor() {
    if (!this.isBrowser) return;
    try {
      const preferences: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (preferences && typeof preferences === 'object') {
        if ('enabled' in preferences && typeof preferences.enabled === 'boolean') {
          this.enabledState.set(preferences.enabled);
        }
        if ('volume' in preferences && typeof preferences.volume === 'number' && Number.isFinite(preferences.volume)) {
          this.volumeState.set(Math.max(0, Math.min(1, preferences.volume)));
        }
      }
    } catch { /* Storage may be unavailable or contain an old, invalid value. */ }

    const unlock = () => { void this.unlock(); };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
      this.stopRepeats();
      void this.context?.close().catch(() => undefined);
    });
  }

  setEnabled(enabled: boolean): void {
    this.enabledState.set(enabled);
    if (!enabled) this.stopRepeats();
    this.persist();
    if (enabled) void this.unlock();
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volumeState.set(Math.max(0, Math.min(1, volume)));
    this.persist();
  }

  private persist(): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: this.enabled(), volume: this.volume() }));
    } catch { /* Keep working for this visit when storage is blocked. */ }
  }

  // Call synchronously from a user gesture; never queue completion sounds for later.
  async unlock(): Promise<boolean> {
    if (!this.isBrowser || !this.enabled()) return false;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') await this.context.resume();
      const ready = this.context.state === 'running';
      this.unavailableState.set(!ready);
      return ready;
    } catch {
      this.unavailableState.set(true);
      return false;
    }
  }

  complete(userId: number, sessionId: number): void {
    const key = `${userId}:${sessionId}`;
    if (this.played.has(key)) return;
    this.played.add(key);
    if (!this.canPlay()) return;
    this.stopRepeats();
    this.playBirdsong();
    for (let repeat = 1; repeat < 3; repeat++) {
      const timer = window.setTimeout(() => {
        this.repeatTimers = this.repeatTimers.filter(pending => pending !== timer);
        if (this.canPlay()) this.playBirdsong();
      }, repeat * BIRDSONG_INTERVAL_MS);
      this.repeatTimers.push(timer);
    }
  }

  private stopRepeats(): void {
    if (this.isBrowser) {
      for (const timer of this.repeatTimers) window.clearTimeout(timer);
    }
    this.repeatTimers = [];
  }

  private canPlay(): boolean {
    if (!this.isBrowser || !this.enabled() || this.volume() === 0) return false;
    if (this.context?.state === 'running') return true;
    this.unavailableState.set(true);
    return false;
  }

  async preview(): Promise<void> {
    if (await this.unlock()) this.playBirdsong();
  }

  private playBirdsong(): void {
    if (!this.isBrowser || !this.enabled() || this.volume() === 0) return;
    const context = this.context;
    if (!context || context.state !== 'running') {
      this.unavailableState.set(true);
      return;
    }
    try {
      const chirps = [
        { offset: 0, startHz: 1480, peakHz: 1930, endHz: 1640, duration: 0.2, strength: 0.12 },
        { offset: 0.23, startHz: 1610, peakHz: 2160, endHz: 1780, duration: 0.19, strength: 0.1 },
        { offset: 0.57, startHz: 1400, peakHz: 1870, endHz: 1580, duration: 0.22, strength: 0.12 },
        { offset: 0.86, startHz: 1730, peakHz: 2280, endHz: 1940, duration: 0.2, strength: 0.09 },
      ];
      for (const chirp of chirps) {
        const start = context.currentTime + chirp.offset;
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(chirp.startHz, start);
        oscillator.frequency.exponentialRampToValueAtTime(chirp.peakHz, start + 0.07);
        oscillator.frequency.exponentialRampToValueAtTime(chirp.endHz, start + chirp.duration);
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(this.volume() * chirp.strength, start + 0.012);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + chirp.duration);
        oscillator.connect(envelope);
        envelope.connect(context.destination);
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
        oscillator.start(start);
        oscillator.stop(start + chirp.duration);
      }
      this.unavailableState.set(false);
    } catch {
      this.unavailableState.set(true);
    }
  }
}
