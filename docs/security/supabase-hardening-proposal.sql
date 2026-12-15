-- PROPOSAL ONLY. Not applied live. Needs Alexandros approval and a
-- Supabase branch/local test with rollback before any production run.
-- Source: read-only audit 2026-12-15 (RLS own-row policies verified,
-- anon has no private-table access; these are defense-in-depth revokes).

begin;

-- RLS does not apply to TRUNCATE. PostgREST does not expose it today,
-- but authenticated should never hold these privileges on user tables.
revoke truncate, references, trigger on
  public.focus_sessions,
  public.private_diary_entries,
  public.progress,
  public.user_spaces
from authenticated;

revoke all on sequence public.community_messages_id_seq from anon;
revoke all on sequence public.community_reports_id_seq from anon;

revoke execute on function private.sync_completed_focus_timer()
  from anon, public;

-- Future objects must not silently inherit anon access. Verify the
-- owner role these defaults belong to on a branch before applying;
-- defaults owned by supabase_admin may need the dashboard/CLI instead.
alter default privileges in schema public
  revoke execute on functions from anon;
alter default privileges in schema public
  revoke all on tables from anon;
alter default privileges in schema public
  revoke all on sequences from anon;

-- Bound anonymous telemetry payloads (anon INSERT is intentional,
-- SELECT is not granted). Tune limits against real event shapes first.
alter table public.site_telemetry
  add constraint site_telemetry_text_bounds check (
    char_length(coalesce(anon_id, '')) <= 128
    and char_length(coalesce(event_type, '')) <= 128
    and char_length(coalesce(page, '')) <= 512
    and char_length(coalesce(last_click, '')) <= 512
    and pg_column_size(properties) <= 8192
  ) not valid;

-- Unify the one weaker search_path. The function body must use
-- fully-qualified names before this is applied; verify on a branch.
-- alter function public.consume_ai_coach_daily_limit(...)
--   set search_path = '';

commit;
