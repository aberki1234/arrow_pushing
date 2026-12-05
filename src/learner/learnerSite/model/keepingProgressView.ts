/**
 * The words and the rules of Keeping progress's notices (SPEC §5, "Keeping progress"; pipeline
 * item 19): the app-browser bar, shown from the first page, which the learner can close and which
 * comes back once, on the first finished view; and the line for everyone on that view.
 */
import type { AppBrowserName } from "./browserKind.js";

export const PROGRESS_LINE_TEXT =
  "Your progress is saved in this browser on this device. Bookmark arrowpushing.com to come " +
  "back to it.";

export function appBrowserBarText(appBrowserName: AppBrowserName): string {
  return (
    `You're in ${appBrowserName}'s browser. Progress saved here stays here: open ArrowPush in ` +
    "your own browser to keep it."
  );
}

export interface AppBrowserBarState {
  readonly isShown: boolean;
  /** It came back once already, on the first finished view. */
  readonly cameBack: boolean;
}

export const APP_BROWSER_BAR_SHOWN: AppBrowserBarState = { isShown: true, cameBack: false };

export function dismissedBar(state: AppBrowserBarState): AppBrowserBarState {
  return { ...state, isShown: false };
}

/** The first finished view: a closed bar comes back, once. */
export function atFirstFinishedView(state: AppBrowserBarState): AppBrowserBarState {
  return state.isShown || state.cameBack ? state : { isShown: true, cameBack: true };
}

/** Sent on window by the first finished view, so a closed bar can come back. */
export const FIRST_FINISHED_VIEW_EVENT = "arrowpush:first-finished-view";
