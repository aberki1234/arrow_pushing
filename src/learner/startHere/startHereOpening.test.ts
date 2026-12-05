/** Tests for startHereOpening.ts. */
import { expect, test } from "vitest";
import { runOf, stepOf } from "../../testSupport/progressExamples.js";
import { emptyProgress, withRun, withStartHereShown } from "../learnerProgress/learnerProgress.js";
import { opensStartHereByItself } from "./startHereOpening.js";

const PLAYED = withRun(
  emptyProgress(),
  runOf("sn2-hydroxide-bromomethane@1", "2026-12-05T09:00:00Z", [stepOf("firstTry")]),
);

const ON_HOME = { openedSharedLink: false, landsOnHome: true };

test("a device with no finished run that has not seen it, landing on Home, opens it", () => {
  expect(opensStartHereByItself(emptyProgress(), ON_HOME)).toBe(true);
});

test.each([
  ["once it has opened", withStartHereShown(emptyProgress()), ON_HOME],
  ["after a finished run", PLAYED, ON_HOME],
  ["on arrival through a shared link", emptyProgress(), { ...ON_HOME, openedSharedLink: true }],
  [
    "on a link to another page (#/daily, a deck)",
    emptyProgress(),
    { ...ON_HOME, landsOnHome: false },
  ],
])("not %s", (unusedName, progress, arrival) => {
  expect(opensStartHereByItself(progress, arrival)).toBe(false);
});
