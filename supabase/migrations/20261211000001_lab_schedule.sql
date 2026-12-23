-- ============================================================
-- Admin-managed lab activity schedule: weekly routine activities and
-- dated agenda items. Read live by /schedule and by the
-- lab-schedule-ics Edge Function; edited in the admin dashboard.
-- All dates and times are wall-clock Asia/Jakarta.
-- ============================================================

CREATE TABLE se.lab_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('recurring', 'dated')),
  category TEXT NOT NULL DEFAULT 'meeting'
    CHECK (category IN ('meeting', 'reading-group', 'workshop', 'open-lab', 'seminar', 'deadline', 'other')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  title_id TEXT,
  description TEXT CHECK (char_length(description) <= 2000),
  description_id TEXT CHECK (char_length(description_id) <= 2000),
  weekday SMALLINT CHECK (weekday BETWEEN 1 AND 7),
  valid_from DATE,
  valid_until DATE,
  activity_date DATE,
  start_time TIME,
  end_time TIME,
  location TEXT,
  location_id TEXT,
  url TEXT CHECK (url ~* '^https?://'),
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT lab_activities_when CHECK (
    (kind = 'recurring' AND weekday IS NOT NULL) OR
    (kind = 'dated' AND activity_date IS NOT NULL)
  ),
  CONSTRAINT lab_activities_time_order CHECK (
    end_time IS NULL OR (start_time IS NOT NULL AND end_time > start_time)
  ),
  CONSTRAINT lab_activities_valid_range CHECK (
    valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from
  )
);

COMMENT ON TABLE se.lab_activities IS 'Lab activity schedule (weekly routine and dated agenda). Public read of published rows; every write is admin-only.';
COMMENT ON COLUMN se.lab_activities.weekday IS 'ISO weekday for recurring rows, 1 = Monday.';
COMMENT ON COLUMN se.lab_activities.start_time IS 'Asia/Jakarta wall-clock time. NULL means all day.';

ALTER TABLE se.lab_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lab_activities_select_published" ON se.lab_activities
  FOR SELECT USING (published);

CREATE POLICY "lab_activities_select_admin" ON se.lab_activities
  FOR SELECT USING ((SELECT se.get_user_role()) = 'admin');

CREATE POLICY "lab_activities_insert_admin" ON se.lab_activities
  FOR INSERT WITH CHECK ((SELECT se.get_user_role()) = 'admin');

CREATE POLICY "lab_activities_update_admin" ON se.lab_activities
  FOR UPDATE USING ((SELECT se.get_user_role()) = 'admin');

CREATE POLICY "lab_activities_delete_admin" ON se.lab_activities
  FOR DELETE USING ((SELECT se.get_user_role()) = 'admin');

-- SELECT/INSERT/UPDATE come from 002_grants.sql default privileges; DELETE does not.
GRANT DELETE ON se.lab_activities TO authenticated;

CREATE INDEX lab_activities_kind_date_idx ON se.lab_activities (kind, activity_date);

CREATE OR REPLACE FUNCTION se.lab_activities_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER lab_activities_set_updated_at
  BEFORE UPDATE ON se.lab_activities
  FOR EACH ROW EXECUTE FUNCTION se.lab_activities_set_updated_at();

NOTIFY pgrst, 'reload schema';
