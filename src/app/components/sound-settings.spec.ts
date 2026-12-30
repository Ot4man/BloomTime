import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { SoundSettings } from './sound-settings';
import { TimerSoundService } from '../core/timer-sound.service';

afterEach(() => {
  TestBed.resetTestingModule();
  localStorage.clear();
});

it('offers accessible controls for enabled state, volume and preview', () => {
  const fixture = TestBed.createComponent(SoundSettings);
  const sound = TestBed.inject(TimerSoundService);
  const preview = vi.spyOn(sound, 'preview').mockResolvedValue(undefined);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const enabled = root.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  const volume = root.querySelector<HTMLInputElement>('input[type=range]')!;
  const button = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Preview gentle bell'))!;
  expect(enabled.checked).toBe(true);
  volume.value = '30';
  volume.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(sound.volume()).toBe(0.3);
  expect(root.textContent).toContain('Volume: 30%');
  button.click();
  expect(preview).toHaveBeenCalledTimes(1);
  enabled.checked = false;
  enabled.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(sound.enabled()).toBe(false);
  expect(button.disabled).toBe(true);
  expect(localStorage.getItem('bloomtime.sound.v1')).toContain('"enabled":false');
});
