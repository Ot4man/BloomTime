import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { GardenStore } from './core/garden.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-[#FFF5DF] text-[#35452E]">
      @if (!isGardenWorld()) {
        <header class="sticky top-0 z-30 border-b border-[#35452E]/18 bg-[#FFF5DF]/94 backdrop-blur-sm">
          <div class="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
            <a
              routerLink="/"
              class="font-display flex items-center gap-2 text-xl font-semibold tracking-tight text-[#35452E] whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#718F43]">eco</mat-icon>
              BloomTime
            </a>

            <nav class="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A6B4F]">
              <a
                routerLink="/garden"
                routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-[#35452E]"
              >
                My Garden
              </a>
              <a
                routerLink="/select"
                routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-[#35452E]"
              >
                Flowers
              </a>
              <a
                routerLink="/focus"
                routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-[#35452E]"
              >
                Focus Timer
              </a>
              <a
                routerLink="/collection"
                routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-[#35452E]"
              >
                Collection
              </a>
              <a
                routerLink="/stats"
                routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2"
                class="whitespace-nowrap shrink-0 transition-colors hover:text-[#35452E]"
              >
                Statistics
              </a>
              <a routerLink="/marketplace" routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2" class="whitespace-nowrap transition-colors hover:text-[#35452E]">Marketplace</a>
              <a routerLink="/shared-gardens" routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2" class="whitespace-nowrap transition-colors hover:text-[#35452E]">Shared</a>
              <a routerLink="/session-history" routerLinkActive="text-[#35452E] underline underline-offset-8 decoration-[#718F43] decoration-2" class="whitespace-nowrap transition-colors hover:text-[#35452E]">History</a>
            </nav>

            <div class="flex items-center gap-2 shrink-0">
              @if (store.isAuthenticated()) {
                <button
                  type="button"
                  (click)="signOut()"
                  class="inline-flex items-center gap-1.5 rounded-full border border-[#35452E]/25 bg-[#F4E7CA]/60 px-4 py-2 text-sm font-medium text-[#35452E] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F4E7CA]"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">logout</mat-icon>
                  Sign Out
                </button>
              } @else {
                <a
                  routerLink="/auth"
                  class="storybook-btn-primary rounded-full px-5 py-2 text-sm font-medium whitespace-nowrap shrink-0"
                >
                  Sign In
                </a>
              }
              <button
                type="button"
                (click)="toggleMobileMenu()"
                [attr.aria-expanded]="mobileOpen()"
                aria-label="Toggle navigation menu"
                class="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#35452E]/25 text-[#35452E]"
              >
                <mat-icon>{{ mobileOpen() ? 'close' : 'menu' }}</mat-icon>
              </button>
            </div>
          </div>

          @if (mobileOpen()) {
            <nav class="md:hidden border-t border-[#35452E]/15 bg-[#F4E7CA] px-6 py-4 flex flex-col gap-3 text-sm font-medium text-[#35452E]">
              <a routerLink="/garden" (click)="closeMobileMenu()" class="py-1">My Garden</a>
              <a routerLink="/select" (click)="closeMobileMenu()" class="py-1">Flowers</a>
              <a routerLink="/focus" (click)="closeMobileMenu()" class="py-1">Focus Timer</a>
              <a routerLink="/collection" (click)="closeMobileMenu()" class="py-1">Collection</a>
              <a routerLink="/stats" (click)="closeMobileMenu()" class="py-1">Statistics</a>
              <a routerLink="/marketplace" (click)="closeMobileMenu()" class="py-1">Marketplace</a>
              <a routerLink="/shared-gardens" (click)="closeMobileMenu()" class="py-1">Shared Gardens</a>
              <a routerLink="/session-history" (click)="closeMobileMenu()" class="py-1">Focus History</a>
              @if (store.isAuthenticated()) {
                <button type="button" (click)="signOut()" class="py-1 text-left">Sign Out</button>
              } @else {
                <a routerLink="/auth" (click)="closeMobileMenu()" class="py-1">Sign In</a>
              }
            </nav>
          }
        </header>
      }

      <main class="flex-1">
        <router-outlet />
      </main>

      @if (!isGardenWorld()) {
        <footer class="border-t border-[#35452E]/15 bg-[#F4E7CA]/65 py-10">
          <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-[#5A6B4F] sm:flex-row">
            <span class="font-display text-base font-medium text-[#35452E]">BloomTime</span>
            <p>Grow your focus. Bloom your campus.</p>
            <div class="flex items-center gap-5">
              <a routerLink="/garden" class="hover:text-[#35452E]">Garden</a>
              <a routerLink="/focus" class="hover:text-[#35452E]">Focus Timer</a>
              <a routerLink="/stats" class="hover:text-[#35452E]">Statistics</a>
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

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly isGardenWorld = computed(() =>
    this.currentUrl().startsWith('/garden'),
  );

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
