/**
 * The weekly return ping's routes (docs/SPEC.md §5, "Weekly return ping"). The decisions live in
 * src/server/weeklyReturnCounters/ and src/core/weeklyReturn/; this file only answers HTTP.
 *
 * Routes
 *   POST /api/weekly-return-ping  from the learner site only (Origin = LEARNER_SITE_ADDRESS),
 *                                 no session; body: the ping as JSON, sent as text/plain (a
 *                                 simple cross-origin request, no preflight). Answers 204
 *                                 counted, 400 impossible, 429 over the rate limit, 403 from any
 *                                 other origin (and from every origin when LEARNER_SITE_ADDRESS
 *                                 is not set: the route is then left out, and the cross-site
 *                                 check refuses first). The answer allows the learner site to
 *                                 read its status (CORS).
 *   GET  /api/weekly-return       the owner only (seeWeeklyReturn): {pingCounters,
 *                                 refusalCounters, currentIsoWeek}, for the Weekly return page.
 *
 * crossSiteRequestAllowed also lets the learner site through to the feedback form's route
 * (learnerReportRoutes.ts).
 *
 * The client address for the rate limit is Cloudflare's CF-Connecting-IP (as for sign-in); it is
 * held in memory for the hour and never stored.
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { utcIsoWeekOf } from "../../../core/weeklyReturn/utcIsoWeeks.js";
import { requireSiteAction } from "../../reactionDatabase/users/siteUsers.js";
import {
  type AddressRateLimiter,
  createAddressRateLimiter,
} from "../../weeklyReturnCounters/addressRateLimit.js";
import { readWeeklyReturnCounts } from "../../weeklyReturnCounters/pingCounting.js";
import {
  type PingReceipt,
  receiveWeeklyReturnPing,
} from "../../weeklyReturnCounters/pingReceiving.js";
import { type Authentication, requireSignIn } from "./authentication.js";
import { LEARNER_REPORT_ROUTE } from "./learnerReportRoutes.js";
import type { ServerDependencies, ServerEnvironment } from "../settings/serverDependencies.js";

export const WEEKLY_RETURN_PING_ROUTE = "/api/weekly-return-ping";

/** Requests from one address that share no CF-Connecting-IP (local runs) share one count. */
const UNKNOWN_CLIENT_ADDRESS = "unknown";

const PING_RECEIPT_TO_HTTP_STATUS = { counted: 204, impossible: 400, rateLimited: 429 } as const;

/** The routes the learner site may POST to: the ping and the feedback form's learner reports. */
const LEARNER_SITE_ROUTES = [WEEKLY_RETURN_PING_ROUTE, LEARNER_REPORT_ROUTE];

/** Whether a request from `origin` to `path` may pass Hono's cross-site check (csrf()). */
export function crossSiteRequestAllowed(
  origin: string,
  path: string,
  publicBaseUrl: string,
  learnerSiteAddress: string | null,
): boolean {
  if (origin === publicBaseUrl) {
    return true;
  }
  return (
    learnerSiteAddress !== null &&
    origin === learnerSiteAddress &&
    LEARNER_SITE_ROUTES.includes(path)
  );
}

/** The parsed body text, or undefined when it is not JSON. */
function parsedBody(bodyText: string): unknown {
  try {
    return JSON.parse(bodyText) as unknown;
  } catch {
    return undefined;
  }
}

function addPingRoute(
  routes: Hono<ServerEnvironment>,
  dependencies: ServerDependencies,
  rateLimiter: AddressRateLimiter,
): void {
  const { learnerSiteAddress } = dependencies.settings;
  if (learnerSiteAddress === null) {
    // Without the learner site's address no one may send a ping: the route is left out.
    return;
  }
  const pingPath = WEEKLY_RETURN_PING_ROUTE.replace(/^\/api/, "");
  routes.use(pingPath, cors({ origin: learnerSiteAddress, allowMethods: ["POST"] }));
  routes.post(pingPath, async (context) => {
    if (context.req.header("origin") !== learnerSiteAddress) {
      return context.json({ error: "pings are accepted from the learner site only" }, 403);
    }
    const receipt: PingReceipt = await receiveWeeklyReturnPing(dependencies.database, rateLimiter, {
      clientAddress: context.req.header("cf-connecting-ip") ?? UNKNOWN_CLIENT_ADDRESS,
      body: parsedBody(await context.req.text()),
      receivedAt: new Date(),
    });
    return context.body(null, PING_RECEIPT_TO_HTTP_STATUS[receipt]);
  });
}

/** The two routes, under /api; one rate limiter for the life of the server. */
export function weeklyReturnRoutes(
  dependencies: ServerDependencies,
  authentication: Authentication,
  rateLimiter: AddressRateLimiter = createAddressRateLimiter(),
): Hono<ServerEnvironment> {
  const routes = new Hono<ServerEnvironment>();
  addPingRoute(routes, dependencies, rateLimiter);
  routes.use("/weekly-return", requireSignIn(authentication, dependencies.database));
  routes.get("/weekly-return", async (context) => {
    const { database } = dependencies;
    await requireSiteAction(database, context.get("signedInUser").userId, "seeWeeklyReturn");
    const counts = await readWeeklyReturnCounts(database);
    return context.json({ ...counts, currentIsoWeek: utcIsoWeekOf(new Date()) });
  });
  return routes;
}
