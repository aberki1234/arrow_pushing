/**
 * The weekly return ping's rate limit (docs/SPEC.md §5): at most PINGS_PER_ADDRESS_PER_HOUR
 * pings per client address in each clock hour, then 429.
 *
 * Rules
 *   - Counted in memory only, never stored; the counts of a past hour are dropped when the next
 *     hour starts (fixed one-hour windows, aligned to the clock).
 *   - Generous on purpose: a university network can put a whole lecture behind one address, and an
 *     honest device sends at most one ping a week.
 *   - The first refusal of an address in an hour is told apart from later ones, so the server
 *     counts a flood from one address once per hour, not once per request.
 */

/** 120 pings per address per hour. */
export const PINGS_PER_ADDRESS_PER_HOUR = 120;

export const RATE_LIMIT_WINDOW_MILLISECONDS = 60 * 60 * 1000;

/** admitted; refusedFirstThisHour (count it); refusedAgain (do not count it again). */
export type RateLimitDecision = "admitted" | "refusedFirstThisHour" | "refusedAgain";

export interface AddressRateLimiter {
  /** The decision for one request from `clientAddress` at `requestedAt`. */
  decide(clientAddress: string, requestedAt: Date): RateLimitDecision;
}

/** A rate limiter allowing `requestsPerWindow` per address per window of `windowMilliseconds`. */
export function createAddressRateLimiter(
  requestsPerWindow: number = PINGS_PER_ADDRESS_PER_HOUR,
  windowMilliseconds: number = RATE_LIMIT_WINDOW_MILLISECONDS,
): AddressRateLimiter {
  let currentWindowIndex = Number.NaN;
  let addressToRequestCount = new Map<string, number>();
  return {
    decide(clientAddress, requestedAt): RateLimitDecision {
      const windowIndex = Math.floor(requestedAt.getTime() / windowMilliseconds);
      if (windowIndex !== currentWindowIndex) {
        // A new hour: the last hour's counts are dropped, so addresses are never kept longer.
        currentWindowIndex = windowIndex;
        addressToRequestCount = new Map();
      }
      const requestCount = (addressToRequestCount.get(clientAddress) ?? 0) + 1;
      addressToRequestCount.set(clientAddress, requestCount);
      if (requestCount <= requestsPerWindow) {
        return "admitted";
      }
      return requestCount === requestsPerWindow + 1 ? "refusedFirstThisHour" : "refusedAgain";
    },
  };
}
