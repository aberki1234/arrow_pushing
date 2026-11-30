-- The shared-link counter (docs/SPEC.md §5, "Shared-link counter"): each weekly return ping says
-- whether the device arrived through a shared link, and its counter is kept apart by that
-- arrival. Counters from before this migration, and pings from a learner site built before the
-- field, are 'not_reported'.
ALTER TABLE arrowpush.weekly_return_ping_counts
  ADD COLUMN arrival text NOT NULL DEFAULT 'not_reported'
    CHECK (arrival IN ('shared_link', 'other', 'not_reported'));

ALTER TABLE arrowpush.weekly_return_ping_counts
  DROP CONSTRAINT weekly_return_ping_counts_pkey;
ALTER TABLE arrowpush.weekly_return_ping_counts
  ADD PRIMARY KEY (iso_week, played_in_previous_week, first_played_week, arrival);
