-- The weekly return ping's counters (docs/SPEC.md §5, "Weekly return ping"). Counters only: no
-- row per ping, no address, no user agent. Kept indefinitely; the weekly backup (pg_dump as
-- arrowpush_readonly) includes them, hence the read-only policies.
CREATE TABLE arrowpush.weekly_return_ping_counts (
  iso_week text NOT NULL CHECK (iso_week ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$'),
  played_in_previous_week boolean NOT NULL,
  first_played_week text NOT NULL
    CHECK (first_played_week ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$'),
  ping_count integer NOT NULL CHECK (ping_count >= 0),
  PRIMARY KEY (iso_week, played_in_previous_week, first_played_week)
);

-- Pings refused, per week of arrival: "impossible" (answered 400) and "rate_limited" (429,
-- counted once per address per hour), so a bot or a client bug shows on the owner's page.
CREATE TABLE arrowpush.weekly_return_refusal_counts (
  iso_week text NOT NULL CHECK (iso_week ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$'),
  refusal_kind text NOT NULL CHECK (refusal_kind IN ('impossible', 'rate_limited')),
  refusal_count integer NOT NULL CHECK (refusal_count >= 0),
  PRIMARY KEY (iso_week, refusal_kind)
);

ALTER TABLE arrowpush.weekly_return_ping_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_only_select ON arrowpush.weekly_return_ping_counts
  FOR SELECT TO arrowpush_readonly USING (true);
ALTER TABLE arrowpush.weekly_return_refusal_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_only_select ON arrowpush.weekly_return_refusal_counts
  FOR SELECT TO arrowpush_readonly USING (true);
