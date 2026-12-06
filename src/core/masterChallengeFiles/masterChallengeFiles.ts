/**
 * The Master files (docs/schema-design.md §6.3; docs/SPEC.md §1 "Master"): one file per
 * challenge, content/master/<challengeSlug>.json (schema/masterChallenge.schema.json), and the
 * queue, content/masterQueue.json (schema/masterQueue.schema.json).
 *
 * Terms (docs/schema-design.md §0)
 *   Master challenge  A synthesis shown as a route map; its steps are published reactions,
 *                     played one after another in a Master week, then a debrief.
 *   Master step       One step of a challenge: a reaction, with the routine "not drawn" steps
 *                     before and after it as condition lines.
 *   Master queue      The challenges in the order new weeks will show them.
 */
import { Ajv2020 } from "ajv/dist/2020.js";
import masterChallengeSchemaJson from "../../../schema/masterChallenge.schema.json";
import masterQueueSchemaJson from "../../../schema/masterQueue.schema.json";
import {
  schemaViolationsFromErrors,
  type SchemaViolation,
} from "../reactionFiles/schemaViolations.js";

/** A structure in a reaction file's state format (the shape of the catalogue's SchemeState). */
export interface MasterTargetState {
  readonly mappedSmiles: string;
  /** Map number (as JSON key text) to [x, y] in RDKit units. */
  readonly mapNumberToCoordinates: Readonly<Record<string, readonly number[]>>;
  readonly bondToWedgeStyle?: Readonly<Record<string, "wedge" | "dash">>;
}

export interface MasterStep {
  readonly reactionSlug: string;
  readonly notDrawnBefore?: readonly string[];
  readonly notDrawnAfter?: readonly string[];
  /** The step makes a reagent the next step uses (a catalyst's iminium ion): off the map's line. */
  readonly preparesReagent?: true;
}

export interface MasterChallenge {
  readonly challengeSlug: string;
  readonly title: string;
  readonly goal: string;
  readonly steps: readonly MasterStep[];
  readonly targetState?: MasterTargetState;
  readonly debrief: string;
  readonly debriefFigurePaths?: readonly string[];
}

export interface MasterChallengeDocument extends MasterChallenge {
  readonly formatVersion: 1;
}

export interface MasterQueueDocument {
  readonly formatVersion: 1;
  readonly challengeSlugs: readonly string[];
  /** A queued challenge shown for this many consecutive weeks (absent: one). */
  readonly challengeSlugToWeekCount?: Readonly<Record<string, number>>;
}

// allErrors: report every violation, not only the first.
const validateMasterChallenge = new Ajv2020({ allErrors: true }).compile(masterChallengeSchemaJson);
const validateMasterQueue = new Ajv2020({ allErrors: true }).compile(masterQueueSchemaJson);

/** Every schema violation in a challenge file, sorted by instance path; empty if it is valid. */
export function masterChallengeSchemaViolations(document: unknown): SchemaViolation[] {
  if (validateMasterChallenge(document)) {
    return [];
  }
  return schemaViolationsFromErrors(validateMasterChallenge.errors ?? []);
}

/** Every schema violation in the queue file, sorted by instance path; empty if it is valid. */
export function masterQueueSchemaViolations(document: unknown): SchemaViolation[] {
  if (validateMasterQueue(document)) {
    return [];
  }
  return schemaViolationsFromErrors(validateMasterQueue.errors ?? []);
}
