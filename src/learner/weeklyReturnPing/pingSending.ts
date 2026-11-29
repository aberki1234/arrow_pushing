/**
 * Sending the weekly return ping to the server (docs/SPEC.md §5, "Weekly return ping").
 *
 * Rules
 *   - The body is the ping as JSON, sent as text/plain: a "simple" cross-origin request, so the
 *     browser sends it at once without asking the server first (no preflight), and keepalive lets
 *     it finish if the learner leaves the page.
 *   - Delivered only when the server answers 2xx. A refusal, a network error or a server asleep is
 *     "not delivered", never an error shown to the learner; the next check that week tries again.
 *   - One ping at a time: while a ping is on its way, further sends are dropped, so two quick
 *     checks cannot count the device twice.
 */
import type { WeeklyReturnPing } from "../../core/weeklyReturn/weeklyReturnPing.js";

/** The path of the ping route on the server (backendServer/routes/weeklyReturnRoutes.ts). */
export const WEEKLY_RETURN_PING_PATH = "/api/weekly-return-ping";

/** The global fetch, or a fake in tests. */
export type PingFetch = (url: string, init: RequestInit) => Promise<Response>;

/** Sends a ping; resolves to whether it was delivered. Never rejects. */
export type WeeklyReturnPinger = (ping: WeeklyReturnPing) => Promise<boolean>;

/**
 * A pinger sending to `serverAddress` ("https://create.arrowpushing.com") at
 * WEEKLY_RETURN_PING_PATH. A send while another is on its way resolves to false at once.
 */
export function createWeeklyReturnPinger(
  serverAddress: string,
  fetchFunction: PingFetch,
): WeeklyReturnPinger {
  const pingAddress = `${serverAddress.replace(/\/+$/, "")}${WEEKLY_RETURN_PING_PATH}`;
  let pingOnItsWay = false;
  return async (ping) => {
    if (pingOnItsWay) {
      return false;
    }
    pingOnItsWay = true;
    try {
      const answer = await fetchFunction(pingAddress, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(ping),
        keepalive: true,
        // No cookies or credentials: the ping carries nothing that could identify the learner.
        credentials: "omit",
      });
      return answer.ok;
    } catch {
      return false;
    } finally {
      pingOnItsWay = false;
    }
  };
}
