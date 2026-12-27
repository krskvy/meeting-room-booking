import { useEffect, useState } from 'react';

const REFRESH_INTERVAL_MS = 15_000;

/** The current local time, refreshed regularly so that passed slots become unavailable. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
}
