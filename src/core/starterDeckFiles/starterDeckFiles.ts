/**
 * The starter decks file, content/starterDecks.json (schema/starterDecks.schema.json; SPEC §5
 * "Decks"): ready-made decks listed under Starter decks on Practice's My decks.
 *
 * Terms (docs/schema-design.md §0)
 *   starter deck   A ready-made deck, built into the catalogue as `starterDecks`; it opens like a
 *                  deck link and is saved to the learner's decks on its first play.
 */
import { Ajv2020 } from "ajv/dist/2020.js";
import starterDecksSchemaJson from "../../../schema/starterDecks.schema.json";
import {
  schemaViolationsFromErrors,
  type SchemaViolation,
} from "../reactionFiles/schemaViolations.js";

export interface StarterDeck {
  readonly starterDeckSlug: string;
  readonly name: string;
  /** One learner-facing line on what the deck is for. */
  readonly description: string;
  /** Published reaction slugs, in the deck's order. */
  readonly reactionSlugs: readonly string[];
}

export interface StarterDecksDocument {
  readonly formatVersion: 1;
  readonly starterDecks: readonly StarterDeck[];
}

// allErrors: report every violation, not only the first.
const validateStarterDecks = new Ajv2020({ allErrors: true }).compile(starterDecksSchemaJson);

/** Every schema violation in the document, sorted by instance path; empty if it is valid. */
export function starterDeckSchemaViolations(starterDecksDocument: unknown): SchemaViolation[] {
  if (validateStarterDecks(starterDecksDocument)) {
    return [];
  }
  return schemaViolationsFromErrors(validateStarterDecks.errors ?? []);
}
