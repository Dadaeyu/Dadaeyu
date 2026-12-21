-- 다대유 10초 현장 인증 체크인 테이블
CREATE TABLE IF NOT EXISTS public.tb_place_checkin (
  id BIGSERIAL PRIMARY KEY,
  place_key TEXT NOT NULL,
  place_title TEXT NOT NULL,
  tag TEXT NOT NULL CHECK (tag IN ('step_free_ok', 'toilet_ok', 'slope_caution', 'elevator_issue')),
  note TEXT,
  author_label TEXT DEFAULT '방문 이용자',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_place_checkin_place_key_created
  ON public.tb_place_checkin (place_key, created_at DESC);

ALTER TABLE public.tb_place_checkin ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'tb_place_checkin' AND policyname = 'Public read place checkins'
  ) THEN
    CREATE POLICY "Public read place checkins"
      ON public.tb_place_checkin
      FOR SELECT
      USING (true);
  END IF;
END $$;
