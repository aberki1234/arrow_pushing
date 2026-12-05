/**
 * A guard on .github/workflows/deploy-site.yml: the live site is built from content/ only. The
 * example files in fixtures/ (Master's example challenges among them) serve the tests and the
 * local `make catalogue`, and must never be deployed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { fixturesFolderPath } from "../../../testSupport/fixtureFiles.js";

const workflowText = readFileSync(
  join(fixturesFolderPath(), "..", ".github", "workflows", "deploy-site.yml"),
  "utf-8",
);

test("the deploy builds Master from content/master and content/masterQueue.json", () => {
  expect(workflowText).toContain(
    "--master-folder content/master --master-queue content/masterQueue.json",
  );
});

test("the deploy reads nothing from fixtures/", () => {
  expect(workflowText).not.toMatch(/fixtures\//);
});
