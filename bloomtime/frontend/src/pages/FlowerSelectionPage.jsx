import { useNavigate } from 'react-router-dom';
import { useGarden } from '../context/GardenContext';
import { FlowerIllustration } from '../components/FlowerIllustration';

export function FlowerSelectionPage() {
  const { flowers, selectedFlowerId, setSelectedFlowerId } = useGarden();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-[#263328]">Choose Your Flower</h1>
      <p className="mt-2 text-sm text-[#58695B]">
        Select a botanical companion to nurture during your next focus session.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {flowers.map((flower) => {
          const isSelected = flower.id === selectedFlowerId;
          return (
            <button
              key={flower.id}
              type="button"
              onClick={() => setSelectedFlowerId(flower.id)}
              className={`flex flex-col items-center rounded-3xl border p-6 text-center transition-all ${
                isSelected
                  ? 'border-[#49634D] bg-white shadow-sm'
                  : 'border-[#49634D]/12 bg-[#FFF9F0] hover:border-[#A8BFA0]'
              }`}
            >
              <FlowerIllustration slug={flower.slug} stage={5} className="h-36 w-36" />
              <h2 className="font-display mt-2 text-xl font-medium text-[#263328]">{flower.name}</h2>
              <p className="mt-2 text-sm text-[#58695B]">{flower.description}</p>
              <span className="mt-4 text-xs font-medium text-[#49634D]">
                {isSelected ? 'Selected for next session' : 'Click to select'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-10 flex justify-end">
        <button
          type="button"
          onClick={() => navigate('/focus')}
          disabled={!selectedFlowerId}
          className="rounded-full bg-[#49634D] px-7 py-3 text-sm font-medium text-[#FFF9F0] disabled:opacity-50 hover:bg-[#3B513E]"
        >
          Continue to Focus Timer
        </button>
      </div>
    </div>
  );
}
