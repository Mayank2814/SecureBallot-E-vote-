import { useCallback, useEffect, useState } from 'react';
import { fetchSystemHealth } from '../services/api';

/**
 * Custom hook that queries GET /api/health via Axios and tracks loading/error state.
 */
export function useSystemHealth() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSystemHealth();
      setHealth(data);
      setLastChecked(new Date().toLocaleTimeString());
    } catch (err) {
      setHealth(null);
      setError(err.message || 'Unable to reach backend API');
      setLastChecked(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchSystemHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setError(null);
        setLastChecked(new Date().toLocaleTimeString());
      })
      .catch((err) => {
        if (!active) return;
        setHealth(null);
        setError(err.message || 'Unable to reach backend API');
        setLastChecked(new Date().toLocaleTimeString());
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return {
    health,
    loading,
    error,
    lastChecked,
    checkHealth,
  };
}
