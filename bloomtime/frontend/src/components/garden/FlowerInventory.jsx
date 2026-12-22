import { FlowerSprite } from './FlowerSprite';

function rarityClass(rarity) {
  if (rarity === 'Rare') return 'bg-[#F4C6D7]/70 text-[#6F2C45]';
  if (rarity === 'Uncommon') return 'bg-[#D8C9E8]/70 text-[#43335A]';
  return 'bg-[#A8BFA0]/40 text-[#2E4632]';
}

export function FlowerInventory({
  availableFlowers = [],
  selectedFlowerId = null,
  open = true,
  onToggleOpen,
  onSelectFlower,
}) {
  const speciesCounts = Array.from(
    availableFlowers
      .reduce((acc, f) => {
        const existing = acc.get(f.flowerSlug);
        if (existing) existing.count += 1;
        else acc.set(f.flowerSlug, { slug: f.flowerSlug, name: f.flowerName, count: 1 });
        return acc;
      }, new Map())
      .values(),
  );

  return (
    <aside
      className="flex flex-col rounded-3xl border border-[#49634D]/15 bg-[#FFF9F0]/95 shadow-sm backdrop-blur-sm"
      aria-label="Flower inventory"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#49634D]/10 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-base font-semibold text-[#263328]">
            Flower Inventory
          </h2>
          <span className="font-mono-num rounded-full bg-[#A8BFA0]/35 px-2 py-0.5 text-[11px] font-semibold text-[#263328]">
            {availableFlowers.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label={open ? 'Collapse flower inventory' : 'Expand flower inventory'}
          aria-expanded={open}
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium text-[#49634D] transition-colors hover:bg-[#49634D]/10"
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>

      {open && (
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8C9E8] bg-[#F5F0FA] px-3 py-2 text-[11px] text-[#4A3B5E]">
            <span className="font-medium">Mock Data · Phase 1</span>
            <span className="opacity-85">Demo preview only</span>
          </div>

          {availableFlowers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#49634D]/25 bg-[#F9F4EA] px-4 py-6 text-center">
              <p className="font-display text-sm font-medium text-[#263328]">All blooms planted!</p>
              <p className="mt-1 text-xs leading-relaxed text-[#556657]">
                Complete a focus session to earn more flowers, or click a planted flower to store it back here.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {speciesCounts.map((item) => (
                  <span
                    key={item.slug}
                    className="inline-flex items-center gap-1 rounded-full border border-[#49634D]/12 bg-white/75 px-2.5 py-0.5 text-[11px] text-[#49634D]"
                  >
                    {item.name}
                    <span className="font-mono-num font-semibold">×{item.count}</span>
                  </span>
                ))}
              </div>

              <p className="text-xs text-[#556657]">
                Select an earned flower, then tap any highlighted green lawn area to plant it.
              </p>

              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {availableFlowers.map((flower) => (
                  <button
                    key={flower.id}
                    type="button"
                    onClick={() => onSelectFlower(flower)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                      selectedFlowerId === flower.id
                        ? 'border-[#49634D] bg-[#EAF2E7] shadow-sm'
                        : 'border-[#49634D]/12 bg-white/80 hover:border-[#A8BFA0] hover:bg-[#F6F9F4]'
                    }`}
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#49634D]/10 bg-[#FFF9F0]">
                      <FlowerSprite slug={flower.flowerSlug} sway={false} className="h-11 w-9" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#263328]">
                          {flower.flowerName}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${rarityClass(
                            flower.rarity,
                          )}`}
                        >
                          {flower.rarity}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#556657]">{flower.activity}</p>
                      <p className="font-mono-num mt-0.5 text-[10px] font-medium text-[#49634D]">
                        {flower.focusMinutes} min focus
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
