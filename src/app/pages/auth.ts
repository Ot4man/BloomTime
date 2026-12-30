import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GardenStore } from '../core/garden.store';
import { validateLogin, validateRegistration } from '../core/auth-validation';
import { FlowerSvg } from '../components/flower-svg';

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink, MatIconModule, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto grid max-w-5xl gap-10 px-6 py-12 text-bloom-ink lg:grid-cols-2 lg:items-center">
      <!-- Botanical Welcome Side -->
      <div class="storybook-parchment hidden lg:flex flex-col items-start rounded-[2rem] border-2 border-bloom-ink/18 p-10">
        <app-flower-svg slug="rose" [stage]="5" sizeClass="w-36 h-36" />
        <h2 class="font-display mt-4 text-3xl font-semibold leading-tight text-bloom-ink">
          Your personal garden, always growing with you.
        </h2>
        <p class="mt-3 text-sm leading-relaxed text-bloom-ink-soft">
          Create an account to save every flower you bloom, track focused minutes across the week,
          and keep your progress private to your account.
        </p>
        <ul class="mt-6 space-y-2.5 text-sm text-bloom-forest">
          <li class="flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-bloom-moss">check_circle</mat-icon>
            Save completed flowers to your garden
          </li>
          <li class="flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-bloom-moss">check_circle</mat-icon>
            Track daily and weekly focus progress
          </li>
          <li class="flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-bloom-moss">check_circle</mat-icon>
            Private accounts protected by hashed passwords
          </li>
        </ul>
      </div>

      <!-- Account Form Card -->
      <div class="storybook-panel mx-auto w-full max-w-md rounded-[2rem] p-8">
        <p class="text-sm font-semibold text-bloom-moss">BloomTime Account</p>
        <h1 class="font-display mt-1 text-3xl font-semibold text-bloom-ink">
          {{ mode() === 'register' ? 'Create your account' : 'Sign in' }}
        </h1>
        <p class="mt-2 text-sm text-bloom-ink-soft">
          {{
            mode() === 'register'
              ? 'Start planting flowers and tracking your personal focus progress.'
              : 'Welcome back. Sign in to view your garden and saved progress.'
          }}
        </p>

        <!-- Mode Toggle -->
        <div class="mt-6 flex rounded-full border border-bloom-ink/16 bg-bloom-parchment p-1">
          <button
            type="button"
            (click)="setMode('register')"
            class="flex-1 rounded-full py-2 text-sm font-semibold transition-colors"
            [class.bg-bloom-moss]="mode() === 'register'"
            [class.text-bloom-on-accent]="mode() === 'register'"
            [class.text-bloom-ink-soft]="mode() !== 'register'"
          >
            Create Account
          </button>
          <button
            type="button"
            (click)="setMode('login')"
            class="flex-1 rounded-full py-2 text-sm font-semibold transition-colors"
            [class.bg-bloom-moss]="mode() === 'login'"
            [class.text-bloom-on-accent]="mode() === 'login'"
            [class.text-bloom-ink-soft]="mode() !== 'login'"
          >
            Sign In
          </button>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-4">
          @if (mode() === 'register') {
            <div>
              <label for="displayName" class="block text-sm font-semibold text-bloom-ink">
                Display name
              </label>
              <input
                id="displayName"
                type="text"
                formControlName="displayName"
                autocomplete="name"
                placeholder="Salma Benali"
                class="mt-1.5 w-full rounded-xl border border-bloom-ink/22 bg-bloom-paper px-4 py-2.5 text-sm text-bloom-ink outline-none focus:border-bloom-moss"
              />
            </div>
          }

          <div>
            <label for="email" class="block text-sm font-semibold text-bloom-ink">
              Email address
            </label>
            <input
              id="email"
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="you@example.com"
              class="mt-1.5 w-full rounded-xl border border-bloom-ink/22 bg-bloom-paper px-4 py-2.5 text-sm text-bloom-ink outline-none focus:border-bloom-moss"
            />
          </div>

          <div>
            <label for="password" class="block text-sm font-semibold text-bloom-ink">
              Password
            </label>
            <div class="relative mt-1.5">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                [attr.autocomplete]="mode() === 'register' ? 'new-password' : 'current-password'"
                placeholder="At least 8 characters"
                class="w-full rounded-xl border border-bloom-ink/22 bg-bloom-paper px-4 py-2.5 pr-11 text-sm text-bloom-ink outline-none focus:border-bloom-moss"
              />
              <button
                type="button"
                (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                class="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full text-bloom-ink-soft hover:text-bloom-ink"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                  {{ showPassword() ? 'visibility_off' : 'visibility' }}
                </mat-icon>
              </button>
            </div>
          </div>

          @if (errorMessage()) {
            <p
              role="alert"
              class="rounded-xl bg-bloom-blossom/55 px-4 py-2.5 text-sm text-bloom-danger-ink"
            >
              {{ errorMessage() }}
            </p>
          }

          <button
            type="submit"
            [disabled]="submitting()"
            class="storybook-btn-primary mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold disabled:opacity-60"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
              {{ mode() === 'register' ? 'person_add' : 'login' }}
            </mat-icon>
            {{
              submitting()
                ? 'Please wait...'
                : mode() === 'register'
                  ? 'Create Account'
                  : 'Sign In'
            }}
          </button>
        </form>

        <p class="mt-6 text-center text-xs text-bloom-ink-soft">
          Your account, focus sessions, and garden progress are saved securely to your BloomTime account.
        </p>

        <div class="mt-4 text-center">
          <a routerLink="/" class="text-xs font-semibold text-bloom-forest hover:underline">
            Back to home
          </a>
        </div>
      </div>
    </div>
  `,
})
export class AuthPage {
  private readonly store = inject(GardenStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly mode = signal<'register' | 'login'>('register');
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = new FormGroup({
    displayName: new FormControl('', { nonNullable: true }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected setMode(next: 'register' | 'login'): void {
    this.mode.set(next);
    this.errorMessage.set('');
  }

  protected async submit(): Promise<void> {
    this.errorMessage.set('');
    const { displayName, email, password } = this.form.getRawValue();

    const check =
      this.mode() === 'register'
        ? validateRegistration(displayName, email, password)
        : validateLogin(email, password);

    if (!check.valid) {
      this.errorMessage.set(check.message);
      return;
    }

    this.submitting.set(true);
    try {
      if (this.mode() === 'register') {
        await this.store.register(displayName, email, password);
      } else {
        await this.store.login(email, password);
      }
      const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
      const destination = returnTo?.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : '/garden';
      await this.router.navigateByUrl(destination);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Unable to complete sign-in.',
      );
    } finally {
      this.submitting.set(false);
    }
  }
}
