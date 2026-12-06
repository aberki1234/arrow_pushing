/**
 * The feedback form's routes (docs/SPEC.md §5, "Feedback form"). The decisions live in
 * src/server/learnerReportStore/ and src/core/learnerReports/; this file only answers HTTP.
 *
 * Routes
 *   POST   /api/feedback                 from the learner site only (Origin =
 *                                        LEARNER_SITE_ADDRESS), no session; body: the learner
 *                                        report as JSON, sent as text/plain (no preflight).
 *                                        Answers 201 {issueAddress: string | null}, 400 {error},
 *                                        429 over the rate limit, 403 from any other origin (and
 *                                        from every origin when LEARNER_SITE_ADDRESS is not set:
 *                                        the route is then left out). Readable by the learner
 *                                        site (CORS).
 *   GET    /api/learner-reports          the owner only (seeLearnerReports): {learnerReports},
 *                                        newest first, LEARNER_REPORTS_PER_PAGE at a time, each
 *                                        with its issueAddress (null without an issue);
 *                                        ?beforeId=<report id> for the next page.
 *   DELETE /api/learner-reports/:reportId  the owner only: 204, or 404 when there is none.
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { requireSiteAction } from "../../reactionDatabase/users/siteUsers.js";
import { createAddressRateLimiter } from "../../weeklyReturnCounters/addressRateLimit.js";
import {
  deleteLearnerReport,
  listLearnerReports,
} from "../../learnerReportStore/learnerReportRows.js";
import {
  LEARNER_REPORTS_PER_ADDRESS_PER_HOUR,
  type LearnerReportReceiver,
  receiveLearnerReport,
} from "../../learnerReportStore/learnerReportReceiving.js";
import type { IssueSettings } from "../../learnerReportStore/githubIssueOpening.js";
import { type Authentication, requireSignIn } from "./authentication.js";
import type { ServerDependencies, ServerEnvironment } from "../settings/serverDependencies.js";

export const LEARNER_REPORT_ROUTE = "/api/feedback";

export const LEARNER_REPORTS_PER_PAGE = 50;

/** Requests that share no CF-Connecting-IP (local runs) share one count. */
const UNKNOWN_CLIENT_ADDRESS = "unknown";

const POSITIVE_WHOLE_NUMBER = /^[1-9][0-9]{0,9}$/;

function parsedBody(bodyText: string): unknown {
  try {
    return JSON.parse(bodyText) as unknown;
  } catch {
    return undefined;
  }
}

/** The report id in a path or query, or null when it is not a positive whole number. */
function reportIdOf(text: string | undefined): number | null {
  return text !== undefined && POSITIVE_WHOLE_NUMBER.test(text) ? Number(text) : null;
}

/** The issue's page on GitHub, or null without an issue. */
function issueAddressOf(
  feedbackIssues: IssueSettings | null,
  issueNumber: number | null,
): string | null {
  return issueNumber === null || feedbackIssues === null
    ? null
    : `https://github.com/${feedbackIssues.repository}/issues/${String(issueNumber)}`;
}

function addSendingRoute(routes: Hono<ServerEnvironment>, dependencies: ServerDependencies): void {
  const { learnerSiteAddress, feedbackIssues } = dependencies.settings;
  if (learnerSiteAddress === null) {
    return;
  }
  const receiver: LearnerReportReceiver = {
    database: dependencies.database,
    rateLimiter: createAddressRateLimiter(LEARNER_REPORTS_PER_ADDRESS_PER_HOUR),
    issueOpening:
      feedbackIssues === null
        ? null
        : { issueSettings: feedbackIssues, fetchFunction: dependencies.fetchFunction },
    learnerSiteAddress,
  };
  const sendingPath = LEARNER_REPORT_ROUTE.replace(/^\/api/, "");
  routes.use(sendingPath, cors({ origin: learnerSiteAddress, allowMethods: ["POST"] }));
  routes.post(sendingPath, async (context) => {
    if (context.req.header("origin") !== learnerSiteAddress) {
      return context.json({ error: "reports are accepted from the learner site only" }, 403);
    }
    const receipt = await receiveLearnerReport(receiver, {
      clientAddress: context.req.header("cf-connecting-ip") ?? UNKNOWN_CLIENT_ADDRESS,
      body: parsedBody(await context.req.text()),
      receivedAt: new Date(),
    });
    if (receipt.receiptKind === "rateLimited") {
      return context.json({ error: "too many reports from this network; try again later" }, 429);
    }
    if (receipt.receiptKind === "refused") {
      return context.json({ error: receipt.refusalReason }, 400);
    }
    return context.json({ issueAddress: issueAddressOf(feedbackIssues, receipt.issueNumber) }, 201);
  });
}

function addOwnerRoutes(
  routes: Hono<ServerEnvironment>,
  dependencies: ServerDependencies,
  authentication: Authentication,
): void {
  const { database } = dependencies;
  routes.use("/learner-reports", requireSignIn(authentication, database));
  routes.use("/learner-reports/*", requireSignIn(authentication, database));
  routes.get("/learner-reports", async (context) => {
    await requireSiteAction(database, context.get("signedInUser").userId, "seeLearnerReports");
    const beforeId = reportIdOf(context.req.query("beforeId"));
    const storedReports = await listLearnerReports(database, {
      limit: LEARNER_REPORTS_PER_PAGE,
      beforeId,
    });
    const { feedbackIssues } = dependencies.settings;
    const learnerReports = storedReports.map((storedReport) => ({
      ...storedReport,
      issueAddress: issueAddressOf(feedbackIssues, storedReport.githubIssueNumber),
    }));
    return context.json({ learnerReports });
  });
  routes.delete("/learner-reports/:reportId", async (context) => {
    await requireSiteAction(database, context.get("signedInUser").userId, "seeLearnerReports");
    const reportId = reportIdOf(context.req.param("reportId"));
    if (reportId === null || !(await deleteLearnerReport(database, reportId))) {
      return context.json({ error: "no such learner report" }, 404);
    }
    return context.body(null, 204);
  });
}

/** The three routes, under /api; one rate limiter for the life of the server. */
export function learnerReportRoutes(
  dependencies: ServerDependencies,
  authentication: Authentication,
): Hono<ServerEnvironment> {
  const routes = new Hono<ServerEnvironment>();
  addSendingRoute(routes, dependencies);
  addOwnerRoutes(routes, dependencies, authentication);
  return routes;
}
