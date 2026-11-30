/**
 * The link the Share button copies (SPEC §5, "Share button"): the reaction version being
 * played, so a friend opens the same reaction; the daily puzzle shares the daily instead, so its
 * hidden name is not given away.
 *
 * The link is marked as shared with SHARE_MARK in its query (before the hash, which the site's
 * routes own): a device that opens it before its first check counts as arriving through a shared
 * link (SPEC §5, shared-link counter). The site takes the mark off the address once read.
 */
import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
import { siteRouteHash } from "./siteRoutes.js";

/** The query parameter marking a shared link: "?via=share". */
const SHARE_MARK = { parameterName: "via", parameterValue: "share" } as const;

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

/**
 * The page's address marked as shared, with its hash replaced:
 * ("https://x.com/#/a", "#/daily") -> "https://x.com/?via=share#/daily".
 */
export function shareAddressOf(currentAddress: string, shareHash: string): string {
  const address = new URL(currentAddress);
  address.searchParams.set(SHARE_MARK.parameterName, SHARE_MARK.parameterValue);
  address.hash = shareHash;
  return address.href;
}

export interface SharedLinkOpening {
  /** Whether the address carries the share mark. */
  readonly openedSharedLink: boolean;
  /** The address with the mark taken off (unchanged when there is none). */
  readonly addressWithoutMark: string;
}

/** Whether `openedAddress` is a shared link, and the address to show in its place. */
export function sharedLinkOpening(openedAddress: string): SharedLinkOpening {
  const address = new URL(openedAddress);
  const { parameterName, parameterValue } = SHARE_MARK;
  if (address.searchParams.get(parameterName) !== parameterValue) {
    return { openedSharedLink: false, addressWithoutMark: openedAddress };
  }
  address.searchParams.delete(parameterName);
  return { openedSharedLink: true, addressWithoutMark: address.href };
}
