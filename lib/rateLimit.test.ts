import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimit } from "./rateLimit";

afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    for (let i = 0; i < 3; i++) {
      expect(rateLimit("test-a", "1.2.3.4", 3).limited).toBe(false);
    }
    const blocked = rateLimit("test-a", "1.2.3.4", 3);
    expect(blocked.limited).toBe(true);
    expect(blocked.retryAfter).toBe(60);

    vi.setSystemTime(60_001);
    expect(rateLimit("test-a", "1.2.3.4", 3).limited).toBe(false);
  });

  it("keeps separate budgets per bucket and per client", () => {
    expect(rateLimit("test-b", "a", 1).limited).toBe(false);
    expect(rateLimit("test-b", "b", 1).limited).toBe(false);
    expect(rateLimit("test-c", "a", 1).limited).toBe(false);
    expect(rateLimit("test-b", "a", 1).limited).toBe(true);
  });
});
