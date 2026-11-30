/**
 * Tests for pingCounting.ts and migrations 0005 and 0007: the weekly return counters on PGlite
 * (docs/SPEC.md §5, "Weekly return ping"). The reference is the spec's rule "counters, not
 * rows": the tests read the tables directly to check what is, and is not, stored.
 */
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  newMigratedDatabase,
} from "../../testSupport/temporaryDatabase.js";
import type {
  DatabaseConnection,
  ReactionDatabase,
} from "../reactionDatabase/model/databaseTables.js";
import { countPing, countRefusal, readWeeklyReturnCounts } from "./pingCounting.js";

let connection: DatabaseConnection;
let database: ReactionDatabase;

beforeAll(async () => {
  connection = await newMigratedDatabase();
  database = connection.database;
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  await emptyAllTables(connection);
});

const RETURNING_PING = {
  isoWeek: "2026-W49",
  playedInPreviousWeek: true,
  firstPlayedWeek: "2026-W48",
};

describe("counting pings", () => {
  test("repeated pings add up in one counter, with no row per ping", async () => {
    await countPing(database, RETURNING_PING);
    await countPing(database, RETURNING_PING);
    await countPing(database, RETURNING_PING);
    const rows = await database
      .selectFrom("arrowpush.weeklyReturnPingCounts")
      .selectAll()
      .execute();
    expect(rows).toEqual([{ ...RETURNING_PING, arrival: "not_reported", pingCount: 3 }]);
  });

  test("each (week, played before, first week) has its own counter", async () => {
    await countPing(database, RETURNING_PING);
    await countPing(database, { ...RETURNING_PING, playedInPreviousWeek: false });
    await countPing(database, {
      ...RETURNING_PING,
      firstPlayedWeek: "2026-W49",
      playedInPreviousWeek: false,
    });
    const counts = await readWeeklyReturnCounts(database);
    expect(counts.pingCounters).toHaveLength(3);
    expect(counts.pingCounters.every((counter) => counter.pingCount === 1)).toBe(true);
  });

  test("concurrent pings never lose a count", async () => {
    await Promise.all(Array.from({ length: 20 }, () => countPing(database, RETURNING_PING)));
    const counts = await readWeeklyReturnCounts(database);
    expect(counts.pingCounters[0]?.pingCount).toBe(20);
  });

  test("counters are read back ordered by week", async () => {
    await countPing(database, { ...RETURNING_PING, isoWeek: "2026-W50" });
    await countPing(database, RETURNING_PING);
    const counts = await readWeeklyReturnCounts(database);
    expect(counts.pingCounters.map((counter) => counter.isoWeek)).toEqual(["2026-W49", "2026-W50"]);
  });
});

describe("counting by arrival (SPEC §5, shared-link counter)", () => {
  test("each arrival (shared link, other, not reported) has its own counter", async () => {
    await countPing(database, { ...RETURNING_PING, arrivedThroughSharedLink: true });
    await countPing(database, { ...RETURNING_PING, arrivedThroughSharedLink: true });
    await countPing(database, { ...RETURNING_PING, arrivedThroughSharedLink: false });
    await countPing(database, RETURNING_PING);
    const counts = await readWeeklyReturnCounts(database);
    expect(
      counts.pingCounters.map((counter) => [counter.arrival, counter.pingCount]).sort(),
    ).toEqual([
      ["not_reported", 1],
      ["other", 1],
      ["shared_link", 2],
    ]);
  });
});

describe("counting refusals", () => {
  test("refusals add up per week of arrival and refusal kind", async () => {
    await countRefusal(database, "2026-W49", "impossible");
    await countRefusal(database, "2026-W49", "impossible");
    await countRefusal(database, "2026-W49", "rate_limited");
    const counts = await readWeeklyReturnCounts(database);
    expect(counts.refusalCounters).toEqual([
      { isoWeek: "2026-W49", refusalKind: "impossible", refusalCount: 2 },
      { isoWeek: "2026-W49", refusalKind: "rate_limited", refusalCount: 1 },
    ]);
  });

  test("nothing counted reads as two empty lists", async () => {
    expect(await readWeeklyReturnCounts(database)).toEqual({
      pingCounters: [],
      refusalCounters: [],
    });
  });
});

describe("migrations 0005 and 0007", () => {
  test("the tables hold counters only: no address, user agent or time of a ping", async () => {
    // CAMEL_CASE_PLUGIN renames result keys: table_name reads as tableName.
    const columns = await sql<{ tableName: string; columnName: string }>`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'arrowpush' AND table_name LIKE 'weekly_return_%'
      ORDER BY table_name, ordinal_position`.execute(database);
    expect(columns.rows.map((row) => `${row.tableName}.${row.columnName}`)).toEqual([
      "weekly_return_ping_counts.iso_week",
      "weekly_return_ping_counts.played_in_previous_week",
      "weekly_return_ping_counts.first_played_week",
      "weekly_return_ping_counts.ping_count",
      "weekly_return_ping_counts.arrival",
      "weekly_return_refusal_counts.iso_week",
      "weekly_return_refusal_counts.refusal_kind",
      "weekly_return_refusal_counts.refusal_count",
    ]);
  });

  test("the read-only role may read both tables, so the weekly backup includes them", async () => {
    const policies = await sql<{ tablename: string; roles: string }>`
      SELECT tablename, roles::text AS roles FROM pg_policies
      WHERE schemaname = 'arrowpush' AND tablename LIKE 'weekly_return_%'
      ORDER BY tablename`.execute(database);
    expect(policies.rows).toEqual([
      { tablename: "weekly_return_ping_counts", roles: "{arrowpush_readonly}" },
      { tablename: "weekly_return_refusal_counts", roles: "{arrowpush_readonly}" },
    ]);
  });

  test("a malformed week is refused by the table itself", async () => {
    await expect(countPing(database, { ...RETURNING_PING, isoWeek: "2026-W54" })).rejects.toThrow();
  });
});
