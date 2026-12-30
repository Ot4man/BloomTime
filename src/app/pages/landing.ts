import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FlowerSvg } from '../components/flower-svg';
import type { FlowerSlug } from '../core/flowers';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, MatIconModule, FlowerSvg],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-bloom-cream text-bloom-ink">
      <!-- Hero Section -->
      <section class="relative overflow-hidden border-b border-bloom-ink/15">
        <img
          src="/assets/textures/hero-storybook-garden.jpg"
          alt="Hand-painted watercolor morning garden with cherry blossoms, daisies, tulips, and mossy stone path"
          referrerpolicy="no-referrer"
          class="h-[520px] w-full object-cover object-right lg:h-[580px]"
        />
        <div
          class="absolute inset-0 bg-gradient-to-r from-bloom-cream via-bloom-cream/92 via-44% to-transparent to-78%"
        ></div>
        <div class="absolute inset-0 mx-auto flex max-w-6xl items-center px-6">
          <div class="max-w-xl">
            <p class="inline-flex items-center gap-1.5 text-sm font-semibold text-bloom-moss">
              <mat-icon class="!h-[16px] !w-[16px] !text-[16px]">eco</mat-icon>
              Your cozy isometric focus garden
            </p>
            <h1
              class="font-display mt-3 text-4xl font-semibold leading-[1.08] tracking-tight text-bloom-ink sm:text-5xl lg:text-[3.5rem] text-balance"
            >
              Grow Your Focus, One Flower at a Time.
            </h1>
            <p class="mt-5 max-w-md text-base leading-relaxed text-bloom-ink-soft">
              Replace harsh countdown clocks with a hand-painted botanical campus. Pick a flower,
              focus calmly, and watch your YouCode Youssoufia garden come alive one bloom at a time.
            </p>
            <div class="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                routerLink="/garden"
                class="storybook-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">yard</mat-icon>
                Start Growing
              </a>
              <a
                routerLink="/focus"
                class="inline-flex items-center gap-2 rounded-full border border-bloom-ink/25 bg-bloom-parchment/90 px-6 py-3.5 text-sm font-semibold text-bloom-ink transition-colors hover:bg-bloom-cream"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-bloom-moss">timer</mat-icon>
                Focus Timer
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- Features Trio -->
      <section class="mx-auto max-w-6xl px-6 py-20">
        <div class="grid gap-8 md:grid-cols-3">
          <div class="storybook-card rounded-[1.75rem] p-7">
            <p class="font-mono-num text-xs font-semibold text-bloom-moss">01</p>
            <h2 class="font-display mt-2 text-xl font-semibold text-bloom-ink">
              Hand-painted botanical world
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-bloom-ink-soft">
              A cozy watercolor YouCode Youssoufia campus that starts completely empty—every flower,
              tree, and decoration is placed by you.
            </p>
          </div>
          <div class="storybook-card rounded-[1.75rem] p-7">
            <p class="font-mono-num text-xs font-semibold text-bloom-moss">02</p>
            <h2 class="font-display mt-2 text-xl font-semibold text-bloom-ink">
              Timestamp-accurate timer
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-bloom-ink-soft">
              Built with real start timestamps and accumulated seconds, so pausing, resuming, or
              refreshing never interrupts your growth.
            </p>
          </div>
          <div class="storybook-card rounded-[1.75rem] p-7">
            <p class="font-mono-num text-xs font-semibold text-bloom-moss">03</p>
            <h2 class="font-display mt-2 text-xl font-semibold text-bloom-ink">
              A living seed journal
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-bloom-ink-soft">
              Explore starter wildflowers, cherry blossoms, olives, ponds, and cozy wooden benches
              unlockable as your focus XP grows.
            </p>
          </div>
        </div>
      </section>

      <!-- Interactive Five-Stage Growth Showcase -->
      <section class="storybook-parchment border-y border-bloom-ink/15 py-20">
        <div class="mx-auto max-w-6xl px-6">
          <div class="flex flex-wrap items-end justify-between gap-6">
            <div class="max-w-lg">
              <h2 class="font-display text-3xl font-semibold text-bloom-ink">
                Watch every minute take root
              </h2>
              <p class="mt-2 text-sm leading-relaxed text-bloom-ink-soft">
                Preview how each flower moves gracefully from resting seed to full blossom as
                your focus session unfolds.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1 rounded-full border border-bloom-ink/20 bg-bloom-cream p-1">
              @for (item of previewFlowers; track item.slug) {
                <button
                  type="button"
                  (click)="previewSlug.set(item.slug)"
                  class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  [class.bg-bloom-moss]="previewSlug() === item.slug"
                  [class.text-bloom-on-accent]="previewSlug() === item.slug"
                  [class.text-bloom-ink-soft]="previewSlug() !== item.slug"
                >
                  {{ item.label }}
                </button>
              }
            </div>
          </div>

          <div class="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            @for (stageInfo of stages; track stageInfo.stage) {
              <div class="storybook-card flex flex-col items-center rounded-3xl p-5 text-center">
                <app-flower-svg
                  [slug]="previewSlug()"
                  [stage]="stageInfo.stage"
                  sizeClass="w-28 h-28"
                  [sway]="stageInfo.stage >= 4"
                />
                <p class="font-mono-num mt-2 text-xs text-bloom-moss">{{ stageInfo.range }}</p>
                <p class="font-display mt-0.5 text-base font-semibold text-bloom-ink">
                  {{ stageInfo.name }}
                </p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- How It Works Split -->
      <section class="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-stretch">
        <div class="flex flex-col justify-center">
          <h2 class="font-display text-3xl font-semibold text-bloom-ink">
            How BloomTime works
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-bloom-ink-soft">
            A calm three-step ritual designed to protect deep attention without loud alarms
            or cluttered dashboards.
          </p>
          <ol class="mt-8 space-y-6">
            <li class="flex gap-4 border-t border-bloom-ink/15 pt-5">
              <span class="font-mono-num text-sm font-semibold text-bloom-moss">01</span>
              <div>
                <h3 class="font-display text-lg font-semibold text-bloom-ink">Select your flower</h3>
                <p class="mt-1 text-sm text-bloom-ink-soft">
                  Match your mood or task with Daisy, Tulip, Lavender, Rose, Sunflower, and more.
                </p>
              </div>
            </li>
            <li class="flex gap-4 border-t border-bloom-ink/15 pt-5">
              <span class="font-mono-num text-sm font-semibold text-bloom-moss">02</span>
              <div>
                <h3 class="font-display text-lg font-semibold text-bloom-ink">
                  Focus for 5, 15, or 25 minutes
                </h3>
                <p class="mt-1 text-sm text-bloom-ink-soft">
                  Pause freezes growth immediately. Resume continues smoothly from your saved
                  progress.
                </p>
              </div>
            </li>
            <li class="flex gap-4 border-t border-bloom-ink/15 pt-5">
              <span class="font-mono-num text-sm font-semibold text-bloom-moss">03</span>
              <div>
                <h3 class="font-display text-lg font-semibold text-bloom-ink">
                  Plant on your campus lawn
                </h3>
                <p class="mt-1 text-sm text-bloom-ink-soft">
                  Click any empty grass tile around YouCode Youssoufia to plant, rearrange, and
                  curate your personal storybook garden.
                </p>
              </div>
            </li>
          </ol>
        </div>
        <div class="overflow-hidden rounded-[2rem] border-2 border-bloom-ink/20 bg-bloom-parchment shadow-sm">
          <img
            src="/assets/textures/seed-journal-storybook.jpg"
            alt="Overhead watercolor botanical seed journal resting on parchment with pressed petals"
            referrerpolicy="no-referrer"
            class="h-full min-h-[340px] w-full object-cover"
          />
        </div>
      </section>
    </div>
  `,
})
export class LandingPage {
  protected readonly previewSlug = signal<FlowerSlug>('rose');

  protected readonly previewFlowers: { slug: FlowerSlug; label: string }[] = [
    { slug: 'rose', label: 'Rose' },
    { slug: 'sunflower', label: 'Sunflower' },
    { slug: 'tulip', label: 'Tulip' },
    { slug: 'daisy', label: 'Daisy' },
    { slug: 'lavender', label: 'Lavender' },
  ];

  protected readonly stages: { stage: 1 | 2 | 3 | 4 | 5; name: string; range: string }[] = [
    { stage: 1, name: 'Seed', range: '0–19%' },
    { stage: 2, name: 'Sprout', range: '20–39%' },
    { stage: 3, name: 'Growing Plant', range: '40–69%' },
    { stage: 4, name: 'Flower Bud', range: '70–99%' },
    { stage: 5, name: 'Fully Bloomed', range: '100%' },
  ];
}
