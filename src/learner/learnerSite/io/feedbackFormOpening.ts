/**
 * Opening the feedback form (docs/SPEC.md §5, "Feedback form") from anywhere on the learner site:
 * the top bar's Feedback button and the step screen's "Report a problem with this reaction" both
 * dispatch one window event, which App.svelte's form listens for. The sender exists only when the
 * build has a server address (VITE_CREATE_ADDRESS); without it neither entry point is shown.
 */
import type {
  LearnerReportType,
  ReactionContext,
} from "../../../core/learnerReports/learnerReportCheck.js";
import {
  type LearnerReportSender,
  createLearnerReportSender,
} from "../../learnerReportSending/learnerReportSending.js";
import { createAddressFromBuild } from "./buildAddresses.js";

/** What the form opens with. */
export interface FeedbackFormOpening {
  readonly reportType: LearnerReportType;
  /** Attached when opened from a reaction; null otherwise. */
  readonly reactionContext: ReactionContext | null;
  /** The heading the step screen shows (a daily puzzle's hides the reaction). */
  readonly reactionTitle: string | null;
}

const FEEDBACK_FORM_EVENT = "arrowpush-feedback-form";

/** The sender for this build, or null when it has no server address. */
export const learnerReportSender: LearnerReportSender | null = ((): LearnerReportSender | null => {
  const serverAddress = createAddressFromBuild();
  return serverAddress === null
    ? null
    : createLearnerReportSender(serverAddress, (url, init) => fetch(url, init));
})();

export function openFeedbackForm(opening: FeedbackFormOpening): void {
  window.dispatchEvent(
    new CustomEvent<FeedbackFormOpening>(FEEDBACK_FORM_EVENT, { detail: opening }),
  );
}

/** Call `listener` each time the form is asked to open; the returned function stops listening. */
export function listenForFeedbackForm(
  listener: (opening: FeedbackFormOpening) => void,
): () => void {
  const onEvent = (event: Event): void => {
    listener((event as CustomEvent<FeedbackFormOpening>).detail);
  };
  window.addEventListener(FEEDBACK_FORM_EVENT, onEvent);
  return () => {
    window.removeEventListener(FEEDBACK_FORM_EVENT, onEvent);
  };
}
