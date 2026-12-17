/** Runs a job for a key after a wait, and starts the wait again if the same key is asked for meanwhile. */
export interface Scheduler {
  schedule(key: string, delayMs: number, job: () => Promise<void>): void;
}

/**
 * The real one, using timers. A timer does not keep the server alive, and a restart loses it: that is
 * safe, because "out of date" is worked out from the data and the next page view starts the job again.
 */
export function createTimerScheduler(onError: (error: unknown) => void): Scheduler {
  const pending = new Map<string, NodeJS.Timeout>();
  return {
    schedule(key, delayMs, job) {
      const earlier = pending.get(key);
      if (earlier) clearTimeout(earlier);
      const timer = setTimeout(() => {
        pending.delete(key);
        job().catch(onError);
      }, delayMs);
      timer.unref();
      pending.set(key, timer);
    },
  };
}
