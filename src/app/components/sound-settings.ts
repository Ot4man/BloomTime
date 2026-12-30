import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TimerSoundService } from '../core/timer-sound.service';

@Component({
  selector: 'app-sound-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="storybook-panel fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] rounded-2xl p-3 text-sm text-[#35452E] shadow-lg">
      <summary class="cursor-pointer font-semibold">Timer sound</summary>
      <div class="mt-3 flex w-56 max-w-full flex-col gap-3">
        <label class="flex items-center gap-2">
          <input type="checkbox" class="accent-[#718F43]" [checked]="sound.enabled()"
            (change)="sound.setEnabled($any($event.target).checked)" />
          Enable completion sound
        </label>
        <label class="flex flex-col gap-1">
          <span>Volume: {{ (sound.volume() * 100).toFixed(0) }}%</span>
          <input type="range" min="0" max="100" step="1" class="w-full accent-[#718F43]"
            [value]="sound.volume() * 100" (input)="sound.setVolume(+$any($event.target).value / 100)" />
        </label>
        <button type="button" class="storybook-btn-primary rounded-full px-4 py-2 disabled:opacity-50"
          [disabled]="!sound.enabled() || sound.volume() === 0" (click)="sound.preview()">Preview gentle bell</button>
        <p class="text-xs text-[#5A6B4F]">A gentle bell marks the end of your focus session.</p>
        @if (sound.unavailable() && sound.enabled()) {
          <p role="status" class="text-xs">Sound is not ready. Try Preview to enable audio in your browser.</p>
        }
      </div>
    </details>
  `,
})
export class SoundSettings {
  protected readonly sound = inject(TimerSoundService);
}
