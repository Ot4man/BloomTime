import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { GardenStore } from './core/garden.store';
import { SoundSettings } from './components/sound-settings';
import { ThemeToggle } from './components/theme-controls';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, SoundSettings, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-bloom-cream text-bloom-ink">
      @if (!isGardenWorld()) {
        <header class="sticky top-0 z-30 border-b border-bloom-ink/18 bg-bloom-cream/94 backdrop-blur-sm">
          <div class="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-4 xl:gap-4">
            <a
              routerLink="/"
              class="font-display flex items-center gap-2 text-xl font-semibold tracking-tight text-bloom-ink whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5 text-bloom-moss">eco</mat-icon>
              BloomTime
            </a>

            <nav class="hidden xl:flex items-center gap-3 text-sm font-medium text-bloom-ink-soft">
              <a
                routerLink="/garden"
                routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-bloom-ink"
              >
                My Garden
              </a>
              <a
                routerLink="/select"
                routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-bloom-ink"
              >
                Flowers
              </a>
              <a
                routerLink="/focus"
                routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-bloom-ink"
              >
                Focus Timer
              </a>
              <a
                routerLink="/collection"
                routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-bloom-ink"
              >
                Collection
              </a>
              <a
                routerLink="/stats"
                routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-bloom-ink"
              >
                Statistics
              </a>
              <a routerLink="/marketplace" routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2" class="whitespace-nowrap transition-colors hover:text-bloom-ink">Marketplace</a>
              <a routerLink="/shared-gardens" routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2" class="whitespace-nowrap transition-colors hover:text-bloom-ink">Shared</a>
              <a routerLink="/session-history" routerLinkActive="text-bloom-ink underline underline-offset-8 decoration-bloom-moss decoration-2" class="whitespace-nowrap transition-colors hover:text-bloom-ink">History</a>
            </nav>

            <div class="flex items-center gap-2 shrink-0">
              <app-theme-toggle />
              @if (store.isAuthenticated()) {
                <a routerLink="/profile" class="hidden rounded-full px-2 py-2 text-sm font-semibold hover:bg-bloom-parchment sm:inline-flex">Profile</a>
                @if (store.currentUser()?.role === 'ADMIN') {
                  <a routerLink="/admin" class="hidden rounded-full px-2 py-2 text-sm font-semibold hover:bg-bloom-parchment sm:inline-flex">Admin</a>
                }
                <button
                  type="button"
                  (click)="signOut()"
                  class="hidden items-center gap-1.5 rounded-full border border-bloom-ink/25 bg-bloom-parchment/60 px-4 py-2 text-sm font-medium text-bloom-ink whitespace-nowrap shrink-0 transition-colors hover:bg-bloom-parchment sm:inline-flex"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">logout</mat-icon>
                  Sign Out
                </button>
              } @else {
                <a
                  routerLink="/auth"
                  class="storybook-btn-primary hidden rounded-full px-5 py-2 text-sm font-medium whitespace-nowrap shrink-0 sm:inline-flex"
                >
                  Sign In
                </a>
              }
              <button
                type="button"
                (click)="toggleMobileMenu()"
                [attr.aria-expanded]="mobileOpen()"
                aria-label="Toggle navigation menu"
                class="xl:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-bloom-ink/25 text-bloom-ink"
              >
                <mat-icon>{{ mobileOpen() ? 'close' : 'menu' }}</mat-icon>
              </button>
            </div>
          </div>

          @if (mobileOpen()) {
            <nav class="xl:hidden border-t border-bloom-ink/15 bg-bloom-parchment px-6 py-4 flex flex-col gap-3 text-sm font-medium text-bloom-ink">
              <a routerLink="/garden" (click)="closeMobileMenu()" class="py-1">My Garden</a>
              <a routerLink="/select" (click)="closeMobileMenu()" class="py-1">Flowers</a>
              <a routerLink="/focus" (click)="closeMobileMenu()" class="py-1">Focus Timer</a>
              <a routerLink="/collection" (click)="closeMobileMenu()" class="py-1">Collection</a>
              <a routerLink="/stats" (click)="closeMobileMenu()" class="py-1">Statistics</a>
              <a routerLink="/marketplace" (click)="closeMobileMenu()" class="py-1">Marketplace</a>
              <a routerLink="/shared-gardens" (click)="closeMobileMenu()" class="py-1">Shared Gardens</a>
              <a routerLink="/session-history" (click)="closeMobileMenu()" class="py-1">Focus History</a>
              @if (store.isAuthenticated()) {
                <a routerLink="/profile" (click)="closeMobileMenu()" class="py-1">Profile</a>
                @if (store.currentUser()?.role === 'ADMIN') {
                  <a routerLink="/admin" (click)="closeMobileMenu()" class="py-1">Admin</a>
                }
                <button type="button" (click)="signOut()" class="py-1 text-left">Sign Out</button>
              } @else {
                <a routerLink="/auth" (click)="closeMobileMenu()" class="py-1">Sign In</a>
              }
            </nav>
          }
        </header>
      }

      @if (store.activeSession() && !isGardenWorld() && !isFocusPage()) {
        <a routerLink="/focus" class="sticky top-0 z-30 self-center rounded-full bg-bloom-inverse px-4 py-2 text-sm text-bloom-on-accent shadow">
          {{ store.activeSession()?.status === 'PAUSED' ? 'Paused' : 'Focusing' }}
          <span class="font-mono-num">{{ store.countdown() }}</span>
        </a>
      }
      <dialog #replacementDialog aria-labelledby="replace-title" aria-describedby="replace-description"
        class="m-auto w-[min(92vw,26rem)] rounded-2xl bg-bloom-cream p-6 text-bloom-ink backdrop:bg-black/40"
        (cancel)="store.replacement.set(null)">
        <h2 id="replace-title" class="font-display text-xl font-semibold">Start a new focus session?</h2>
        <p id="replace-description" class="my-4">
          You must cancel your current session first. Cancelling earns no XP or coins.
        </p>
        <div class="flex flex-wrap gap-3">
          <button type="button" class="rounded-full border px-4 py-2"
            (click)="store.replacement.set(null)">Keep current session</button>
          <button type="button" class="storybook-btn-primary rounded-full px-4 py-2"
            (click)="store.confirmReplacement()">Cancel and start new</button>
        </div>
      </dialog>
      <main class="flex-1">
        @if (store.lastCompleted()) {
          <div role="status" class="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-lg flex-wrap items-center justify-center gap-3 rounded-2xl border border-bloom-moss/40 bg-bloom-success p-4 text-center text-bloom-ink shadow-lg">
            <p>Great work! Time to take a break.</p>
            <button type="button" class="rounded-full border border-bloom-ink/25 px-3 py-1 text-xs"
              (click)="store.clearLastCompleted()" aria-label="Dismiss completion message">Dismiss</button>
          </div>
        }
        <router-outlet />
      </main>
      <app-sound-settings [gardenWorld]="isGardenWorld()" />

      @if (!isGardenWorld()) {
        <footer class="border-t border-bloom-ink/15 bg-bloom-parchment/65 py-10">
          <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-bloom-ink-soft sm:flex-row">
            <span class="font-display text-base font-medium text-bloom-ink">BloomTime</span>
            <p>Grow your focus. Bloom your campus.</p>
            <div class="flex items-center gap-5">
              <a routerLink="/garden" class="hover:text-bloom-ink">Garden</a>
              <a routerLink="/focus" class="hover:text-bloom-ink">Focus Timer</a>
              <a routerLink="/stats" class="hover:text-bloom-ink">Statistics</a>
            </div>
          </div>
        </footer>
      }
    </div>
  `,
})
export class App {
  protected readonly store = inject(GardenStore);
  private readonly router = inject(Router);
  protected readonly mobileOpen = signal(false);
  private readonly replacementDialog = viewChild<ElementRef<HTMLDialogElement>>('replacementDialog');

  constructor() {
    effect(() => {
      const dialog = this.replacementDialog()?.nativeElement;
      if (!dialog) return;
      if (this.store.replacement()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  private readonly path = computed(() => this.currentUrl().split(/[?#]/)[0]);
  protected readonly isGardenWorld = computed(() => this.path() === '/garden');
  protected readonly isFocusPage = computed(() => this.path() === '/focus');

  protected toggleMobileMenu(): void {
    this.mobileOpen.update((v) => !v);
  }

  protected closeMobileMenu(): void {
    this.mobileOpen.set(false);
  }

  protected signOut(): void {
    this.closeMobileMenu();
    void this.finishSignOut();
  }

  private async finishSignOut(): Promise<void> {
    try {
      await this.store.logout();
    } catch (error) {
      console.error('Could not clear the BloomTime browser session.', error);
    } finally {
      await this.router.navigateByUrl('/');
    }
  }
}
