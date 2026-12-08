-- Harden the Community membership helper and address verified Supabase linter findings.
-- This migration intentionally preserves all existing Community and Focus Rooms RPCs.
BEGIN;

-- Keep the membership predicate out of the exposed public API schema. The helper
-- can only answer for the identity in the current JWT, never an arbitrary user ID.
CREATE OR REPLACE FUNCTION private.community_is_member(p_team uuid, p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p_user IS NOT DISTINCT FROM auth.uid()
     AND auth.uid() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.community_team_members AS m
       WHERE m.team_id = p_team
         AND m.user_id = auth.uid()
     );
$function$;

REVOKE ALL ON FUNCTION private.community_is_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.community_is_member(uuid, uuid) TO authenticated;

-- RLS policies use the private helper. Existing RPC functions retain their
-- SECURITY DEFINER ownership and continue to call the original helper internally.
ALTER POLICY "community teams: members read"
  ON public.community_teams
  USING (private.community_is_member(id, (SELECT auth.uid())));

ALTER POLICY "community team members: members read"
  ON public.community_team_members
  USING (private.community_is_member(team_id, (SELECT auth.uid())));

ALTER POLICY "community messages: members read, hide blocked senders"
  ON public.community_messages
  USING (
    private.community_is_member(team_id, (SELECT auth.uid()))
    AND NOT EXISTS (
      SELECT 1
      FROM public.community_blocks AS b
      WHERE b.blocker_id = (SELECT auth.uid())
        AND b.blocked_id = community_messages.sender_id
    )
  );

-- Prevent direct PostgREST RPC access to the old two-argument helper.
-- SECURITY DEFINER Community RPCs still invoke it as their owner (postgres).
REVOKE EXECUTE ON FUNCTION public.community_is_member(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

-- Add covering indexes for the nine foreign keys reported by the Supabase advisor.
CREATE INDEX IF NOT EXISTS idx_community_blocks_blocked_id
  ON public.community_blocks (blocked_id);
CREATE INDEX IF NOT EXISTS idx_community_friendships_requested_by
  ON public.community_friendships (requested_by);
CREATE INDEX IF NOT EXISTS idx_community_friendships_user_high
  ON public.community_friendships (user_high);
CREATE INDEX IF NOT EXISTS idx_community_invites_created_by
  ON public.community_invites (created_by);
CREATE INDEX IF NOT EXISTS idx_community_invites_team_id
  ON public.community_invites (team_id);
CREATE INDEX IF NOT EXISTS idx_community_messages_sender_id
  ON public.community_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_community_reports_message_id
  ON public.community_reports (message_id);
CREATE INDEX IF NOT EXISTS idx_community_team_members_user_id
  ON public.community_team_members (user_id);
CREATE INDEX IF NOT EXISTS idx_community_teams_owner_id
  ON public.community_teams (owner_id);

-- Evaluate auth.uid() once per statement rather than once per inserted row.
ALTER POLICY "site_telemetry_insert_authenticated"
  ON public.site_telemetry
  WITH CHECK ((user_id IS NULL) OR (user_id = (SELECT auth.uid())));

COMMIT;
