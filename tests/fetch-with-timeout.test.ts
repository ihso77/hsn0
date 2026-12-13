import { afterEach, describe, expect, it, vi } from "vitest";
import { createFetchWithTimeout } from "@/lib/supabase/fetch-with-timeout";

describe("Supabase request timeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("aborts stalled requests and rejects with a timeout error", async () => {
    vi.useFakeTimers();
    let requestSignal: AbortSignal | null | undefined;
    const fetchImplementation: typeof fetch = (_input, init) => {
      requestSignal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        requestSignal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };
    const request = createFetchWithTimeout(50, fetchImplementation)(
      "https://supabase.example.test",
    );
    const rejection = expect(request).rejects.toThrow("timed out after 50 ms");

    await vi.advanceTimersByTimeAsync(50);
    await rejection;

    expect(requestSignal?.aborted).toBe(true);
  });
});
