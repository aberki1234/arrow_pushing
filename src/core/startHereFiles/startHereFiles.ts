/**
 * The Start here file, content/startHere.json (schema/startHere.schema.json; SPEC §5 "Start
 * here"): the guided first session's tutorial reaction and, per level, the starter deck and track
 * suggested once the learner says their level.
 *
 * Terms (docs/schema-design.md §0)
 *   Start here        The tutorial (for a learner with no finished run), the level choice, and
 *                     the suggested starter deck and track; built into the catalogue as
 *                     `startHere`.
 *   Start here level  One answer to "Where are you with organic chemistry?", with the starter
 *                     deck and track it suggests.
 */
import { Ajv2020 } from "ajv/dist/2020.js";
import startHereSchemaJson from "../../../schema/startHere.schema.json";
import {
  schemaViolationsFromErrors,
  type SchemaViolation,
} from "../reactionFiles/schemaViolations.js";

export interface StartHereLevel {
  /** In the address of the suggestion: #/start/level/<startHereLevelSlug>. */
  readonly startHereLevelSlug: string;
  /** The answer as the learner reads it, e.g. "Starting out". */
  readonly name: string;
  /** One line under the name. */
  readonly description: string;
  readonly suggestedStarterDeckSlug: string;
  readonly suggestedTrackSlug: string;
}

export interface StartHere {
  readonly tutorialReactionSlug: string;
  /** In the level choice's order; the first also answers "Not sure". */
  readonly levels: readonly StartHereLevel[];
}

export interface StartHereDocument extends StartHere {
  readonly formatVersion: 1;
}

// allErrors: report every violation, not only the first.
const validateStartHere = new Ajv2020({ allErrors: true }).compile(startHereSchemaJson);

/** Every schema violation in the document, sorted by instance path; empty if it is valid. */
export function startHereSchemaViolations(startHereDocument: unknown): SchemaViolation[] {
  if (validateStartHere(startHereDocument)) {
    return [];
  }
  return schemaViolationsFromErrors(validateStartHere.errors ?? []);
}
