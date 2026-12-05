/** Tests for browserKind.ts: real user agents, as each browser or app sends them. */
import { describe, expect, test } from "vitest";
import { browserKindOf, openInChromeAddress } from "./browserKind.js";

const ANDROID_WEBVIEW =
  "Mozilla/5.0 (Linux; Android 13; SM-S901B Build/TP1A.220624.014; wv) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.163 Mobile Safari/537.36";
const IPHONE_WEBVIEW =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Mobile/15E148";

const APP_BROWSERS: readonly (readonly [string, string, boolean])[] = [
  [
    "Instagram",
    `${ANDROID_WEBVIEW} Instagram 309.1.0.41.113 Android (33/13; 480dpi; 1080x2340; samsung; ` +
      "SM-S901B; r0q; qcom; en_GB; 541635890)",
    true,
  ],
  [
    "Instagram",
    `${IPHONE_WEBVIEW} Instagram 308.0.2.18.106 (iPhone14,5; iOS 17_1; en_GB; en-GB; ` +
      "scale=3.00; 1170x2532; 534961953)",
    false,
  ],
  [
    "Facebook",
    `${IPHONE_WEBVIEW} [FBAN/FBIOS;FBAV/440.0.0.33.117;FBBV/123;FBDV/iPhone14,5;FBMD/iPhone;` +
      "FBSN/iOS;FBSV/17.1;FBSS/3;FBID/phone;FBLC/en_GB;FBOP/5]",
    false,
  ],
  ["Facebook", `${ANDROID_WEBVIEW} [FB_IAB/FB4A;FBAV/441.0.0.23.105;]`, true],
  ["Messenger", `${ANDROID_WEBVIEW} [FB_IAB/Orca-Android;FBAV/437.0.0.17.117;]`, true],
  [
    "Messenger",
    `${IPHONE_WEBVIEW} [FBAN/MessengerForiOS;FBAV/440.0.0.33.117;FBDV/iPhone14,5]`,
    false,
  ],
  ["TikTok", `${ANDROID_WEBVIEW} trill_320503 BytedanceWebview/d8a21c6 TikTok 32.5.3`, true],
  ["TikTok", `${IPHONE_WEBVIEW} musical_ly_32.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store`, false],
  ["Snapchat", `${IPHONE_WEBVIEW} Snapchat/12.60.0.43 (iPhone14,5; iOS 17.1; gzip)`, false],
  ["LinkedIn", `${IPHONE_WEBVIEW} [LinkedInApp]/9.29.6123`, false],
  ["LINE", `${ANDROID_WEBVIEW} Line/13.20.0/IAB`, true],
];

// Each: its name, its user agent, whether Android, whether the site may ask to keep storage.
const OTHER_BROWSERS: readonly (readonly [string, string, boolean, boolean])[] = [
  [
    "Chrome on Android",
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/120.0.0.0 Mobile Safari/537.36",
    true,
    true,
  ],
  [
    "Samsung Internet",
    "Mozilla/5.0 (Linux; Android 13; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
    true,
    true,
  ],
  [
    "Chrome on Windows",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/120.0.0.0 Safari/537.36",
    false,
    true,
  ],
  [
    "Edge on Windows",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.61",
    false,
    true,
  ],
  [
    "Firefox on Android (it would ask the learner)",
    "Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0",
    true,
    false,
  ],
  [
    "Safari on iPhone (not tested)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 " +
      "(KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1",
    false,
    false,
  ],
  [
    "Chrome on iPhone (Safari's engine underneath)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 " +
      "(KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1",
    false,
    false,
  ],
  ["An Android app's plain web view", ANDROID_WEBVIEW, true, false],
];

describe("browserKindOf", () => {
  test.each(APP_BROWSERS)("recognises %s's browser", (appBrowserName, userAgent, isAndroid) => {
    expect(browserKindOf(userAgent)).toEqual({
      appBrowserName,
      isAndroid,
      mayAskToKeepStorage: false,
    });
  });

  test.each(OTHER_BROWSERS)(
    "%s is no app browser",
    (...[, userAgent, isAndroid, mayAskToKeepStorage]) => {
      expect(browserKindOf(userAgent)).toEqual({
        appBrowserName: null,
        isAndroid,
        mayAskToKeepStorage,
      });
    },
  );
});

describe("openInChromeAddress", () => {
  test("hands the site's address to Chrome on Android, without the page's hash", () => {
    expect(openInChromeAddress("https://arrowpushing.com/#/practice")).toBe(
      "intent://arrowpushing.com/#Intent;scheme=https;package=com.android.chrome;end",
    );
  });

  test("keeps a path and a port", () => {
    expect(openInChromeAddress("http://localhost:5173/app/?x=1#/")).toBe(
      "intent://localhost:5173/app/?x=1#Intent;scheme=http;package=com.android.chrome;end",
    );
  });
});
