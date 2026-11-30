/**
 * The weekly return ping's counters in Postgres (docs/SPEC.md §5, "Weekly return ping"; tables
 * from migration 0005, arrival from 0007).
 *
 * Rules
 *   - A ping adds one to the count for its (isoWeek, playedInPreviousWeek, firstPlayedWeek,
 *     arrival); nothing else about it, or about the request, is stored.
 *   - A refused ping adds one to the count for (the week it arrived in, why it was refused).
 *   - Counts are added in one statement (insert, or add one on conflict), so concurrent pings
 *     never lose a count.
 */
import { sql } from "kysely";
import type { ReactionDatabase } from "../reactionDatabase/model/databaseTables.js";
import { arrivalOf, type WeeklyReturnPing } from "../../core/weeklyReturn/weeklyReturnPing.js";
import type {
  PingRefusalKind,
  WeeklyReturnPingCounter,
  WeeklyReturnRefusalCounter,
} from "../../core/weeklyReturn/weeklyReturnTables.js";

/** Everything the owner's Weekly return page is built from. */
export interface WeeklyReturnCounts {
  readonly pingCounters: readonly WeeklyReturnPingCounter[];
  readonly refusalCounters: readonly WeeklyReturnRefusalCounter[];
}

/** Add one to the counter of `ping`. */
export async function countPing(database: ReactionDatabase, ping: WeeklyReturnPing): Promise<void> {
  await database
    .insertInto("arrowpush.weeklyReturnPingCounts")
    .values({
      isoWeek: ping.isoWeek,
      playedInPreviousWeek: ping.playedInPreviousWeek,
      firstPlayedWeek: ping.firstPlayedWeek,
      arrival: arrivalOf(ping),
      pingCount: 1,
    })
    .onConflict((conflict) =>
      conflict
        .columns(["isoWeek", "playedInPreviousWeek", "firstPlayedWeek", "arrival"])
        .doUpdateSet({ pingCount: sql<number>`weekly_return_ping_counts.ping_count + 1` }),
    )
    .execute();
}

/** Add one to the refusals of `refusalKind` in `arrivalWeek`. */
export async function countRefusal(
  database: ReactionDatabase,
  arrivalWeek: string,
  refusalKind: PingRefusalKind,
): Promise<void> {
  await database
    .insertInto("arrowpush.weeklyReturnRefusalCounts")
    .values({ isoWeek: arrivalWeek, refusalKind, refusalCount: 1 })
    .onConflict((conflict) =>
      conflict.columns(["isoWeek", "refusalKind"]).doUpdateSet({
        refusalCount: sql<number>`weekly_return_refusal_counts.refusal_count + 1`,
      }),
    )
    .execute();
}

/** Every counter, ordered by week, then the other key columns. */
export async function readWeeklyReturnCounts(
  database: ReactionDatabase,
): Promise<WeeklyReturnCounts> {
  const pingCounters = await database
    .selectFrom("arrowpush.weeklyReturnPingCounts")
    .select(["isoWeek", "playedInPreviousWeek", "firstPlayedWeek", "arrival", "pingCount"])
    .orderBy("isoWeek")
    .orderBy("firstPlayedWeek")
    .orderBy("playedInPreviousWeek")
    .orderBy("arrival")
    .execute();
  const refusalCounters = await database
    .selectFrom("arrowpush.weeklyReturnRefusalCounts")
    .select(["isoWeek", "refusalKind", "refusalCount"])
    .orderBy("isoWeek")
    .orderBy("refusalKind")
    .execute();
  return { pingCounters, refusalCounters };
}
