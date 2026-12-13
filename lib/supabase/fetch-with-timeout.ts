const DEFAULT_TIMEOUT_MS = 15_000;

export function createFetchWithTimeout(
  timeoutMs: number,
  fetchImplementation: typeof fetch = (input, init) =>
    globalThis.fetch(input, init),
): typeof fetch {
  return (input, init) =>
    new Promise<Response>((resolve, reject) => {
      const controller =
        typeof AbortController === "undefined" ? null : new AbortController();
      const originalSignal = init?.signal;
      let settled = false;

      const forwardAbort = () => controller?.abort();
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        controller?.abort();
        originalSignal?.removeEventListener("abort", forwardAbort);
        reject(new Error(`Supabase request timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        originalSignal?.removeEventListener("abort", forwardAbort);
      };

      if (originalSignal?.aborted) {
        forwardAbort();
      } else {
        originalSignal?.addEventListener("abort", forwardAbort, { once: true });
      }

      const requestInit = controller
        ? { ...init, signal: controller.signal }
        : init;

      Promise.resolve()
        .then(() => fetchImplementation(input, requestInit))
        .then(
          (response) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(response);
          },
          (error: unknown) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(error);
          },
        );
    });
}

export const fetchWithTimeout = createFetchWithTimeout(DEFAULT_TIMEOUT_MS);
