/**
 * Tests for addressRateLimit.ts: 120 pings per address per clock hour (docs/SPEC.md §5). The
 * expected counts follow from the limit itself; times are fixed so window boundaries are exact.
 */
import { describe, expect, test } from "vitest";
import { PINGS_PER_ADDRESS_PER_HOUR, createAddressRateLimiter } from "./addressRateLimit.js";

const TEN_PAST = new Date("2026-12-02T10:10:00Z");

function decisionsFor(count: number, clientAddress: string, requestedAt: Date): string[] {
  const rateLimiter = createAddressRateLimiter();
  return Array.from({ length: count }, () => rateLimiter.decide(clientAddress, requestedAt));
}

describe("the limit", () => {
  test("is 120 per address per hour", () => {
    expect(PINGS_PER_ADDRESS_PER_HOUR).toBe(120);
  });

  test("admits 120 requests, refuses the 121st first, then refuses again", () => {
    const decisions = decisionsFor(123, "203.0.113.7", TEN_PAST);
    expect(decisions.slice(0, 120).every((decision) => decision === "admitted")).toBe(true);
    expect(decisions.slice(120)).toEqual(["refusedFirstThisHour", "refusedAgain", "refusedAgain"]);
  });

  test("counts each address on its own", () => {
    const rateLimiter = createAddressRateLimiter(1);
    expect(rateLimiter.decide("203.0.113.7", TEN_PAST)).toBe("admitted");
    expect(rateLimiter.decide("198.51.100.2", TEN_PAST)).toBe("admitted");
    expect(rateLimiter.decide("203.0.113.7", TEN_PAST)).toBe("refusedFirstThisHour");
  });

  test("starts afresh when the next clock hour starts", () => {
    const rateLimiter = createAddressRateLimiter(1);
    expect(rateLimiter.decide("203.0.113.7", new Date("2026-12-02T10:59:59Z"))).toBe("admitted");
    expect(rateLimiter.decide("203.0.113.7", new Date("2026-12-02T10:59:59Z"))).toBe(
      "refusedFirstThisHour",
    );
    expect(rateLimiter.decide("203.0.113.7", new Date("2026-12-02T11:00:00Z"))).toBe("admitted");
  });
});
