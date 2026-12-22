import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  CAMPUS_OBSTACLES,
  CAMPUS_PLANTING_ZONES,
  type PlantingZoneDef,
} from '../../core/campus-garden';

@Component({
  selector: 'app-planting-zone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        class="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="zoneSoilGrid"
            width="2.2"
            height="2.2"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.1" cy="1.1" r="0.18" fill="#49634D" opacity="0.28" />
          </pattern>
        </defs>

        <!-- Layer 2: Interactive planting zone polygons -->
        @for (zone of zonesWithPoints(); track zone.id) {
          <g>
            <polygon
              [attr.points]="zone.pointsAttr"
              [attr.fill]="hoveredZoneId() === zone.id ? 'rgba(168, 191, 160, 0.44)' : 'rgba(168, 191, 160, 0.30)'"
              [attr.stroke]="hoveredZoneId() === zone.id ? '#2D4731' : 'rgba(45, 71, 49, 0.78)'"
              stroke-width="0.32"
              stroke-dasharray="0.9 0.55"
              stroke-linejoin="round"
            />
            <polygon
              [attr.points]="zone.pointsAttr"
              fill="url(#zoneSoilGrid)"
              opacity="0.45"
            />
          </g>
        }

        <!-- Layer 3: Subtle planting plot markers inside lawns (only visible in planting mode) -->
        @for (plot of plots(); track plot.key) {
          <g opacity="0.72">
            <ellipse
              [attr.cx]="plot.x"
              [attr.cy]="plot.y"
              rx="1.05"
              ry="0.62"
              fill="#7A5A42"
              opacity="0.34"
            />
            <ellipse
              [attr.cx]="plot.x"
              [attr.cy]="plot.y"
              rx="0.75"
              ry="0.42"
              fill="none"
              stroke="#FFF9F0"
              stroke-width="0.16"
              stroke-dasharray="0.45 0.35"
              opacity="0.8"
            />
          </g>
        }

        <!-- Soft exclusion outline hint when hovering or debugging zones -->
        @if (showObstacles()) {
          @for (obs of obstacles; track obs.id) {
            <ellipse
              [attr.cx]="obs.x"
              [attr.cy]="obs.y"
              [attr.rx]="obs.rx"
              [attr.ry]="obs.ry"
              fill="rgba(181, 86, 108, 0.14)"
              stroke="rgba(181, 86, 108, 0.6)"
              stroke-width="0.2"
              stroke-dasharray="0.6 0.45"
            />
          }
        }
      </svg>
    }
  `,
})
export class PlantingZone {
  readonly visible = input<boolean>(false);
  readonly hoveredZoneId = input<string | null>(null);
  readonly showObstacles = input<boolean>(false);

  protected readonly obstacles = CAMPUS_OBSTACLES;

  protected readonly zonesWithPoints = computed(() =>
    CAMPUS_PLANTING_ZONES.map((zone: PlantingZoneDef) => ({
      ...zone,
      pointsAttr: zone.polygon.map((p) => `${p.x},${p.y}`).join(' '),
    })),
  );

  protected readonly plots = computed(() =>
    CAMPUS_PLANTING_ZONES.flatMap((zone) =>
      zone.suggestedPlots.map((pt, idx) => ({
        key: `${zone.id}-${idx}`,
        x: pt.x,
        y: pt.y,
      })),
    ),
  );
}
