/**
 * Check a mistake-families file against its schema (schema/mistakeFamilies.schema.json).
 *
 * Terms (docs/schema-design.md §0)
 *   misconception tag   An authored misconception's `misconceptionTag`: the same mistake across
 *                       reactions, in the author's words (e.g. "poor-leaving-group").
 *   mistake family      A named group of misconception tags with a learner-facing name and a
 *                       one-line rule: what the Review tab names and retests.
 *   mistake-families document   content/mistakeFamilies.json, parsed from JSON.
 */
import { Ajv2020 } from "ajv/dist/2020.js";
import mistakeFamiliesSchemaJson from "../../../schema/mistakeFamilies.schema.json";
import {
  schemaViolationsFromErrors,
  type SchemaViolation,
} from "../reactionFiles/schemaViolations.js";

export interface MistakeFamily {
  readonly mistakeFamilySlug: string;
  /** Learner-facing heading, e.g. "A leaving group must be able to leave". */
  readonly name: string;
  /** One learner-facing line stating the idea. */
  readonly rule: string;
  /** false: no mistake retest is made from it (only a reaction redo). Absent means true. */
  readonly retested?: boolean;
  readonly misconceptionTags: readonly string[];
}

export interface MistakeFamiliesDocument {
  readonly formatVersion: 1;
  /** In the order a learner meets the ideas. */
  readonly mistakeFamilies: readonly MistakeFamily[];
}

// allErrors: report every violation, not only the first.
const validateMistakeFamilies = new Ajv2020({ allErrors: true }).compile(mistakeFamiliesSchemaJson);

/** Every schema violation in the document, sorted by instance path; empty if it is valid. */
export function mistakeFamilySchemaViolations(mistakeFamiliesDocument: unknown): SchemaViolation[] {
  if (validateMistakeFamilies(mistakeFamiliesDocument)) {
    return [];
  }
  return schemaViolationsFromErrors(validateMistakeFamilies.errors ?? []);
}
