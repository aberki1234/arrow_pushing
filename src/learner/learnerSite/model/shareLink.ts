/**
 * The link the Share button copies (SPEC §5, "Share button"): the reaction version being
 * played, so a friend opens the same reaction; the daily puzzle shares the daily instead, so its
 * hidden name is not given away.
 */
import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
import { siteRouteHash } from "./siteRoutes.js";

export interface ShareSubject {
  readonly isDaily: boolean;
  readonly reactionSlug: string;
  readonly reactionVersion: number;
}

export function shareHashOf(subject: ShareSubject): string {
  return subject.isDaily
    ? siteRouteHash({ routeName: "daily" })
    : siteRouteHash({
        routeName: "play",
        reactionVersionRef: reactionVersionRef(subject.reactionSlug, subject.reactionVersion),
      });
}

/** The page's address with its hash replaced: ("https://x.com/#/a", "#/daily") -> "https://x.com/#/daily". */
export function shareAddressOf(currentAddress: string, shareHash: string): string {
  const hashStart = currentAddress.indexOf("#");
  const withoutHash = hashStart === -1 ? currentAddress : currentAddress.slice(0, hashStart);
  return `${withoutHash}${shareHash}`;
}
