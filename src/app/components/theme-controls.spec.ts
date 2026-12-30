import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import { ThemeSelector, ThemeToggle } from './theme-controls';
import { ThemeService } from '../core/theme.service';

afterEach(() => {
  TestBed.resetTestingModule();
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
});

it('shares accessible selection and quick toggle state', () => {
  const selector = TestBed.createComponent(ThemeSelector);
  const toggle = TestBed.createComponent(ThemeToggle);
  const theme = TestBed.inject(ThemeService);
  theme.setPreference('light');
  selector.detectChanges();
  toggle.detectChanges();
  const buttons: HTMLButtonElement[] = Array.from(selector.nativeElement.querySelectorAll('button'));
  expect(buttons.map(button => button.textContent?.trim())).toEqual(['Light', 'Dark', 'System']);
  buttons[1].click();
  selector.detectChanges();
  toggle.detectChanges();
  expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
  const quick: HTMLButtonElement = toggle.nativeElement.querySelector('button');
  expect(quick.getAttribute('aria-label')).toBe('Switch to light theme');
  quick.click();
  selector.detectChanges();
  expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
});
