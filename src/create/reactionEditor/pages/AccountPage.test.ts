// @vitest-environment jsdom
/**
 * Component tests for AccountPage.svelte, Create's "Your account" (docs/SPEC.md §6, "Account
 * deletion"): what deleting removes and keeps, the typed confirmation, a refusal's reason, and
 * the owner told why their account stays.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, expect, test } from "vitest";
import { memoryContributorClient } from "../../../testSupport/memoryContributorClient.js";
import type { ContributorClient } from "../model/contributorClientInterface.js";
import AccountPage from "./AccountPage.svelte";

afterEach(() => {
  cleanup();
});

const CONTRIBUTOR = {
  userId: "user-5",
  displayName: "Sam Lee",
  siteActions: ["createReactions", "submitForReview", "deleteOwnAccount"],
};

/** Render the page; the addresses it sends the browser to are collected. */
function renderPage(client: ContributorClient, user = CONTRIBUTOR): { visited: string[] } {
  const visited: string[] = [];
  render(AccountPage, {
    props: {
      client,
      user,
      goToAddress: (address: string) => {
        visited.push(address);
      },
    },
  });
  return { visited };
}

test("explains what is deleted and kept, and deletes only once DELETE is typed", async () => {
  const calls: string[] = [];
  const page = renderPage(memoryContributorClient(calls));
  expect(screen.getByText(/Signed in as Sam Lee/)).toBeTruthy();
  const explanation = screen
    .getByRole("region", { name: "Delete your account" })
    .textContent.replace(/\s+/g, " ");
  for (const statement of [
    "sign-in",
    "access tokens",
    "not published yet",
    "CC BY-SA 4.0",
    "credits",
    "site owner",
    "cannot be undone",
  ]) {
    expect(explanation).toContain(statement);
  }
  const deleteButton = screen.getByRole("button", { name: "Delete my account" });
  expect(deleteButton.hasAttribute("disabled")).toBe(true);
  const confirmation = screen.getByLabelText(/Type DELETE to confirm/);
  await fireEvent.input(confirmation, { target: { value: "delete" } });
  expect(deleteButton.hasAttribute("disabled")).toBe(true);
  await fireEvent.input(confirmation, { target: { value: "DELETE" } });
  expect(deleteButton.hasAttribute("disabled")).toBe(false);
  await fireEvent.click(deleteButton);
  await screen.findByText(/Your account is deleted/);
  expect(calls).toEqual(["delete-account DELETE"]);
  expect(page.visited).toEqual(["/"]);
});

test("shows the server's reason when deleting is refused", async () => {
  const client: ContributorClient = {
    ...memoryContributorClient([]),
    deleteAccount: () =>
      Promise.resolve({ outcome: "refused", reason: "try again later", lintFindingCount: 0 }),
  };
  const page = renderPage(client);
  await fireEvent.input(screen.getByLabelText(/Type DELETE to confirm/), {
    target: { value: "DELETE" },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  await screen.findByText(/Not deleted: try again later/);
  expect(page.visited).toEqual([]);
});

test("tells the owner their account cannot be deleted, with no delete button", () => {
  renderPage(memoryContributorClient([]), {
    userId: "owner-id",
    displayName: "Owner Name",
    siteActions: ["createReactions", "publish", "manageUsers"],
  });
  expect(screen.getByText(/site owner's account cannot be deleted/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
});
