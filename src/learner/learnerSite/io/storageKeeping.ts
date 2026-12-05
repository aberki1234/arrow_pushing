/**
 * Asking the browser to keep the site's storage (SPEC §5, "Keeping progress"; pipeline item 19):
 * navigator.storage.persist(), only in Chromium browsers, which grant or refuse without asking the
 * learner (learnerSite/model/browserKind.ts). The answer is not used: nothing is shown or sent.
 */
import { browserKindOf } from "../model/browserKind.js";

/** The part of the browser's StorageManager used here. */
export interface StorageKeeping {
  readonly persist: () => Promise<boolean>;
}

/** What asks to keep the storage in this browser, or undefined where the site may not ask. */
export function storageKeeperFor(
  userAgent: string,
  storage: StorageKeeping | undefined,
): (() => void) | undefined {
  if (storage === undefined || !browserKindOf(userAgent).mayAskToKeepStorage) {
    return undefined;
  }
  return () => {
    storage.persist().catch(() => undefined);
  };
}
