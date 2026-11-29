/**
 * Lint the mistake-families file on disk: read it and run the rules of mistakeFamilyLint.ts
 * against the misconception tags of the published reactions. Used by the linter's
 * lint-mistake-families command.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isRecord } from "../../../core/jsonValues/jsonValues.js";
import type { LintFinding } from "../findings/lintFindings.js";
import { lintMistakeFamilies } from "./mistakeFamilyLint.js";

/** Every lint finding of the mistake-families file at `mistakeFamiliesPath`. */
export function lintMistakeFamiliesFile(
  mistakeFamiliesPath: string,
  publishedMisconceptionTags: ReadonlySet<string>,
): LintFinding[] {
  let mistakeFamiliesDocument: unknown;
  try {
    mistakeFamiliesDocument = JSON.parse(readFileSync(mistakeFamiliesPath, "utf-8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ lintRuleId: "file-not-readable", lintLevel: "error", instancePath: "", message }];
  }
  return lintMistakeFamilies(mistakeFamiliesDocument, publishedMisconceptionTags);
}

/** The misconceptionTag of every misconception in one parsed reaction file. */
function misconceptionTagsOf(reactionDocument: unknown): string[] {
  const stateIdToState = isRecord(reactionDocument)
    ? reactionDocument["stateIdToState"]
    : undefined;
  if (!isRecord(stateIdToState)) {
    return [];
  }
  return Object.values(stateIdToState).flatMap((state) => {
    const misconceptions = isRecord(state) ? state["misconceptions"] : undefined;
    return Array.isArray(misconceptions)
      ? misconceptions.flatMap((misconception: unknown) => {
          const tag = isRecord(misconception) ? misconception["misconceptionTag"] : undefined;
          return typeof tag === "string" ? [tag] : [];
        })
      : [];
  });
}

/**
 * Every misconception tag used by a reaction file (*.json) anywhere under `publishedFolder`:
 * both fixtures/reactions (<slug>.json) and the backup content/published (<slug>/<n>.json), every
 * version, since a run of an older version still names its misconceptions.
 */
export function publishedMisconceptionTagsInFolder(publishedFolder: string): Set<string> {
  const reactionFiles = readdirSync(publishedFolder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => join(entry.parentPath, entry.name));
  return new Set(
    reactionFiles.flatMap((reactionFile) =>
      misconceptionTagsOf(JSON.parse(readFileSync(reactionFile, "utf-8"))),
    ),
  );
}
