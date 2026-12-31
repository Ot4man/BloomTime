import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

const STORAGE_KEY = 'bloomtime.sound.v1';
const BELL_INTERVAL_MS = 2100;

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
    this.playBell();
    for (let repeat = 1; repeat < 3; repeat++) {
      const timer = window.setTimeout(() => {
        this.repeatTimers = this.repeatTimers.filter(pending => pending !== timer);
        if (this.canPlay()) this.playBell();
      }, repeat * BELL_INTERVAL_MS);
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
    if (await this.unlock()) this.playBell();
  }

  private playBell(): void {
    if (!this.isBrowser || !this.enabled() || this.volume() === 0) return;
    const context = this.context;
    if (!context || context.state !== 'running') {
      this.unavailableState.set(true);
      return;
    }
    try {
      // A soft bell strike with a short attack and three naturally decaying partials.
      const start = context.currentTime;
      for (const [frequency, strength] of [[660, 0.18], [1324, 0.045], [1848, 0.018]]) {
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(this.volume() * strength, start + 0.025);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + 1.05);
        oscillator.connect(envelope);
        envelope.connect(context.destination);
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
        oscillator.start(start);
        oscillator.stop(start + 1.1);
      }
      this.unavailableState.set(false);
    } catch {
      this.unavailableState.set(true);
    }
  }
}
