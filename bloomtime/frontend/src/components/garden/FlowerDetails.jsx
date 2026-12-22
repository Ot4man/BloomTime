import { CAMPUS_PLANTING_ZONES } from '../../utils/campusGarden';
import { FlowerSprite } from './FlowerSprite';

export function FlowerDetails({ flower, onDismiss, onMoveRequested, onReturnToInventory }) {
  if (!flower) return null;

  const zoneLabel =
    CAMPUS_PLANTING_ZONES.find((z) => z.id === flower.zoneId)?.label || 'YouCode Lawn';

  const plantedDateLabel = (() => {
    if (!flower.plantedAt) return 'Just now';
    const dt = new Date(flower.plantedAt);
    if (Number.isNaN(dt.getTime())) return 'Recently';
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  })();

  return (
    <div
      className="rounded-3xl border border-[#49634D]/15 bg-[#FFF9F0]/98 p-4 shadow-md backdrop-blur-md"
      role="dialog"
      aria-modal="false"
      aria-label={`${flower.flowerName} details`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#49634D]/10 bg-[#F2F6F0]">
            <FlowerSprite slug={flower.flowerSlug} sway={false} className="h-12 w-10" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-semibold leading-tight text-[#263328]">
                {flower.flowerName}
              </h3>
              <span className="rounded-full bg-[#D8C9E8]/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#43335A]">
                {flower.rarity}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#556657]">{zoneLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close flower details"
          className="flex h-8 w-8 items-center justify-center rounded-full text-sm text-[#556657] transition-colors hover:bg-[#49634D]/10 hover:text-[#263328]"
        >
          ×
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#49634D]/10 bg-[#F9F4EA] p-3 text-xs">
        <div>
          <dt className="text-[#556657]">Focus Duration</dt>
          <dd className="font-mono-num mt-0.5 font-semibold text-[#263328]">
            {flower.focusMinutes} min
          </dd>
        </div>
        <div>
          <dt className="text-[#556657]">Planted Date</dt>
          <dd className="mt-0.5 font-semibold text-[#263328]">{plantedDateLabel}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[#556657]">Focus Activity</dt>
          <dd className="mt-0.5 font-medium text-[#263328]">{flower.activity}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onMoveRequested(flower)}
          className="inline-flex flex-1 items-center justify-center rounded-full bg-[#49634D] px-4 py-2 text-xs font-medium text-[#FFF9F0] transition-colors hover:bg-[#3A503E]"
        >
          Move Flower
        </button>
        <button
          type="button"
          onClick={() => onReturnToInventory(flower)}
          className="inline-flex items-center justify-center rounded-full border border-[#49634D]/25 bg-white/70 px-3.5 py-2 text-xs font-medium text-[#49634D] transition-colors hover:bg-[#F2F6F0]"
        >
          Store
        </button>
      </div>
    </div>
  );
}
