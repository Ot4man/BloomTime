import { useCallback, useState } from 'react';
import { useGarden } from '../context/GardenContext';
import { useFocusTimer } from '../hooks/useFocusTimer';
import { FlowerIllustration } from '../components/FlowerIllustration';

const DURATIONS = [5, 15, 25];

export function FocusTimerPage() {
  const {
    flowers,
    selectedFlowerId,
    setSelectedFlowerId,
    activeSession,
    startFocusSession,
    pauseActiveSession,
    resumeActiveSession,
    resetActiveSession,
    completeActiveSession,
  } = useGarden();

  const [durationMinutes, setDurationMinutes] = useState(25);
  const [justCompleted, setJustCompleted] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleAutoComplete = useCallback(
    async (id) => {
      if (busy) return;
      setBusy(true);
      try {
        const done = await completeActiveSession(id);
        setJustCompleted(done);
      } finally {
        setBusy(false);
      }
    },
    [busy, completeActiveSession]
  );

  const timer = useFocusTimer(activeSession, durationMinutes, handleAutoComplete);

  const currentFlower =
    activeSession?.flower ||
    flowers.find((f) => f.id === selectedFlowerId) ||
    flowers[0];

  const handleStart = async () => {
    if (!currentFlower || busy) return;
    setJustCompleted(null);
    setBusy(true);
    try {
      await startFocusSession(currentFlower.id, durationMinutes);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 text-center">
      <p className="text-sm text-[#58695B]">
        {timer.stage.label} · {Math.round(timer.growthPercentage)}% grown
      </p>
      <h1 className="font-display mt-2 text-3xl font-semibold text-[#263328]">
        {justCompleted ? `${justCompleted.flower?.name} Fully Bloomed!` : currentFlower?.name || 'Focus Session'}
      </h1>

      <div className="mx-auto mt-8 flex max-w-md flex-col items-center rounded-[2rem] border border-[#49634D]/12 bg-white p-8 shadow-sm">
        <FlowerIllustration
          slug={justCompleted?.flower?.slug || currentFlower?.slug || 'rose'}
          stage={justCompleted ? 5 : timer.stage.index}
          className="h-56 w-56"
        />

        <p className="font-mono-num mt-2 text-5xl font-medium tracking-tight text-[#263328]">
          {justCompleted ? '00:00' : timer.formattedTime}
        </p>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-[#A8BFA0]/25">
          <div
            className="h-full rounded-full bg-[#49634D] transition-all duration-300"
            style={{ width: `${justCompleted ? 100 : timer.growthPercentage}%` }}
          />
        </div>

        {!activeSession && (
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {DURATIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setDurationMinutes(mins)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  durationMinutes === mins
                    ? 'bg-[#D8C9E8] text-[#263328]'
                    : 'bg-[#FFF9F0] text-[#58695B] hover:bg-[#A8BFA0]/20'
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        )}

        {!activeSession && flowers.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {flowers.map((flower) => (
              <button
                key={flower.id}
                type="button"
                onClick={() => setSelectedFlowerId(flower.id)}
                className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                  flower.id === currentFlower?.id
                    ? 'border-[#49634D] text-[#49634D] bg-[#A8BFA0]/20'
                    : 'border-[#49634D]/15 text-[#58695B]'
                }`}
              >
                {flower.name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {!activeSession && (
            <button
              type="button"
              onClick={handleStart}
              disabled={!currentFlower || busy}
              className="rounded-full bg-[#49634D] px-8 py-3 text-sm font-medium text-[#FFF9F0] disabled:opacity-50 hover:bg-[#3B513E]"
            >
              Start Session
            </button>
          )}

          {activeSession?.status === 'RUNNING' && (
            <button
              type="button"
              onClick={() => pauseActiveSession(activeSession.id)}
              disabled={busy}
              className="rounded-full bg-[#F4C6D7] px-7 py-3 text-sm font-medium text-[#263328] hover:opacity-90"
            >
              Pause
            </button>
          )}

          {activeSession?.status === 'PAUSED' && (
            <button
              type="button"
              onClick={() => resumeActiveSession(activeSession.id)}
              disabled={busy}
              className="rounded-full bg-[#49634D] px-7 py-3 text-sm font-medium text-[#FFF9F0] hover:bg-[#3B513E]"
            >
              Resume
            </button>
          )}

          {activeSession && (
            <button
              type="button"
              onClick={() => resetActiveSession(activeSession.id)}
              disabled={busy}
              className="rounded-full border border-[#49634D]/25 px-6 py-3 text-sm font-medium text-[#49634D] hover:bg-[#FFF9F0]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {justCompleted && (
        <p className="mt-6 text-sm text-[#49634D]">
          Wonderful focus! Your {justCompleted.flower?.name} has been saved to your garden.
        </p>
      )}
    </div>
  );
}
