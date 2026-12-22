import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { getPerspectiveScale, type PointPct } from '../../core/campus-garden';
import type { FlowerSlug } from '../../core/flowers';
import { FlowerSprite } from './flower-sprite';

@Component({
  selector: 'app-planting-preview',
  imports: [FlowerSprite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (position(); as pos) {
      <div
        class="pointer-events-none absolute flex w-[4.8%] min-w-[20px] -translate-x-1/2 -translate-y-[88%] flex-col items-center"
        [style.left.%]="pos.x"
        [style.top.%]="pos.y"
        [style.zIndex]="950"
      >
        <div
          class="relative aspect-[64/78] w-full"
          [style.transform]="'scale(' + perspectiveScale() + ')'"
          style="transform-origin: 50% 88%;"
        >
          <!-- Validity ground halo -->
          <div
            class="absolute bottom-[4%] left-1/2 h-[22%] w-[86%] -translate-x-1/2 rounded-full border-2 transition-colors duration-150"
            [class]="valid() ? 'border-[#49634D] bg-[#A8BFA0]/45' : 'border-[#B5566C] bg-[#F4C6D7]/55'"
          ></div>

          <!-- Translucent preview sprite -->
          <div class="h-full w-full" [class]="valid() ? 'opacity-85' : 'opacity-50 grayscale-[35%]'">
            <app-flower-sprite
              [slug]="slug()"
              [sway]="false"
              sizeClass="h-full w-full"
            />
          </div>
        </div>

        <!-- Floating validation tooltip -->
        <div
          class="mt-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium shadow-sm"
          [class]="valid() ? 'bg-[#263328]/90 text-[#FFF9F0]' : 'bg-[#8F3147]/95 text-[#FFF9F0]'"
        >
          {{ reason() }}
        </div>
      </div>
    }
  `,
})
export class PlantingPreview {
  readonly position = input<PointPct | null>(null);
  readonly slug = input<FlowerSlug>('rose');
  readonly valid = input<boolean>(false);
  readonly reason = input<string>('');

  protected readonly perspectiveScale = computed(() => {
    const pos = this.position();
    return pos ? getPerspectiveScale(pos.y) : 1;
  });
}
