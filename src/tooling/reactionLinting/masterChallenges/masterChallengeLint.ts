/**
 * The Master linter's rules on one challenge file and on the queue file (docs/schema-design.md
 * §6.3). The rules that read the file system are in masterFolderLint.ts.
 *
 * Rules on a challenge file, in order
 *   schema-violation        (error)   the file breaks schema/masterChallenge.schema.json; nothing
 *                                     else is checked then.
 *   step-reaction-repeated  (error)   a reaction is the reaction of two steps.
 *   step-not-published      (warning) a step's reaction is not published; the catalogue build
 *                                     keeps the challenge out of the queue until it is.
 *   reagent-step-at-end     (error)   a step preparing a reagent is the first or last step: the
 *                                     map has no step before it to start from, or none after it
 *                                     to use the reagent.
 *   reagent-step-not-drawn  (error)   a step preparing a reagent has not-drawn arrows: they would
 *                                     have no structure on the line to point at.
 * Rules on the queue file
 *   schema-violation        (error)   the file breaks schema/masterQueue.schema.json.
 *   queued-challenge-missing (error)  a queued slug has no challenge file.
 */
import {
  type MasterChallengeDocument,
  type MasterQueueDocument,
  masterChallengeSchemaViolations,
  masterQueueSchemaViolations,
} from "../../../core/masterChallengeFiles/masterChallengeFiles.js";
import type { SchemaViolation } from "../../../core/reactionFiles/schemaViolations.js";
import { type LintFinding, lintError, lintWarning } from "../findings/lintFindings.js";

function schemaFindings(violations: readonly SchemaViolation[]): LintFinding[] {
  return violations.map((violation) => ({
    lintRuleId: "schema-violation",
    lintLevel: "error",
    instancePath: violation.instancePath,
    message: violation.message,
  }));
}

export function lintMasterChallenge(
  challengeDocument: unknown,
  publishedReactionSlugs: ReadonlySet<string>,
): LintFinding[] {
  const violations = masterChallengeSchemaViolations(challengeDocument);
  if (violations.length > 0) {
    return schemaFindings(violations);
  }
  const challenge = challengeDocument as MasterChallengeDocument; // schema-valid just above
  const seenSlugs = new Set<string>();
  const stepFindings = challenge.steps.flatMap((step, stepPosition) => {
    const where = ["steps", stepPosition, "reactionSlug"];
    const findings: LintFinding[] = [];
    if (seenSlugs.has(step.reactionSlug)) {
      findings.push(
        lintError("step-reaction-repeated", where, `${step.reactionSlug} is already a step`),
      );
    }
    seenSlugs.add(step.reactionSlug);
    if (!publishedReactionSlugs.has(step.reactionSlug)) {
      findings.push(
        lintWarning(
          "step-not-published",
          where,
          `${step.reactionSlug} is not published; the catalogue build keeps the challenge ` +
            "out of the queue until it is",
        ),
      );
    }
    return findings;
  });
  return [...stepFindings, ...reagentStepFindings(challenge)];
}

function reagentStepFindings(challenge: MasterChallengeDocument): LintFinding[] {
  const lastPosition = challenge.steps.length - 1;
  return challenge.steps.flatMap((step, stepPosition) => {
    if (step.preparesReagent !== true) {
      return [];
    }
    const where = ["steps", stepPosition, "preparesReagent"];
    if (stepPosition === 0 || stepPosition === lastPosition) {
      return [
        lintError(
          "reagent-step-at-end",
          where,
          "a step preparing a reagent needs a step before it and one after it to use it",
        ),
      ];
    }
    const hasNotDrawn = step.notDrawnBefore !== undefined || step.notDrawnAfter !== undefined;
    return hasNotDrawn
      ? [
          lintError(
            "reagent-step-not-drawn",
            where,
            "a step preparing a reagent has no structure on the map for not-drawn arrows",
          ),
        ]
      : [];
  });
}

export function lintMasterQueue(
  queueDocument: unknown,
  challengeSlugsWithFiles: ReadonlySet<string>,
): LintFinding[] {
  const violations = masterQueueSchemaViolations(queueDocument);
  if (violations.length > 0) {
    return schemaFindings(violations);
  }
  const queue = queueDocument as MasterQueueDocument; // schema-valid just above
  const weekCountsNotQueued = Object.keys(queue.challengeSlugToWeekCount ?? {})
    .filter((challengeSlug) => !queue.challengeSlugs.includes(challengeSlug))
    .map((challengeSlug) =>
      lintError(
        "week-count-not-queued",
        ["challengeSlugToWeekCount", challengeSlug],
        `${challengeSlug} has a week count but is not in challengeSlugs`,
      ),
    );
  return [...missingChallengeFindings(queue, challengeSlugsWithFiles), ...weekCountsNotQueued];
}

function missingChallengeFindings(
  queue: MasterQueueDocument,
  challengeSlugsWithFiles: ReadonlySet<string>,
): LintFinding[] {
  return queue.challengeSlugs.flatMap((challengeSlug, position) =>
    challengeSlugsWithFiles.has(challengeSlug)
      ? []
      : [
          lintError(
            "queued-challenge-missing",
            ["challengeSlugs", position],
            `no challenge file has the slug ${challengeSlug}`,
          ),
        ],
  );
}
