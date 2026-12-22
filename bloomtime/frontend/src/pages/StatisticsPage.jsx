import { useGarden } from '../context/GardenContext';

export function StatisticsPage() {
  const { completedSessions, flowers } = useGarden();
  const totalMinutes = completedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const byFlower = flowers.map((flower) => {
    const count = completedSessions.filter((s) => s.flowerId === flower.id).length;
    return { name: flower.name, color: flower.accentColor, count };
  });

  const maxCount = Math.max(1, ...byFlower.map((item) => item.count));

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-[#263328]">Garden Statistics</h1>
      <p className="mt-2 text-sm text-[#58695B]">
        Calculated live from your completed focus sessions stored in PostgreSQL.
      </p>

      <div className="mt-8 grid gap-4 border-y border-[#49634D]/12 py-6 sm:grid-cols-3">
        <div>
          <p className="text-xs text-[#58695B]">Total Sessions</p>
          <p className="font-mono-num mt-1 text-3xl font-medium text-[#263328]">
            {completedSessions.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#58695B]">Total Focus Time</p>
          <p className="font-mono-num mt-1 text-3xl font-medium text-[#263328]">
            {totalMinutes} min
          </p>
        </div>
        <div>
          <p className="text-xs text-[#58695B]">Flowers Grown</p>
          <p className="font-mono-num mt-1 text-3xl font-medium text-[#263328]">
            {completedSessions.length}
          </p>
        </div>
      </div>

      <section className="mt-10 rounded-3xl border border-[#49634D]/12 bg-white p-8">
        <h2 className="font-display text-xl font-medium text-[#263328]">Blooms by Flower</h2>
        {completedSessions.length === 0 ? (
          <p className="mt-4 text-sm text-[#58695B]">
            No completed sessions yet. Complete your first focus timer to see botanical charts here.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {byFlower.map((item) => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span>{item.name}</span>
                  <span className="font-mono-num text-[#58695B]">{item.count}</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#FFF9F0]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${(item.count / maxCount) * 100}%`,
                      backgroundColor: item.color || '#A8BFA0',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
