import { useGarden } from '../context/GardenContext';
import { FlowerIllustration } from '../components/FlowerIllustration';
import seedJournal from '../assets/images/seed-journal.jpg';

export function CollectionPage() {
  const { flowers, completedSessions } = useGarden();

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#263328]">Flower Collection</h1>
          <p className="mt-2 text-sm text-[#58695B]">
            Explore all botanical varieties and see how many times you have bloomed each one.
          </p>
        </div>
        <img
          src={seedJournal}
          alt="Botanical seed packets and pressed flowers"
          className="h-44 w-full rounded-3xl object-cover border border-[#49634D]/10"
        />
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {flowers.map((flower) => {
          const grownCount = completedSessions.filter((s) => s.flowerId === flower.id).length;
          return (
            <div
              key={flower.id}
              className="rounded-3xl border border-[#49634D]/12 bg-white p-6 text-center"
            >
              <FlowerIllustration
                slug={flower.slug}
                stage={grownCount > 0 ? 5 : 4}
                className="mx-auto h-36 w-36"
              />
              <h2 className="font-display mt-2 text-xl font-medium text-[#263328]">{flower.name}</h2>
              <p className="mt-1 text-sm text-[#58695B]">{flower.description}</p>
              <p className="font-mono-num mt-4 text-xs text-[#49634D]">
                {grownCount > 0 ? `${grownCount} bloomed in your garden` : 'Ready to plant'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
