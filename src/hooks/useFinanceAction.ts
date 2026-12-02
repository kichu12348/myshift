import { useRef, useState } from 'react';

export interface FinanceActionState {
  readonly busy: boolean;
  readonly error: string | null;
  readonly clearError: () => void;
  readonly run: (action: () => Promise<void>, onSuccess?: () => void) => Promise<void>;
}

/**
 * Prevents concurrent duplicate submissions and exposes mutation errors cleanly to sheets.
 */
export function useFinanceAction(): FinanceActionState {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, onSuccess?: () => void): Promise<void> {
    if (locked.current) {
      return;
    }
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      onSuccess?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save changes');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return {
    busy,
    error,
    clearError: () => setError(null),
    run,
  };
}
