import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { FlowerSlug } from '../../core/flowers';

/**
 * Handcrafted 2.5D botanical flower sprite rooted directly into the YouCode lawn
 * with a soft ground contact shadow, perspective-friendly proportions, and zero emojis.
 */
@Component({
  selector: 'app-flower-sprite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 64 78"
      fill="none"
      [class]="svgClass()"
      aria-hidden="true"
    >
      <!-- Layer 5: Ground contact shadow matching top-left campus sunlight -->
      <ellipse cx="34" cy="68.5" rx="14.5" ry="4.8" fill="#1F2E21" opacity="0.28" />
      <ellipse cx="32" cy="67.5" rx="10.5" ry="3.4" fill="#5D4433" opacity="0.45" />

      <g [class.animate-campus-sway]="sway()" [style.animationDelay]="swayDelay()">
        @if (slug() === 'rose') {
          <g>
            <path d="M32 66C31.5 55 32.8 46 32 34" stroke="#3E5C42" stroke-width="3.2" stroke-linecap="round" />
            <path d="M32 54C23 51 19 45 22 41C27 42 31 48 32 54Z" fill="#6F9469" />
            <path d="M32 50C41 47 45 41 42 37C37 38 33 44 32 50Z" fill="#8FB085" />
            <g transform="translate(32, 27)">
              <ellipse cx="0" cy="-9" rx="7.5" ry="7.2" fill="#D97396" />
              <ellipse cx="8.5" cy="-3" rx="7.5" ry="7" fill="#E891AE" transform="rotate(40 8.5 -3)" />
              <ellipse cx="-8.5" cy="-3" rx="7.5" ry="7" fill="#E281A2" transform="rotate(-40 -8.5 -3)" />
              <ellipse cx="5.5" cy="6" rx="7" ry="6.2" fill="#F4C6D7" />
              <ellipse cx="-5.5" cy="6" rx="7" ry="6.2" fill="#EEA9C1" />
              <circle cx="0" cy="0" r="8.2" fill="#E793B0" />
              <path d="M-4 -1C-4 -5 3 -5.5 4.2 -1C5.2 3 -1 6 -3.8 2.6C-5.2 0.8 -1.8 -2 1.2 -0.5" stroke="#B65578" stroke-width="1.6" stroke-linecap="round" />
              <circle cx="-1.5" cy="-2" r="1.4" fill="#FFE7F0" opacity="0.7" />
            </g>
          </g>
        } @else if (slug() === 'sunflower') {
          <g>
            <path d="M32 66C31.2 52 33 41 32 28" stroke="#3E5C42" stroke-width="3.6" stroke-linecap="round" />
            <path d="M32 56C20 53 16 45 20 40C26 41 31 48 32 56Z" fill="#5D8458" />
            <path d="M32 49C44 46 48 38 44 33C38 34 33 41 32 49Z" fill="#7DA374" />
            <g transform="translate(32, 23)">
              @for (angle of sunflowerAngles; track angle) {
                <ellipse
                  cx="0"
                  cy="-13"
                  rx="3.7"
                  ry="7.6"
                  [attr.fill]="angle % 60 === 0 ? '#F7C948' : '#E5A629'"
                  [attr.transform]="'rotate(' + angle + ')'"
                />
              }
              <circle cx="0" cy="0" r="8.4" fill="#634022" />
              <circle cx="0" cy="0" r="6.4" fill="#7A5230" opacity="0.5" />
              <circle cx="-2.8" cy="-2" r="1.1" fill="#B58454" />
              <circle cx="2.5" cy="-2.8" r="1" fill="#B58454" />
              <circle cx="0.2" cy="1.8" r="1.1" fill="#B58454" />
              <circle cx="-2.8" cy="2.6" r="0.9" fill="#B58454" />
              <circle cx="3.1" cy="2.1" r="0.9" fill="#B58454" />
            </g>
          </g>
        } @else if (slug() === 'tulip') {
          <g>
            <path d="M32 66C32 55 31.5 46 32 34" stroke="#3E5C42" stroke-width="3.2" stroke-linecap="round" />
            <path d="M31 64C21 56 18 42 23 32C27 40 29 52 31 64Z" fill="#6E9669" />
            <path d="M33 64C43 56 46 42 41 32C37 40 35 52 33 64Z" fill="#8EB186" />
            <g transform="translate(32, 26)">
              <path
                d="M0 13C-12 11 -14 -4 -8.5 -14C-4 -8 -2 -4 0 -13C2 -4 4 -8 8.5 -14C14 -4 12 11 0 13Z"
                fill="#E98DA9"
                stroke="#C96484"
                stroke-width="1.3"
              />
              <path d="M-4.5 10.5C-4.5 -1 0 -9.5 0 -13C0 -9.5 4.5 -1 4.5 10.5Z" fill="#F8CCD9" opacity="0.65" />
            </g>
          </g>
        } @else if (slug() === 'lavender') {
          <g>
            <path d="M32 66L32 23" stroke="#426247" stroke-width="2.6" stroke-linecap="round" />
            <path d="M32 66C28 54 24 44 22 33" stroke="#4E7052" stroke-width="2.2" stroke-linecap="round" />
            <path d="M32 66C36 54 40 44 42 33" stroke="#4E7052" stroke-width="2.2" stroke-linecap="round" />
            <path d="M32 64C23 58 19 52 20 47C25 49 29 56 32 64Z" fill="#88A982" />
            <path d="M32 64C41 58 45 52 44 47C39 49 35 56 32 64Z" fill="#70946B" />
            @for (row of lavenderRows; track row) {
              <ellipse cx="29.3" [attr.cy]="row" rx="3.4" ry="2.4" fill="#8D71B8" />
              <ellipse cx="34.7" [attr.cy]="row + 1.4" rx="3.4" ry="2.4" fill="#C9B7E3" />
            }
            <ellipse cx="32" cy="14" rx="2.9" ry="4" fill="#D8C9E8" />
            @for (row of sideLavenderRows; track row) {
              <ellipse cx="21" [attr.cy]="row" rx="2.8" ry="2.1" fill="#A187CA" />
              <ellipse cx="24.5" [attr.cy]="row + 1.5" rx="2.6" ry="2" fill="#D8C9E8" />
              <ellipse cx="43" [attr.cy]="row" rx="2.8" ry="2.1" fill="#A187CA" />
              <ellipse cx="39.5" [attr.cy]="row + 1.5" rx="2.6" ry="2" fill="#D8C9E8" />
            }
          </g>
        } @else {
          <g>
            <path d="M32 66C32.5 54 31.2 44 32 32" stroke="#3E5C42" stroke-width="2.9" stroke-linecap="round" />
            <path d="M32 57C23 54 20 48 23 44C28 45 31 51 32 57Z" fill="#6F9469" />
            <path d="M32 53C41 50 44 44 41 40C36 41 33 47 32 53Z" fill="#8FB085" />
            <g transform="translate(32, 26)">
              @for (angle of daisyAngles; track angle) {
                <ellipse
                  cx="0"
                  cy="-10.5"
                  rx="3.7"
                  ry="7.2"
                  fill="#FFFDF9"
                  stroke="#DDD3C2"
                  stroke-width="0.9"
                  [attr.transform]="'rotate(' + angle + ')'"
                />
              }
              <circle cx="0" cy="0" r="6" fill="#F2BE3E" />
              <circle cx="-1.6" cy="-1.6" r="1" fill="#D4951F" />
              <circle cx="1.8" cy="1.2" r="0.9" fill="#D4951F" />
            </g>
          </g>
        }
      </g>
    </svg>
  `,
})
export class FlowerSprite {
  readonly slug = input<FlowerSlug>('rose');
  readonly sway = input<boolean>(true);
  readonly swayOffset = input<number>(0);
  readonly sizeClass = input<string>('h-12 w-10');

  protected readonly sunflowerAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  protected readonly daisyAngles = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];
  protected readonly lavenderRows = [18, 24, 30, 36];
  protected readonly sideLavenderRows = [29, 35, 41];

  protected readonly svgClass = computed(() => `${this.sizeClass()} block overflow-visible`);
  protected readonly swayDelay = computed(() => `${(this.swayOffset() % 7) * 0.45}s`);
}
