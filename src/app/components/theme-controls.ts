import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ThemeService, type ThemePreference } from '../core/theme.service';

@Component({
  selector: 'app-theme-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="min-w-0">
      <legend class="mb-2 text-sm font-semibold">Appearance</legend>
      <div class="grid grid-cols-3 gap-1 rounded-xl border border-bloom-line p-1">
        @for (option of options; track option.value) {
          <button type="button" class="theme-option min-h-10 rounded-lg px-2 text-xs font-semibold"
            [attr.aria-pressed]="theme.preference() === option.value"
            (click)="theme.setPreference(option.value)">{{ option.label }}</button>
        }
      </div>
      <p class="mt-2 text-xs text-bloom-ink-soft">{{ theme.preference() === 'system' ? 'Following your device' : 'Selected theme' }} · {{ theme.resolved() === 'dark' ? 'Dark' : 'Light' }}</p>
    </fieldset>
  `,
})
export class ThemeSelector {
  protected readonly theme = inject(ThemeService);
  protected readonly options: { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' },
  ];
}

@Component({
  selector: 'app-theme-toggle',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="flex size-10 shrink-0 items-center justify-center rounded-full border border-bloom-line bg-bloom-cream text-bloom-ink hover:bg-bloom-parchment"
      [attr.aria-label]="theme.resolved() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
      [title]="theme.resolved() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
      (click)="theme.toggle()">
      <mat-icon aria-hidden="true">{{ theme.resolved() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
}
