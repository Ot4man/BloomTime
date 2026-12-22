import { getPerspectiveScale } from '../../utils/campusGarden';
import { FlowerSprite } from './FlowerSprite';

export function PlantingPreview({ position, slug = 'rose', valid = false, reason = '' }) {
  if (!position) return null;
  const scale = getPerspectiveScale(position.y);

  return (
    <div
      className="pointer-events-none absolute flex w-[4.8%] min-w-[20px] -translate-x-1/2 -translate-y-[88%] flex-col items-center"
      style={{ left: `${position.x}%`, top: `${position.y}%`, zIndex: 950 }}
    >
      <div
        className="relative aspect-[64/78] w-full"
        style={{ transform: `scale(${scale})`, transformOrigin: '50% 88%' }}
      >
        <div
          className={`absolute bottom-[4%] left-1/2 h-[22%] w-[86%] -translate-x-1/2 rounded-full border-2 transition-colors duration-150 ${
            valid ? 'border-[#49634D] bg-[#A8BFA0]/45' : 'border-[#B5566C] bg-[#F4C6D7]/55'
          }`}
        />
        <div className={`h-full w-full ${valid ? 'opacity-85' : 'opacity-50 grayscale-[35%]'}`}>
          <FlowerSprite slug={slug} sway={false} className="h-full w-full" />
        </div>
      </div>

      <div
        className={`mt-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium shadow-sm ${
          valid ? 'bg-[#263328]/90 text-[#FFF9F0]' : 'bg-[#8F3147]/95 text-[#FFF9F0]'
        }`}
      >
        {reason}
      </div>
    </div>
  );
}
