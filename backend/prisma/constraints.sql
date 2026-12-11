-- PostgreSQL integrity constraints required by Constitution & Implementation Plan
CREATE UNIQUE INDEX IF NOT EXISTS activity_assignments_active_unique
  ON activity_assignments (user_id, activity_id)
  WHERE revoked_at IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_activities_dates') THEN
    ALTER TABLE activities ADD CONSTRAINT chk_activities_dates CHECK (end_date >= start_date);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_photos_latitude') THEN
    ALTER TABLE photos ADD CONSTRAINT chk_photos_latitude CHECK (latitude >= -90 AND latitude <= 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_photos_longitude') THEN
    ALTER TABLE photos ADD CONSTRAINT chk_photos_longitude CHECK (longitude >= -180 AND longitude <= 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_photos_gps_accuracy') THEN
    ALTER TABLE photos ADD CONSTRAINT chk_photos_gps_accuracy CHECK (gps_accuracy >= 0);
  END IF;
END $$;
