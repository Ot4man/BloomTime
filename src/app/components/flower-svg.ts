import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BLOOM_FLOWERS, type FlowerSlug } from '../core/flowers';

@Component({
  selector: 'app-flower-svg',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 180 180"
      fill="none"
      [class]="svgClasses()"
      role="img"
      [attr.aria-label]="ariaText()"
    >
      <!-- Warm terracotta saucer & rich soil -->
      <ellipse cx="90" cy="154" rx="46" ry="12" fill="#E6D2BE" />
      <ellipse cx="90" cy="151" rx="35" ry="8.5" fill="#8B6850" />
      <ellipse cx="90" cy="149.5" rx="28" ry="5.5" fill="#70513C" opacity="0.45" />

      @if (stage() === 1) {
        <g>
          <ellipse
            cx="90"
            cy="146"
            rx="7.5"
            ry="10.5"
            transform="rotate(-16 90 146)"
            fill="#B78C61"
          />
          <path
            d="M87 139C91 143 92 148 89 153"
            stroke="#7A5638"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <circle cx="80" cy="149" r="2" fill="#A8825E" opacity="0.6" />
          <circle cx="101" cy="150" r="1.8" fill="#A8825E" opacity="0.55" />
        </g>
      }

      @if (stage() >= 2) {
        <g [class.animate-sway]="sway() && stage() >= 3">
          <!-- Organic stem -->
          <path
            [attr.d]="stemPath()"
            stroke="#49634D"
            [attr.stroke-width]="stage() === 2 ? 3.5 : 4.5"
            stroke-linecap="round"
          />

          <!-- First sprout leaves -->
          <path
            d="M90 130C73 125 66 113 71 106C81 108 88 117 90 130Z"
            [attr.fill]="palette().leafColor"
          />
          <path
            d="M90 125C107 120 114 108 109 101C99 103 92 112 90 125Z"
            fill="#A8BFA0"
          />

          @if (stage() >= 3) {
            <path
              d="M90 105C69 99 61 85 67 78C78 80 88 91 90 105Z"
              fill="#A8BFA0"
            />
            <path
              d="M90 98C111 92 119 78 113 71C102 73 92 84 90 98Z"
              [attr.fill]="palette().leafColor"
            />
          }

          @if (stage() === 4) {
            <g transform="translate(90, 62)">
              <path
                d="M0 7C-13 -2 -13 -20 0 -28C13 -20 13 -2 0 7Z"
                [attr.fill]="palette().petalColor"
                [attr.stroke]="palette().petalDeep"
                stroke-width="2"
              />
              <path
                d="M-4 4C-8 -6 -5 -18 0 -24"
                stroke="#FFFFFF"
                stroke-width="1.5"
                stroke-linecap="round"
                opacity="0.55"
              />
              <path d="M-7 9C-2 1 2 1 7 9C2 12 -2 12 -7 9Z" fill="#49634D" />
            </g>
          }

          @if (stage() === 5) {
            <g transform="translate(90, 56)">
              @if (slug() === 'lavender') {
                <g>
                  <path d="M-15 36L-15 2" stroke="#49634D" stroke-width="2.8" stroke-linecap="round" />
                  <path d="M15 36L15 2" stroke="#49634D" stroke-width="2.8" stroke-linecap="round" />
                  <path d="M0 34L0 -22" stroke="#49634D" stroke-width="3.2" stroke-linecap="round" />
                  @for (row of lavenderRows; track row) {
                    <ellipse cx="-5.5" [attr.cy]="row" rx="5.5" ry="3.8" fill="#9E82C4" />
                    <ellipse cx="5.5" [attr.cy]="row + 2" rx="5.5" ry="3.8" fill="#D8C9E8" />
                  }
                  @for (row of sideLavenderRows; track row) {
                    <ellipse cx="-20" [attr.cy]="row" rx="4.5" ry="3.2" fill="#D8C9E8" />
                    <ellipse cx="-10" [attr.cy]="row + 2" rx="4.5" ry="3.2" fill="#9E82C4" />
                    <ellipse cx="10" [attr.cy]="row + 2" rx="4.5" ry="3.2" fill="#9E82C4" />
                    <ellipse cx="20" [attr.cy]="row" rx="4.5" ry="3.2" fill="#D8C9E8" />
                  }
                  <ellipse cx="0" cy="-28" rx="4.5" ry="6" fill="#D8C9E8" />
                </g>
              } @else if (slug() === 'tulip') {
                <g>
                  <path
                    d="M0 22C-23 19 -28 -8 -17 -26C-8 -16 -4 -8 0 -24C4 -8 8 -16 17 -26C28 -8 23 19 0 22Z"
                    [attr.fill]="palette().petalColor"
                    [attr.stroke]="palette().petalDeep"
                    stroke-width="2"
                  />
                  <path
                    d="M-9 18C-9 -2 0 -17 0 -24C0 -17 9 -2 9 18Z"
                    [attr.fill]="palette().petalDeep"
                    opacity="0.28"
                  />
                </g>
              } @else if (slug() === 'rose') {
                <g>
                  @for (angle of roseAngles; track angle) {
                    <ellipse
                      cx="0"
                      cy="-18"
                      rx="14"
                      ry="15"
                      [attr.fill]="angle % 90 === 0 ? palette().petalColor : palette().petalDeep"
                      [attr.transform]="'rotate(' + angle + ')'"
                    />
                  }
                  <circle cx="0" cy="0" r="14" fill="#EBA6BF" />
                  <path
                    d="M-7 -2C-7 -8 5 -9 7 -2C9 5 -2 10 -6 4C-9 0 -3 -4 2 -1"
                    stroke="#C56D8C"
                    stroke-width="2.2"
                    stroke-linecap="round"
                  />
                </g>
              } @else if (slug() === 'sunflower') {
                <g>
                  @for (angle of sunflowerAngles; track angle) {
                    <ellipse
                      cx="0"
                      cy="-25"
                      rx="7"
                      ry="14"
                      [attr.fill]="angle % 60 === 0 ? '#F2C14E' : '#E0A32F'"
                      [attr.transform]="'rotate(' + angle + ')'"
                    />
                  }
                  <circle cx="0" cy="0" r="16" fill="#6B4828" />
                  <circle cx="-5" cy="-4" r="1.7" fill="#9E7147" />
                  <circle cx="4" cy="-6" r="1.7" fill="#9E7147" />
                  <circle cx="0" cy="2" r="1.7" fill="#9E7147" />
                  <circle cx="-6" cy="5" r="1.7" fill="#9E7147" />
                  <circle cx="6" cy="4" r="1.7" fill="#9E7147" />
                </g>
              } @else {
                <g>
                  @for (angle of daisyAngles; track angle) {
                    <ellipse
                      cx="0"
                      cy="-22"
                      rx="7"
                      ry="14"
                      fill="#FFFFFF"
                      stroke="#E5DDD0"
                      stroke-width="1.2"
                      [attr.transform]="'rotate(' + angle + ')'"
                    />
                  }
                  <circle cx="0" cy="0" r="11" fill="#F0BC42" />
                  <circle cx="-3" cy="-3" r="1.5" fill="#D49B26" />
                  <circle cx="3" cy="2" r="1.5" fill="#D49B26" />
                </g>
              }
            </g>
          }
        </g>
      }
    </svg>
  `,
})
export class FlowerSvg {
  readonly slug = input<FlowerSlug>('rose');
  readonly stage = input<1 | 2 | 3 | 4 | 5>(5);
  readonly sizeClass = input<string>('w-44 h-44');
  readonly sway = input<boolean>(true);
  readonly bloomAnimate = input<boolean>(false);

  protected readonly roseAngles = [0, 45, 90, 135, 180, 225, 270, 315];
  protected readonly sunflowerAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  protected readonly daisyAngles = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];
  protected readonly lavenderRows = [-20, -11, -2, 7, 16];
  protected readonly sideLavenderRows = [-2, 7, 16];

  protected readonly palette = computed(
    () => BLOOM_FLOWERS.find((f) => f.slug === this.slug()) ?? BLOOM_FLOWERS[0],
  );

  protected readonly stemPath = computed(() => {
    const s = this.stage();
    if (s === 2) return 'M90 149C90 134 88 126 90 116';
    if (s === 3) return 'M90 149C89 124 93 102 90 86';
    return 'M90 149C88 118 94 90 90 62';
  });

  protected readonly svgClasses = computed(() =>
    `${this.sizeClass()} ${this.bloomAnimate() ? 'animate-bloom' : ''}`.trim(),
  );

  protected readonly ariaText = computed(
    () => `${this.palette().name} flower illustration at growth stage ${this.stage()} of 5`,
  );
}
