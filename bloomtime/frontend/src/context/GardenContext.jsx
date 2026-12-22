import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  completeSession,
  createSession,
  fetchFlowers,
  fetchSessions,
  pauseSession,
  resetSession,
  resumeSession,
} from '../services/bloomtimeApi';
import { useAuth } from './AuthContext';

const GardenContext = createContext(null);

export function GardenProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [flowers, setFlowers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedFlowerId, setSelectedFlowerId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const flowerData = await fetchFlowers();
      setFlowers(flowerData);
      setSelectedFlowerId((prev) => prev ?? flowerData[0]?.id ?? null);

      if (isAuthenticated) {
        const sessionData = await fetchSessions();
        setSessions(sessionData);
      } else {
        setSessions([]);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Cannot reach the BloomTime Spring Boot API at http://localhost:8080. Start the backend and PostgreSQL to load your garden.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSession =
    sessions.find((s) => s.status === 'RUNNING' || s.status === 'PAUSED') || null;
  const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');

  const startFocusSession = async (flowerId, durationMinutes) => {
    setError('');
    const created = await createSession(flowerId, durationMinutes);
    setSessions((prev) => [created, ...prev]);
    return created;
  };

  const pauseActiveSession = async (id) => {
    setError('');
    const updated = await pauseSession(id);
    setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  };

  const resumeActiveSession = async (id) => {
    setError('');
    const updated = await resumeSession(id);
    setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  };

  const resetActiveSession = async (id) => {
    setError('');
    const updated = await resetSession(id);
    setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  };

  const completeActiveSession = async (id) => {
    setError('');
    const updated = await completeSession(id);
    setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  };

  return (
    <GardenContext.Provider
      value={{
        flowers,
        sessions,
        completedSessions,
        activeSession,
        selectedFlowerId,
        setSelectedFlowerId,
        loading,
        error,
        refresh: loadData,
        startFocusSession,
        pauseActiveSession,
        resumeActiveSession,
        resetActiveSession,
        completeActiveSession,
      }}
    >
      {children}
    </GardenContext.Provider>
  );
}

export function useGarden() {
  const ctx = useContext(GardenContext);
  if (!ctx) {
    throw new Error('useGarden must be used inside GardenProvider');
  }
  return ctx;
}
