import { CAMPUS_OBSTACLES, CAMPUS_PLANTING_ZONES } from '../../utils/campusGarden';

export function PlantingZone({ visible = false, hoveredZoneId = null, showObstacles = false }) {
  if (!visible) return null;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300"
      aria-hidden="true"
    >
      <defs>
        <pattern id="reactZoneSoilGrid" width="2.2" height="2.2" patternUnits="userSpaceOnUse">
          <circle cx="1.1" cy="1.1" r="0.18" fill="#49634D" opacity="0.28" />
        </pattern>
      </defs>

      {CAMPUS_PLANTING_ZONES.map((zone) => {
        const pointsAttr = zone.polygon.map((p) => `${p.x},${p.y}`).join(' ');
        const isHovered = hoveredZoneId === zone.id;
        return (
          <g key={zone.id}>
            <polygon
              points={pointsAttr}
              fill={isHovered ? 'rgba(168, 191, 160, 0.44)' : 'rgba(168, 191, 160, 0.30)'}
              stroke={isHovered ? '#2D4731' : 'rgba(45, 71, 49, 0.78)'}
              strokeWidth="0.32"
              strokeDasharray="0.9 0.55"
              strokeLinejoin="round"
            />
            <polygon points={pointsAttr} fill="url(#reactZoneSoilGrid)" opacity="0.45" />
          </g>
        );
      })}

      {CAMPUS_PLANTING_ZONES.flatMap((zone) =>
        zone.suggestedPlots.map((plot, idx) => (
          <g key={`${zone.id}-${idx}`} opacity="0.72">
            <ellipse cx={plot.x} cy={plot.y} rx="1.05" ry="0.62" fill="#7A5A42" opacity="0.34" />
            <ellipse
              cx={plot.x}
              cy={plot.y}
              rx="0.75"
              ry="0.42"
              fill="none"
              stroke="#FFF9F0"
              strokeWidth="0.16"
              strokeDasharray="0.45 0.35"
              opacity="0.8"
            />
          </g>
        )),
      )}

      {showObstacles &&
        CAMPUS_OBSTACLES.map((obs) => (
          <ellipse
            key={obs.id}
            cx={obs.x}
            cy={obs.y}
            rx={obs.rx}
            ry={obs.ry}
            fill="rgba(181, 86, 108, 0.14)"
            stroke="rgba(181, 86, 108, 0.6)"
            strokeWidth="0.2"
            strokeDasharray="0.6 0.45"
          />
        ))}
    </svg>
  );
}
