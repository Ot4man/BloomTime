import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TimerSoundService } from '../core/timer-sound.service';
import { ThemeSelector } from './theme-controls';

@Component({
  selector: 'app-sound-settings',
  imports: [ThemeSelector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details [class.garden-settings]="gardenWorld()" class="storybook-panel fixed bottom-4 right-4 z-40 max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl p-3 text-sm text-bloom-ink shadow-lg">
      <summary class="cursor-pointer font-semibold">Settings</summary>
      <div class="mt-3 flex w-56 max-w-full flex-col gap-3">
        <app-theme-selector />
        <h2 class="border-t border-bloom-line pt-3 font-semibold">Timer sound</h2>
        <label class="flex items-center gap-2">
          <input type="checkbox" class="accent-bloom-moss" [checked]="sound.enabled()"
            (change)="sound.setEnabled($any($event.target).checked)" />
          Enable completion sound
        </label>
        <label class="flex flex-col gap-1">
          <span>Volume: {{ (sound.volume() * 100).toFixed(0) }}%</span>
          <input type="range" min="0" max="100" step="1" class="w-full accent-bloom-moss"
            [value]="sound.volume() * 100" (input)="sound.setVolume(+$any($event.target).value / 100)" />
        </label>
        <button type="button" class="storybook-btn-primary rounded-full px-4 py-2 disabled:opacity-50"
          [disabled]="!sound.enabled() || sound.volume() === 0" (click)="sound.preview()">Preview gentle bell</button>
        <p class="text-xs text-bloom-ink-soft">A gentle bell marks the end of your focus session.</p>
        @if (sound.unavailable() && sound.enabled()) {
          <p role="status" class="text-xs">Sound is not ready. Try Preview to enable audio in your browser.</p>
        }
      </div>
    </details>
  `,
})
export class SoundSettings {
  readonly gardenWorld = input(false);
  protected readonly sound = inject(TimerSoundService);
}
