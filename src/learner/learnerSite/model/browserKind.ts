/**
 * What kind of browser the site runs in, from its user agent (SPEC §5, "Keeping progress";
 * pipeline item 19). Read on the device only; nothing is sent.
 *
 * Terms (docs/schema-design.md §0)
 *   app browser  A browser inside another app (Instagram, Facebook, …), with storage apart from
 *                the learner's usual browser: progress made there stays there.
 *
 * Only apps that put a documented mark in the user agent are recognised. An app that opens links
 * in Safari's built-in viewer on iPhone looks exactly like Safari, so it cannot be.
 */

/** The apps whose browsers are recognised, by the name the notice shows. */
export type AppBrowserName =
  "Facebook" | "Messenger" | "Instagram" | "TikTok" | "Snapchat" | "LinkedIn" | "LINE";

export interface BrowserKind {
  /** null: not a recognised app browser. */
  readonly appBrowserName: AppBrowserName | null;
  readonly isAndroid: boolean;
  /**
   * Whether the site may call navigator.storage.persist(): only in Chromium browsers, which
   * decide without a prompt (Firefox asks the learner; Safari is untested; every iPhone browser
   * is Safari's engine), and not in an app browser.
   */
  readonly mayAskToKeepStorage: boolean;
}

// In order: Messenger's marks also carry FBAN or FB_IAB, so it is tried before Facebook.
const APP_BROWSER_MARKS: readonly (readonly [AppBrowserName, RegExp])[] = [
  ["Messenger", /FBAN\/Messenger|FB_IAB\/Orca/],
  ["Facebook", /FBAN\/|FBAV\/|FB_IAB\//],
  ["Instagram", /\bInstagram\b/],
  ["TikTok", /\bTikTok\b|musical_ly|BytedanceWebview/],
  ["Snapchat", /\bSnapchat\//],
  ["LinkedIn", /LinkedInApp/],
  ["LINE", /\bLine\//],
];

const ANDROID = /\bAndroid\b/;
const IOS = /\b(iPhone|iPad|iPod)\b/;
const CHROMIUM = /\b(Chrome|Chromium)\//;
// An Android web view (an app's own browser) marks itself "; wv)".
const ANDROID_WEB_VIEW = /;\s*wv\)/;

export function browserKindOf(userAgent: string): BrowserKind {
  const appBrowserName = APP_BROWSER_MARKS.find(([, mark]) => mark.test(userAgent))?.[0] ?? null;
  const isAndroid = ANDROID.test(userAgent);
  const mayAskToKeepStorage =
    appBrowserName === null &&
    CHROMIUM.test(userAgent) &&
    !IOS.test(userAgent) &&
    !ANDROID_WEB_VIEW.test(userAgent);
  return { appBrowserName, isAndroid, mayAskToKeepStorage };
}

/**
 * A link that most Android app browsers hand to Chrome: the page's address without its hash (an
 * intent link's own fragment carries the intent).
 */
export function openInChromeAddress(pageAddress: string): string {
  const address = new URL(pageAddress);
  const withoutScheme = `${address.host}${address.pathname}${address.search}`;
  const scheme = address.protocol.replace(/:$/, "");
  return `intent://${withoutScheme}#Intent;scheme=${scheme};package=com.android.chrome;end`;
}
