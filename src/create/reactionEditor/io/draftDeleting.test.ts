/** Tests for draftDeleting.ts: Delete on Your mechanisms. */
import { describe, expect, it } from "vitest";
import { deleteAndDescribe } from "./draftDeleting.js";
import type { ListedReactionFile } from "../model/reactionFileStoreInterface.js";

const FILES: readonly ListedReactionFile[] = [
  { fileName: "sn2.json", reactionSlug: "sn2", title: "SN2", creationProgress: null },
];

describe("Delete", () => {
  it("deletes the draft, lists again and names it", async () => {
    const events: string[] = [];
    const message = await deleteAndDescribe(
      "sn2.json",
      FILES,
      {
        deleteDraft: (fileName) => {
          events.push(`delete ${fileName}`);
          return Promise.resolve();
        },
      },
      () => events.push("list"),
    );
    expect(message).toEqual({ tone: "good", text: "Deleted SN2." });
    expect(events).toEqual(["delete sn2.json", "list"]);
  });

  it("gives the refusal's reason, without listing again", async () => {
    const events: string[] = [];
    const message = await deleteAndDescribe(
      "other.json",
      FILES,
      { deleteDraft: () => Promise.reject(new Error("it is another user's")) },
      () => events.push("list"),
    );
    expect(message).toEqual({ tone: "bad", text: "Not deleted: it is another user's" });
    expect(events).toEqual([]);
  });
});
