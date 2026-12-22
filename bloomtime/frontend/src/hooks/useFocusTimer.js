import { useEffect, useState } from 'react';

export function getGrowthStage(growthPercentage) {
  if (growthPercentage >= 100) return { index: 5, label: 'Fully Bloomed' };
  if (growthPercentage >= 70) return { index: 4, label: 'Flower Bud' };
  if (growthPercentage >= 40) return { index: 3, label: 'Growing Plant' };
  if (growthPercentage >= 20) return { index: 2, label: 'Sprout' };
  return { index: 1, label: 'Seed' };
}

export function formatRemaining(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function useFocusTimer(activeSession, fallbackDurationMinutes, onAutoComplete) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'RUNNING') {
      return undefined;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const totalSeconds = (activeSession?.durationMinutes ?? fallbackDurationMinutes) * 60;

  let elapsedSeconds = activeSession?.elapsedSeconds ?? 0;
  if (activeSession?.status === 'RUNNING' && activeSession.startedAt) {
    const startedMs = new Date(activeSession.startedAt).getTime();
    const delta = Math.max(0, (nowMs - startedMs) / 1000);
    elapsedSeconds = Math.min(totalSeconds, elapsedSeconds + delta);
  }

  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
  const growthPercentage =
    totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 0;

  useEffect(() => {
    if (
      activeSession &&
      activeSession.status === 'RUNNING' &&
      remainingSeconds <= 0 &&
      onAutoComplete
    ) {
      onAutoComplete(activeSession.id);
    }
  }, [activeSession, remainingSeconds, onAutoComplete]);

  return {
    totalSeconds,
    elapsedSeconds,
    remainingSeconds,
    growthPercentage,
    stage: getGrowthStage(growthPercentage),
    formattedTime: formatRemaining(remainingSeconds),
  };
}
