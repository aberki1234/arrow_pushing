/**
 * The weekly return ping (docs/SPEC.md §5, "Weekly return ping"): what a device sends, at most
 * once per UTC ISO week, on its first check that week, and the server's check that a ping could
 * have been sent by an honest device.
 *
 * Terms
 *   active week   a UTC ISO week in which the device made at least one check in any run.
 *   ping          {isoWeek, playedInPreviousWeek, firstPlayedWeek, arrivedThroughSharedLink};
 *                 nothing else, no identifier. A site built before arrivedThroughSharedLink sends
 *                 the first three only: still accepted, its arrival counted as not reported.
 *   arrival       how the device came to the site, as counted: through a shared link, other, or
 *                 not reported.
 *
 * A ping is refused as impossible when
 *   - isoWeek is not the week it arrives in (the previous week is also accepted on Monday before
 *     01:00 UTC, for a device clock a little behind);
 *   - firstPlayedWeek is after isoWeek, or before EARLIEST_FIRST_PLAYED_WEEK;
 *   - playedInPreviousWeek is true in the device's first week;
 *   - the body is not an object of these fields with these types (the three week fields
 *     required, arrivedThroughSharedLink optional), or has any other field.
 */
import { isRecord } from "../jsonValues/jsonValues.js";
import { isIsoWeekText, utcIsoWeekOf, weeksBetween } from "./utcIsoWeeks.js";

/** The week the learner site first went live (23 to 29 Nov 2026): no progress is older. */
export const EARLIEST_FIRST_PLAYED_WEEK = "2026-W48";

/** How long into Monday (UTC) a ping for the previous week is still accepted: one hour. */
export const PREVIOUS_WEEK_GRACE_MILLISECONDS = 60 * 60 * 1000;

const PING_FIELD_NAMES = [
  "isoWeek",
  "playedInPreviousWeek",
  "firstPlayedWeek",
  "arrivedThroughSharedLink",
] as const;

export interface WeeklyReturnPing {
  /** The UTC ISO week the ping is for: the week of the device's first check that week. */
  readonly isoWeek: string;
  /** Whether the device made a check in the week before isoWeek. */
  readonly playedInPreviousWeek: boolean;
  /** The UTC ISO week of the device's first check ever: its cohort. */
  readonly firstPlayedWeek: string;
  /**
   * Whether the device opened a shared link (the Share button's) before its first check; absent
   * in a ping from a site built before the field.
   */
  readonly arrivedThroughSharedLink?: boolean;
}

/** How a device came to the site, as counted (SQL values, as PingRefusalKind's). */
export type DeviceArrival = "shared_link" | "other" | "not_reported";

export type PingCheckOutcome =
  | { readonly pingVerdict: "accepted"; readonly ping: WeeklyReturnPing }
  | { readonly pingVerdict: "impossible"; readonly impossibilityReason: string };

/** The body as a ping of exactly the three fields, or the reason it is not one. */
function pingShapeOf(body: unknown): WeeklyReturnPing | string {
  if (!isRecord(body)) {
    return "the body is not a JSON object";
  }
  const extraFieldNames = Object.keys(body).filter(
    (fieldName) => !(PING_FIELD_NAMES as readonly string[]).includes(fieldName),
  );
  if (extraFieldNames.length > 0) {
    return `unexpected field: ${extraFieldNames.join(", ")}`;
  }
  const { isoWeek, playedInPreviousWeek, firstPlayedWeek, arrivedThroughSharedLink } = body;
  if (!isIsoWeekText(isoWeek) || !isIsoWeekText(firstPlayedWeek)) {
    return "isoWeek and firstPlayedWeek must be ISO week texts such as 2026-W49";
  }
  if (typeof playedInPreviousWeek !== "boolean") {
    return "playedInPreviousWeek must be true or false";
  }
  if (arrivedThroughSharedLink === undefined) {
    return { isoWeek, playedInPreviousWeek, firstPlayedWeek };
  }
  if (typeof arrivedThroughSharedLink !== "boolean") {
    return "arrivedThroughSharedLink must be true or false";
  }
  return { isoWeek, playedInPreviousWeek, firstPlayedWeek, arrivedThroughSharedLink };
}

/** The arrival a ping is counted under. */
export function arrivalOf(ping: WeeklyReturnPing): DeviceArrival {
  if (ping.arrivedThroughSharedLink === undefined) {
    return "not_reported";
  }
  return ping.arrivedThroughSharedLink ? "shared_link" : "other";
}

/** The weeks a ping arriving at `receivedAt` may be for: this week, and last week just after. */
function acceptableWeeksAt(receivedAt: Date): string[] {
  const graceStart = new Date(receivedAt.getTime() - PREVIOUS_WEEK_GRACE_MILLISECONDS);
  return [...new Set([utcIsoWeekOf(receivedAt), utcIsoWeekOf(graceStart)])];
}

/** Why the ping's weeks could not come from an honest device, or null when they could. */
function weekImpossibility(ping: WeeklyReturnPing, receivedAt: Date): string | null {
  if (!acceptableWeeksAt(receivedAt).includes(ping.isoWeek)) {
    return `isoWeek ${ping.isoWeek} is not the week the ping arrived in`;
  }
  if (weeksBetween(ping.firstPlayedWeek, ping.isoWeek) < 0) {
    return "firstPlayedWeek is after isoWeek";
  }
  if (weeksBetween(EARLIEST_FIRST_PLAYED_WEEK, ping.firstPlayedWeek) < 0) {
    return `firstPlayedWeek is before ${EARLIEST_FIRST_PLAYED_WEEK}, when the site went live`;
  }
  if (ping.playedInPreviousWeek && ping.firstPlayedWeek === ping.isoWeek) {
    return "playedInPreviousWeek is true in the device's first week";
  }
  return null;
}

/**
 * Whether `body` (the parsed request body) is a ping an honest device could send at `receivedAt`.
 */
export function checkWeeklyReturnPing(body: unknown, receivedAt: Date): PingCheckOutcome {
  const pingOrReason = pingShapeOf(body);
  if (typeof pingOrReason === "string") {
    return { pingVerdict: "impossible", impossibilityReason: pingOrReason };
  }
  const impossibilityReason = weekImpossibility(pingOrReason, receivedAt);
  return impossibilityReason === null
    ? { pingVerdict: "accepted", ping: pingOrReason }
    : { pingVerdict: "impossible", impossibilityReason };
}
