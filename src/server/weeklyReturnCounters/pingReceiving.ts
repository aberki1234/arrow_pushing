/**
 * Receiving one weekly return ping (docs/SPEC.md §5): the rate limit first, then the check that
 * an honest device could have sent it, then the count.
 *
 * Steps
 *   1. Rate limit by client address: over the limit → "rateLimited" (the first refusal of the
 *      hour for that address is counted).
 *   2. checkWeeklyReturnPing: impossible → "impossible" (counted).
 *   3. Add one to the ping's counter → "counted".
 * Refusals are counted under the UTC week the request arrived in.
 */
import type { ReactionDatabase } from "../reactionDatabase/model/databaseTables.js";
import { utcIsoWeekOf } from "../../core/weeklyReturn/utcIsoWeeks.js";
import { checkWeeklyReturnPing } from "../../core/weeklyReturn/weeklyReturnPing.js";
import type { AddressRateLimiter } from "./addressRateLimit.js";
import { countPing, countRefusal } from "./pingCounting.js";

export type PingReceipt = "counted" | "impossible" | "rateLimited";

export interface PingRequest {
  /** The client's address (Cloudflare's CF-Connecting-IP), only for the rate limit. */
  readonly clientAddress: string;
  /** The parsed request body; undefined when it was not JSON. */
  readonly body: unknown;
  readonly receivedAt: Date;
}

export async function receiveWeeklyReturnPing(
  database: ReactionDatabase,
  rateLimiter: AddressRateLimiter,
  pingRequest: PingRequest,
): Promise<PingReceipt> {
  const { clientAddress, body, receivedAt } = pingRequest;
  const arrivalWeek = utcIsoWeekOf(receivedAt);
  const rateLimitDecision = rateLimiter.decide(clientAddress, receivedAt);
  if (rateLimitDecision !== "admitted") {
    if (rateLimitDecision === "refusedFirstThisHour") {
      await countRefusal(database, arrivalWeek, "rate_limited");
    }
    return "rateLimited";
  }
  const pingCheck = checkWeeklyReturnPing(body, receivedAt);
  if (pingCheck.pingVerdict === "impossible") {
    await countRefusal(database, arrivalWeek, "impossible");
    return "impossible";
  }
  await countPing(database, pingCheck.ping);
  return "counted";
}
