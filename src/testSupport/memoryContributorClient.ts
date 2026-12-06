/**
 * Create's contributor and review API, in memory, for component tests of the Create app
 * (moved out of reactionEditor/app/EditorApp.test.ts, which had reached the 500-line limit).
 */
import type {
  ContributorClient,
  RequestOutcome,
  ReviewDecision,
  SignInProvider,
} from "../create/reactionEditor/model/contributorClientInterface.js";
import { exampleReaction } from "./reactionEdits.js";

/** The contributor and review API, in memory: one SN2 submission waiting. `calls` records each. */
export function memoryContributorClient(calls: string[]): ContributorClient {
  const sn2 = exampleReaction("sn2-hydroxide-bromomethane.json");
  return {
    signInProviders: (): Promise<SignInProvider[]> => Promise.resolve(["github", "google"]),
    signInAddress: (provider) => Promise.resolve(`https://${provider}.example/authorize?state=x`),
    submit: (reactionSlug, licenceAgreed, submissionNote): Promise<RequestOutcome> => {
      calls.push(`submit ${reactionSlug} ${String(licenceAgreed)} ${submissionNote}`);
      return Promise.resolve({ outcome: "done" });
    },
    reviewNotes: () => Promise.resolve(null),
    reviewQueue: () =>
      Promise.resolve([
        {
          reactionSlug: "sn2-hydroxide-bromomethane",
          reactionVersion: 1,
          title: "SN2 substitution",
          authorName: "Sam Lee",
          ownerName: "Sam Lee",
          submittedAt: new Date().toISOString(),
          submissionNote: "First one",
          queueKind: "newReaction",
        },
      ]),
    reviewMaterial: (reactionSlug) =>
      Promise.resolve({
        reactionSlug,
        reactionVersion: 1,
        submitted: sn2,
        previousPublished: null,
        previousVersion: null,
        authorName: "Sam Lee",
        submissionNote: "First one",
      }),
    review: (
      reactionSlug,
      decision: { reviewDecision: ReviewDecision; comment: string },
    ): Promise<RequestOutcome> => {
      calls.push(`review ${reactionSlug} ${decision.reviewDecision} ${decision.comment}`);
      return Promise.resolve({ outcome: "done" });
    },
    ...accountAndOwnerCalls(calls),
  };
}

/** Signing out, deleting the account, and the owner's pages (empty). */
function accountAndOwnerCalls(
  calls: string[],
): Pick<
  ContributorClient,
  | "signOut"
  | "deleteAccount"
  | "users"
  | "setRole"
  | "weeklyReturnCounts"
  | "learnerReports"
  | "deleteLearnerReport"
> {
  return {
    signOut: (): Promise<void> => {
      calls.push("sign-out");
      return Promise.resolve();
    },
    deleteAccount: (confirmation): Promise<RequestOutcome> => {
      calls.push(`delete-account ${confirmation}`);
      return Promise.resolve({ outcome: "done" });
    },
    users: () => Promise.resolve([]),
    setRole: () => Promise.resolve({ outcome: "done" }),
    weeklyReturnCounts: () =>
      Promise.resolve({ pingCounters: [], refusalCounters: [], currentIsoWeek: "2026-W49" }),
    learnerReports: () => Promise.resolve([]),
    deleteLearnerReport: () => Promise.resolve({ outcome: "done" }),
  };
}
