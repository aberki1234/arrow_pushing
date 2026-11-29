/**
 * Tests for utcIsoWeeks.ts. The reference is ISO 8601's week-date rule; the year-boundary dates
 * are the worked examples of the "ISO week date" article (e.g. 2008-12-29 is 2009-W01-1,
 * 2010-01-03 is 2009-W53-7), and 2026/2027 were worked by hand from 2026-01-01 being a Thursday.
 */
import { describe, expect, test } from "vitest";
import {
  isIsoWeekText,
  nextIsoWeek,
  previousIsoWeek,
  startOfIsoWeek,
  utcIsoWeekOf,
  weeksBetween,
} from "./utcIsoWeeks.js";

describe("the UTC ISO week of a moment", () => {
  test.each([
    ["2026-11-29T12:00:00Z", "2026-W48"],
    ["2026-11-23T00:00:00Z", "2026-W48"],
    ["2026-12-31T12:00:00Z", "2026-W53"],
    ["2027-01-01T12:00:00Z", "2026-W53"],
    ["2027-01-04T00:00:00Z", "2027-W01"],
    ["2008-12-29T12:00:00Z", "2009-W01"],
    ["2010-01-03T12:00:00Z", "2009-W53"],
    ["2005-01-01T12:00:00Z", "2004-W53"],
    ["2007-12-31T12:00:00Z", "2008-W01"],
  ])("%s lies in %s", (momentText, expectedWeek) => {
    expect(utcIsoWeekOf(new Date(momentText))).toBe(expectedWeek);
  });

  test("Sunday 23:59 UTC and Monday 00:00 UTC are in consecutive weeks", () => {
    expect(utcIsoWeekOf(new Date("2026-11-29T23:59:59.999Z"))).toBe("2026-W48");
    expect(utcIsoWeekOf(new Date("2026-11-30T00:00:00Z"))).toBe("2026-W49");
  });

  test("the week is the UTC week, whatever the offset the moment was written with", () => {
    // Monday 08:00 in Sydney (UTC+11) is still Sunday in UTC.
    expect(utcIsoWeekOf(new Date("2026-11-30T08:00:00+11:00"))).toBe("2026-W48");
  });
});

describe("well-formed ISO week texts", () => {
  test.each(["2026-W01", "2026-W49", "2026-W53", "2020-W53", "2009-W53"])("%s is one", (text) => {
    expect(isIsoWeekText(text)).toBe(true);
  });

  test.each([
    ["2027-W53", "2027 has 52 weeks"],
    ["2026-W00", "there is no week 0"],
    ["2026-W54", "no year has 54 weeks"],
    ["2026-W1", "the week has two digits"],
    ["2026W49", "the -W is missing"],
    ["2026-w49", "the W is a capital"],
    [" 2026-W49", "no spaces"],
    ["", "empty"],
  ])("%s is not (%s)", (text) => {
    expect(isIsoWeekText(text)).toBe(false);
  });

  test("a value that is not a string is not one", () => {
    expect(isIsoWeekText(202649)).toBe(false);
    expect(isIsoWeekText(null)).toBe(false);
  });
});

describe("neighbouring weeks", () => {
  test("the week before the first week of a year is the last week of the year before", () => {
    expect(previousIsoWeek("2027-W01")).toBe("2026-W53");
    expect(previousIsoWeek("2028-W01")).toBe("2027-W52");
    expect(previousIsoWeek("2026-W49")).toBe("2026-W48");
  });

  test("the week after the last week of a year is the first week of the next", () => {
    expect(nextIsoWeek("2026-W53")).toBe("2027-W01");
    expect(nextIsoWeek("2027-W52")).toBe("2028-W01");
    expect(nextIsoWeek("2026-W09")).toBe("2026-W10");
  });

  test("weeks between counts across a year boundary, negative when going back", () => {
    expect(weeksBetween("2026-W48", "2026-W48")).toBe(0);
    expect(weeksBetween("2026-W48", "2027-W01")).toBe(6);
    expect(weeksBetween("2027-W01", "2026-W48")).toBe(-6);
  });

  test("a week starts on its Monday at 00:00 UTC", () => {
    expect(startOfIsoWeek("2026-W49").toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(startOfIsoWeek("2009-W01").toISOString()).toBe("2008-12-29T00:00:00.000Z");
  });
});
