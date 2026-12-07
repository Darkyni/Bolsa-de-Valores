-- Correct composite foreign-key deletion behavior and preserve nullable reviewer/actor references.
-- The composite references must not SET NULL across workspace_id/owner_user_id columns.

alter table public.krypton_ai_evaluations
  drop constraint if exists krypton_ai_evaluations_research_run_id_workspace_id_owner__fkey;
alter table public.krypton_ai_evaluations
  add constraint krypton_ai_evaluations_research_run_owner_fk
  foreign key (research_run_id, workspace_id, owner_user_id)
  references public.krypton_ai_research_runs(id, workspace_id, owner_user_id)
  on delete restrict;

alter table public.krypton_ai_improvement_proposals
  drop constraint if exists krypton_ai_improvement_proposals_reviewed_by_fkey;
alter table public.krypton_ai_improvement_proposals
  add constraint krypton_ai_improvement_proposals_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users(id)
  on delete set null;

alter table public.krypton_ai_audit_events
  drop constraint if exists krypton_ai_audit_events_actor_user_id_fkey;
alter table public.krypton_ai_audit_events
  add constraint krypton_ai_audit_events_actor_user_id_fkey
  foreign key (actor_user_id) references auth.users(id)
  on delete set null;
