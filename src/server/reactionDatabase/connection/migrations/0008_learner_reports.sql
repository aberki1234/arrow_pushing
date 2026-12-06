-- Learner reports from the learner site's feedback form (docs/SPEC.md §5, "Feedback form"). One
-- row per accepted report; no address, no identifier. The screenshot is kept here only (never in
-- the public GitHub issue) until the owner deletes the report on Create's Feedback page. The
-- weekly backup (pg_dump as arrowpush_readonly, encrypted) includes them, hence the policy.
CREATE TABLE arrowpush.learner_reports (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_type text NOT NULL CHECK (report_type IN ('reaction', 'bug', 'suggestion', 'other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 5000),
  screenshot_data_url text,
  reaction_context jsonb,
  page_address text,
  github_issue_number integer,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learner_reports_received_at_idx ON arrowpush.learner_reports (received_at);

ALTER TABLE arrowpush.learner_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_only_select ON arrowpush.learner_reports
  FOR SELECT TO arrowpush_readonly USING (true);
