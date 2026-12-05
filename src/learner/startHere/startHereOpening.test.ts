/** Tests for startHereOpening.ts. */
import { expect, test } from "vitest";
import { runOf, stepOf } from "../../testSupport/progressExamples.js";
import { emptyProgress, withRun, withStartHereShown } from "../learnerProgress/learnerProgress.js";
import { opensStartHereByItself } from "./startHereOpening.js";

const PLAYED = withRun(
  emptyProgress(),
  runOf("sn2-hydroxide-bromomethane@1", "2026-12-05T09:00:00Z", [stepOf("firstTry")]),
);

test("a device with no finished run that has not seen it opens the tutorial", () => {
  expect(opensStartHereByItself(emptyProgress(), false)).toBe(true);
});

test.each([
  ["once it has opened", withStartHereShown(emptyProgress()), false],
  ["after a finished run", PLAYED, false],
  ["on arrival through a shared link", emptyProgress(), true],
])("not %s", (unusedName, progress, openedSharedLink) => {
  expect(opensStartHereByItself(progress, openedSharedLink)).toBe(false);
});
