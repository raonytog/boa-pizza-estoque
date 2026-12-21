import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'boa-pizza-login-attempts';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}

function readState(): RateLimitState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { attempts: 0, lockedUntil: null };
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;
    const attempts = typeof parsed.attempts === 'number' ? parsed.attempts : 0;
    const lockedUntil = typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null;
    if (lockedUntil && lockedUntil <= Date.now()) {
      return { attempts: 0, lockedUntil: null };
    }
    return { attempts, lockedUntil };
  } catch {
    return { attempts: 0, lockedUntil: null };
  }
}

function writeState(state: RateLimitState): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignora erros de armazenamento
  }
}

export function useLoginRateLimit() {
  const [state, setState] = useState<RateLimitState>(() => readState());
  const [now, setNow] = useState(() => Date.now());

  const isLocked = Boolean(state.lockedUntil && state.lockedUntil > now);
  const remainingSeconds = isLocked && state.lockedUntil
    ? Math.max(1, Math.ceil((state.lockedUntil - now) / 1000))
    : 0;

  useEffect(() => {
    if (!isLocked) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (state.lockedUntil && state.lockedUntil <= current) {
        const cleared = { attempts: 0, lockedUntil: null };
        setState(cleared);
        writeState(cleared);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isLocked, state.lockedUntil]);

  const registerFailure = useCallback(() => {
    setState((prev) => {
      const nextAttempts = prev.attempts + 1;
      const nextState: RateLimitState =
        nextAttempts >= MAX_ATTEMPTS
          ? { attempts: nextAttempts, lockedUntil: Date.now() + LOCKOUT_MS }
          : { attempts: nextAttempts, lockedUntil: null };
      writeState(nextState);
      setNow(Date.now());
      return nextState;
    });
  }, []);

  const reset = useCallback(() => {
    const cleared: RateLimitState = { attempts: 0, lockedUntil: null };
    setState(cleared);
    writeState(cleared);
  }, []);

  return {
    attempts: state.attempts,
    maxAttempts: MAX_ATTEMPTS,
    isLocked,
    remainingSeconds,
    registerFailure,
    reset,
  };
}
