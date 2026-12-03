-- Shared, quiet study rooms. Room records are server-authoritative; member identities are never returned to clients.
BEGIN;

CREATE TABLE IF NOT EXISTS public.nepsis_focus_rooms (
  room_key text PRIMARY KEY CHECK (room_key IN ('quick-5', 'silent-25', 'deep-50')),
  duration_minutes smallint NOT NULL CHECK (
    (room_key = 'quick-5' AND duration_minutes = 5) OR
    (room_key = 'silent-25' AND duration_minutes = 25) OR
    (room_key = 'deep-50' AND duration_minutes = 50)
  ),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'scheduled', 'running', 'completed')),
  room_goal text NOT NULL DEFAULT '' CHECK (pg_catalog.char_length(room_goal) <= 100),
  scheduled_for timestamptz,
  started_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT nepsis_focus_rooms_schedule_state CHECK (
    (status = 'scheduled' AND scheduled_for IS NOT NULL AND started_at IS NULL) OR
    (status = 'running' AND started_at IS NOT NULL AND scheduled_for IS NULL) OR
    (status = 'waiting' AND scheduled_for IS NULL AND started_at IS NULL) OR
    (status = 'completed' AND scheduled_for IS NULL AND started_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.nepsis_focus_room_members (
  room_key text NOT NULL REFERENCES public.nepsis_focus_rooms(room_key) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  last_seen_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  needs_push boolean NOT NULL DEFAULT false,
  phone_free boolean NOT NULL DEFAULT false,
  PRIMARY KEY (room_key, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS nepsis_focus_room_one_active_room_per_user
  ON public.nepsis_focus_room_members(user_id);
CREATE INDEX IF NOT EXISTS nepsis_focus_room_members_room_idx
  ON public.nepsis_focus_room_members(room_key);

INSERT INTO public.nepsis_focus_rooms (room_key, duration_minutes)
VALUES ('quick-5', 5), ('silent-25', 25), ('deep-50', 50)
ON CONFLICT (room_key) DO NOTHING;

ALTER TABLE public.nepsis_focus_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nepsis_focus_room_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.nepsis_focus_rooms FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.nepsis_focus_room_members FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.nepsis_focus_room_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_snapshot jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'not_authenticated';
  END IF;

  UPDATE public.nepsis_focus_rooms
     SET status = 'running',
         started_at = scheduled_for,
         scheduled_for = NULL,
         updated_at = pg_catalog.clock_timestamp()
   WHERE status = 'scheduled'
     AND scheduled_for <= pg_catalog.clock_timestamp();

  UPDATE public.nepsis_focus_rooms
     SET status = 'completed',
         updated_at = pg_catalog.clock_timestamp()
   WHERE status = 'running'
     AND started_at + pg_catalog.make_interval(mins => duration_minutes) <= pg_catalog.clock_timestamp();

  DELETE FROM public.nepsis_focus_room_members AS m
   USING public.nepsis_focus_rooms AS r
   WHERE r.room_key = m.room_key
     AND r.status IN ('waiting', 'scheduled', 'completed')
     AND m.last_seen_at < pg_catalog.clock_timestamp() - INTERVAL '2 hours';

  UPDATE public.nepsis_focus_room_members AS m
     SET needs_push = false, phone_free = false
    FROM public.nepsis_focus_rooms AS r
   WHERE r.room_key = m.room_key
     AND r.status = 'completed';

  UPDATE public.nepsis_focus_room_members
     SET last_seen_at = pg_catalog.clock_timestamp()
   WHERE user_id = v_user_id;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'room_key', r.room_key,
        'duration_minutes', r.duration_minutes,
        'status', r.status,
        'goal', r.room_goal,
        'scheduled_for', r.scheduled_for,
        'started_at', r.started_at,
        'participants', (SELECT pg_catalog.count(*) FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key),
        'push_count', (SELECT pg_catalog.count(*) FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key AND m.needs_push),
        'phone_count', (SELECT pg_catalog.count(*) FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key AND m.phone_free),
        'joined', EXISTS (SELECT 1 FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key AND m.user_id = v_user_id),
        'my_needs_push', COALESCE((SELECT m.needs_push FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key AND m.user_id = v_user_id), false),
        'my_phone', COALESCE((SELECT m.phone_free FROM public.nepsis_focus_room_members AS m WHERE m.room_key = r.room_key AND m.user_id = v_user_id), false)
      ) ORDER BY r.duration_minutes
    ),
    '[]'::jsonb
  )
  INTO v_snapshot
  FROM public.nepsis_focus_rooms AS r;

  RETURN v_snapshot;
END;
$function$;

CREATE OR REPLACE FUNCTION public.nepsis_focus_room_action(
  p_action text,
  p_room_key text,
  p_goal text DEFAULT NULL,
  p_scheduled_for timestamptz DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.nepsis_focus_rooms%ROWTYPE;
  v_count integer;
  v_goal text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'not_authenticated';
  END IF;
  IF p_action IS NULL OR p_room_key IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_action';
  END IF;
  IF p_room_key NOT IN ('quick-5', 'silent-25', 'deep-50') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_room';
  END IF;
  IF p_action NOT IN ('join', 'leave', 'set_goal', 'start', 'schedule', 'toggle_push', 'toggle_phone') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_action';
  END IF;

  PERFORM public.nepsis_focus_room_snapshot();

  SELECT * INTO v_room
    FROM public.nepsis_focus_rooms
   WHERE room_key = p_room_key
   FOR UPDATE;

  IF p_action = 'join' THEN
    IF v_room.status = 'running' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_in_progress';
    END IF;
    DELETE FROM public.nepsis_focus_room_members
     WHERE user_id = v_user_id AND room_key <> p_room_key;
    SELECT pg_catalog.count(*) INTO v_count
      FROM public.nepsis_focus_room_members
     WHERE room_key = p_room_key AND user_id <> v_user_id;
    IF v_count >= 20 THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_full';
    END IF;
    INSERT INTO public.nepsis_focus_room_members (room_key, user_id)
    VALUES (p_room_key, v_user_id)
    ON CONFLICT (room_key, user_id) DO UPDATE
      SET last_seen_at = pg_catalog.clock_timestamp();
    RETURN true;
  END IF;

  IF p_action = 'leave' THEN
    DELETE FROM public.nepsis_focus_room_members
     WHERE room_key = p_room_key AND user_id = v_user_id;
    RETURN true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.nepsis_focus_room_members
     WHERE room_key = p_room_key AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'not_in_room';
  END IF;

  IF p_action = 'set_goal' THEN
    v_goal := pg_catalog.btrim(COALESCE(p_goal, ''));
    IF pg_catalog.char_length(v_goal) > 100 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_goal';
    END IF;
    IF v_room.status = 'running' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_is_running';
    END IF;
    UPDATE public.nepsis_focus_rooms
       SET room_goal = v_goal, updated_at = pg_catalog.clock_timestamp()
     WHERE room_key = p_room_key;
    RETURN true;
  END IF;

  IF p_action = 'start' THEN
    IF v_room.status = 'scheduled' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_is_scheduled';
    END IF;
    IF v_room.status = 'completed' AND
       v_room.started_at + pg_catalog.make_interval(mins => v_room.duration_minutes) + INTERVAL '30 seconds' > pg_catalog.clock_timestamp() THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_cooldown';
    END IF;
    IF v_room.status NOT IN ('waiting', 'completed') THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_is_running';
    END IF;
    UPDATE public.nepsis_focus_rooms
       SET status = 'running',
           started_at = pg_catalog.clock_timestamp(),
           scheduled_for = NULL,
           updated_at = pg_catalog.clock_timestamp()
     WHERE room_key = p_room_key;
    UPDATE public.nepsis_focus_room_members
       SET needs_push = false
     WHERE room_key = p_room_key;
    RETURN true;
  END IF;

  IF p_action = 'schedule' THEN
    IF v_room.status = 'running' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_is_running';
    END IF;
    IF p_scheduled_for IS NULL OR
       p_scheduled_for < pg_catalog.clock_timestamp() + INTERVAL '1 minute' OR
       p_scheduled_for > pg_catalog.clock_timestamp() + INTERVAL '24 hours' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_schedule';
    END IF;
    UPDATE public.nepsis_focus_rooms
       SET status = 'scheduled',
           scheduled_for = p_scheduled_for,
           started_at = NULL,
           updated_at = pg_catalog.clock_timestamp()
     WHERE room_key = p_room_key;
    RETURN true;
  END IF;

  IF p_action = 'toggle_push' THEN
    IF v_room.status <> 'running' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_not_running';
    END IF;
    UPDATE public.nepsis_focus_room_members
       SET needs_push = NOT needs_push, last_seen_at = pg_catalog.clock_timestamp()
     WHERE room_key = p_room_key AND user_id = v_user_id;
    RETURN true;
  END IF;

  IF p_action = 'toggle_phone' THEN
    IF v_room.status = 'running' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'room_is_running';
    END IF;
    UPDATE public.nepsis_focus_room_members
       SET phone_free = NOT phone_free, last_seen_at = pg_catalog.clock_timestamp()
     WHERE room_key = p_room_key AND user_id = v_user_id;
    RETURN true;
  END IF;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public.nepsis_focus_room_snapshot() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nepsis_focus_room_action(text, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nepsis_focus_room_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.nepsis_focus_room_action(text, text, text, timestamptz) TO authenticated;

COMMIT;
