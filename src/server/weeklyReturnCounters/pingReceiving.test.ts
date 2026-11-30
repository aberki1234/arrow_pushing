/**
 * Tests for pingReceiving.ts: rate limit, then the impossibility check, then the count
 * (docs/SPEC.md §5), on PGlite. Week 2026-W49 is Monday 2026-11-30 to Sunday 2026-12-06 (UTC).
 */
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  newMigratedDatabase,
} from "../../testSupport/temporaryDatabase.js";
import type {
  DatabaseConnection,
  ReactionDatabase,
} from "../reactionDatabase/model/databaseTables.js";
import { createAddressRateLimiter } from "./addressRateLimit.js";
import { readWeeklyReturnCounts } from "./pingCounting.js";
import { receiveWeeklyReturnPing } from "./pingReceiving.js";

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

const WEDNESDAY_OF_W49 = new Date("2026-12-02T12:00:00Z");
const VALID_BODY = {
  isoWeek: "2026-W49",
  playedInPreviousWeek: true,
  firstPlayedWeek: "2026-W48",
  arrivedThroughSharedLink: true,
};
const VALID_BODY_COUNTER = {
  isoWeek: "2026-W49",
  playedInPreviousWeek: true,
  firstPlayedWeek: "2026-W48",
  arrival: "shared_link",
  pingCount: 1,
};

function pingRequest(
  body: unknown,
  clientAddress = "203.0.113.7",
): {
  clientAddress: string;
  body: unknown;
  receivedAt: Date;
} {
  return { clientAddress, body, receivedAt: WEDNESDAY_OF_W49 };
}

test("a valid ping is counted", async () => {
  const receipt = await receiveWeeklyReturnPing(
    database,
    createAddressRateLimiter(),
    pingRequest(VALID_BODY),
  );
  expect(receipt).toBe("counted");
  const counts = await readWeeklyReturnCounts(database);
  expect(counts.pingCounters).toEqual([VALID_BODY_COUNTER]);
});

test("an impossible ping is not counted; its refusal is, under the week it arrived", async () => {
  const receipt = await receiveWeeklyReturnPing(
    database,
    createAddressRateLimiter(),
    pingRequest({ ...VALID_BODY, isoWeek: "2026-W50" }),
  );
  expect(receipt).toBe("impossible");
  expect(await readWeeklyReturnCounts(database)).toEqual({
    pingCounters: [],
    refusalCounters: [{ isoWeek: "2026-W49", refusalKind: "impossible", refusalCount: 1 }],
  });
});

test("a body that was not JSON is impossible", async () => {
  const receipt = await receiveWeeklyReturnPing(
    database,
    createAddressRateLimiter(),
    pingRequest(undefined),
  );
  expect(receipt).toBe("impossible");
});

test("over the limit: refused before any check, counted once per address per hour", async () => {
  const rateLimiter = createAddressRateLimiter(1);
  await receiveWeeklyReturnPing(database, rateLimiter, pingRequest(VALID_BODY));
  const receipts = [
    await receiveWeeklyReturnPing(database, rateLimiter, pingRequest(VALID_BODY)),
    await receiveWeeklyReturnPing(database, rateLimiter, pingRequest({ junk: true })),
  ];
  expect(receipts).toEqual(["rateLimited", "rateLimited"]);
  const counts = await readWeeklyReturnCounts(database);
  expect(counts.pingCounters).toEqual([VALID_BODY_COUNTER]);
  expect(counts.refusalCounters).toEqual([
    { isoWeek: "2026-W49", refusalKind: "rate_limited", refusalCount: 1 },
  ]);
});
