/**
 * Opening the site through a shared link (docs/SPEC.md §5, "Shared-link counter"): when the
 * opened address carries the Share button's mark, a device that has made no check yet is marked
 * in progress as arriving through a shared link (sent on every weekly return ping), and the mark
 * is taken off the address so a bookmark or a copied address bar does not carry it on.
 */
import {
  attemptedWeeksOf,
  readProgress,
  withAttemptedWeeks,
  writeProgress,
  type ProgressStorage,
} from "../../learnerProgress/learnerProgress.js";
import { withSharedLinkOpened } from "../../weeklyReturnPing/attemptedWeeks.js";
import { sharedLinkOpening } from "../model/shareLink.js";

/**
 * Note a shared-link arrival at `openedAddress`; `replaceAddress` puts the unmarked address in the
 * address bar (history.replaceState in the browser).
 */
export function noteSharedLinkArrival(
  storage: ProgressStorage,
  openedAddress: string,
  replaceAddress: (address: string) => void,
): void {
  const { openedSharedLink, addressWithoutMark } = sharedLinkOpening(openedAddress);
  if (!openedSharedLink) {
    return;
  }
  const progress = readProgress(storage);
  const attemptedWeeks = attemptedWeeksOf(progress);
  const marked = withSharedLinkOpened(attemptedWeeks);
  if (marked !== attemptedWeeks) {
    writeProgress(storage, withAttemptedWeeks(progress, marked));
  }
  replaceAddress(addressWithoutMark);
}
