# Feedback from the site (pipeline item 23): plan

> **Status: agreed 2026-12-06** (the owner's answers are in §8); written into SPEC §5 ("Feedback form") and the
> pipeline as item 23. Human copy: `docs/feedback-form.html`. Where this page and the spec differ, the spec wins.
> The defaults in §3–§6 were chosen while planning and are open to change.

A learner who finds a wrong mechanism, a bug or a missing reaction today has to open a GitHub issue, which needs a
GitHub account and leaves the site. The feedback form lets them say it from the page they are on, with no account,
and turns each report into a GitHub issue the owner (or the triage skill) can work through.

It follows SynthWriter's feedback widget (a Feedback button, a modal with a type, a message and an optional pasted
screenshot; `POST /feedback` saves the report, opens a GitHub issue labelled `needs-triage`; an admin page lists the
reports; a triage skill labels the issues), changed in three places because this site is different:

- **No accounts**: SynthWriter's reports come from signed-in users. Here the route is anonymous, so it has its own
  rate limit, a daily cap on issues and a hidden honeypot field.
- **A public repository**: the issue is public. The learner is told so beside the Send button; the message goes into
  the issue in a code block (no mentions, links or images render); the screenshot never goes into the issue.
- **No email**: SynthWriter also emails each report. Here GitHub's own issue notifications do that job, and there is
  no contact field (owner, 2026-12-06): replies, if any, go on the public issue.

**Term** (`docs/schema-design.md` §0): a **learner report** is one message sent from the feedback form. "Feedback"
already means the validator's feedback on a check, so code says `learnerReport`; the site's buttons still say
"Feedback".

## 1. Where the form opens

- **Feedback** in the shared top bar, just left of About (in the ☰ menu on a phone). Learner site only; hidden when
  the build has no server address (as the weekly return ping).
- **Report a problem with this reaction**, a quiet link under the feedback panel on the step screen (practice,
  daily, Learn, decks, Review, Master steps). It opens the same form with the type set to *Problem with a reaction*
  and the **reaction context** attached.

## 2. The form

- **Type**: Problem with a reaction · Bug in the site · Suggestion · Other (`reaction`, `bug`, `suggestion`,
  `other`). Opened from the top bar it starts on *Bug in the site*.
- **Message**: required, at most 5,000 characters.
- **Screenshot** (optional): paste with Ctrl+V / ⌘V, or **Attach a screenshot** (a file picker, for phones). PNG or
  JPEG, scaled on the device so the long side is at most 1,600 px and re-encoded until it is under 600 KB; shown as a
  preview with Remove.
- **Attached** line, when opened from a reaction: "Nitration of benzene, version 3 · practice · step 2 of 4", with
  Remove.
- **Notice** beside Send: "Your message is posted publicly as a GitHub issue (the screenshot isn't). Don't include
  your name or email."
- **After sending**: "Thanks, sent." with a link to the public issue when one was opened, so the learner can follow
  it without an account. On a refusal: the reason (too many reports from this network, message too long) or "Couldn't
  send that; try again in a bit."

## 3. What is sent

`POST /api/feedback`, from the learner site only (its Origin, as the ping), JSON sent as `text/plain` (no
preflight), no credentials:

```json
{
  "reportType": "reaction",
  "message": "Step 2: the arrow should start from the lone pair on N, not the π bond.",
  "screenshot": { "dataUrl": "data:image/jpeg;base64,..." },
  "reactionContext": { "reactionSlug": "nitration-of-benzene", "versionNumber": 3, "mode": "practice",
                       "stepNumber": 2, "stepCount": 4 },
  "pageAddress": "#/practice/nitration-of-benzene",
  "website": ""
}
```

`screenshot` and `reactionContext` are optional. `pageAddress` is the hash route only (no query, at most 200
characters). `website` is the honeypot: a field hidden from people; when it is not empty the server answers as if it
were sent and keeps nothing. Nothing else: no identifier, no progress, no browser name.

## 4. The server

- **Checks** (`core/learnerReports/`): the type is one of the four; the message is 1–5,000 characters after
  trimming; the screenshot is a PNG or JPEG data URL of at most 600 KB decoded (so a report stays under the server's
  1 MiB body limit); the reaction context, when present, has a slug, positive whole numbers and a known mode.
  Anything else → 400.
- **Rate limit**: 5 reports per client address per clock hour (CF-Connecting-IP, held in memory only, as the ping);
  over it → 429.
- **Kept**: every accepted report goes into `arrowpush.learner_reports` (type, message, screenshot, reaction context,
  page address, the issue number when one was opened, received at). No address.
- **Issue**, best-effort after saving (a GitHub failure never fails the report): at most **20 issues per UTC day**;
  past that the report is kept without one. Title `[reaction] <first line of the message, 80 characters>`. Body: the
  type, the reaction (a link to it on the learner site, its version, mode and step) and page, "Screenshot: on
  Create's Feedback page (report 41)" when there is one, then the message in a code fence longer than any run of
  backticks in it, and "Sent from the site's feedback form." Labels `feedback`, `needs-triage` and the type.
- **Settings**: `FEEDBACK_ISSUE_REPOSITORY` (`owner/name`) and `FEEDBACK_ISSUE_TOKEN` (a fine-grained token with
  Issues read and write on that repository only), both or neither; without them reports are only kept.

## 5. The owner's Feedback page

Owner-only, in Create beside Weekly return (site action `seeLearnerReports`): newest first, 50 at a time, each with
its date, type, message, reaction context (a link to the reaction), page, screenshot (click to enlarge) and issue
link, and **Delete** (removes the report and its screenshot; the issue stays on GitHub).

## 6. Privacy note and triage

- The About page's privacy note gains a paragraph: what the form sends, that the message becomes a public GitHub
  issue, that the screenshot is seen only by the owner and can be deleted, and that the network address is used only
  for the hourly limit and never stored.
- **Triage**: the `triage-feedback` and `implement-approved-feedback` skills, ported from SynthWriter to
  `.claude/skills/`. Triage labels each `needs-triage` issue with a severity and an effort and a short comment, then
  `needs-approval`; implementing starts only when the owner swaps that for `approved`. The issue body is untrusted
  public text. A reaction problem is fixed as a new reaction version through Create (draft sync), not by editing
  `content/published/`.
- **If spam arrives** despite the limits: add Cloudflare Turnstile to the form (not built now).

## 7. Build order

1. `core/learnerReports/`: checking a report body; the issue's title, body and labels.
2. `server/learnerReportStore/`: the migration, saving, listing, deleting; receiving a report (rate limit, daily
   cap, the GitHub issue client); `backendServer/routes/learnerReportRoutes.ts`; the settings.
3. `learner/learnerReportSending/`: the request from the form's fields and the reaction context; sending it.
4. Learner site: the form, the top-bar button, the step screen's link, screenshot scaling; the About note.
5. Create: the Feedback page.
6. The two skills.

## 8. The owner's answers (2026-12-06)

- **Where reports go**: issues on the public repository plus the database (not a private repository, not the
  database alone).
- **Contact field**: none; reports are anonymous.
- **Scope**: the pasted screenshot, the reaction context (not in SynthWriter) and the triage skill all come across.
