create or replace function public.krypton_finalize_benchmark_evaluation(
  p_experiment_id uuid,
  p_workspace_id uuid,
  p_owner_user_id uuid,
  p_evaluator_version text,
  p_metric_name text,
  p_evaluation jsonb,
  p_proposal jsonb default null,
  p_score_run_id text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_experiment public.krypton_ai_experiments%rowtype;
  v_evaluation public.krypton_ai_evaluations%rowtype;
  v_proposal public.krypton_ai_improvement_proposals%rowtype;
  v_hypothesis_status text;
  v_now timestamptz := now();
begin
  if v_actor is null or v_actor <> p_owner_user_id then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if jsonb_typeof(p_evaluation) <> 'object' then
    raise exception 'invalid_evaluation_payload' using errcode = '22023';
  end if;

  select * into v_experiment
  from public.krypton_ai_experiments
  where id = p_experiment_id
    and workspace_id = p_workspace_id
    and owner_user_id = p_owner_user_id
  for update;

  if not found or v_experiment.status <> 'running' or v_experiment.experiment_type <> 'benchmark' then
    raise exception 'experiment_not_claimed' using errcode = '40001';
  end if;

  insert into public.krypton_ai_evaluations (
    workspace_id, owner_user_id, experiment_id, evaluator_version, metric_name,
    metric_value, baseline_value, sample_size, passed, findings, limitations
  ) values (
    p_workspace_id, p_owner_user_id, p_experiment_id, left(coalesce(nullif(p_evaluator_version, ''), 'paired-evaluator-v1'), 80),
    left(coalesce(nullif(p_metric_name, ''), 'unspecified'), 120),
    nullif(p_evaluation->>'metric_value', '')::numeric,
    nullif(p_evaluation->>'baseline_value', '')::numeric,
    (p_evaluation->>'sample_size')::integer,
    coalesce((p_evaluation->>'passed')::boolean, false),
    coalesce(p_evaluation->'findings', '{}'::jsonb),
    coalesce(array(select jsonb_array_elements_text(coalesce(p_evaluation->'limitations', '[]'::jsonb))), '{}'::text[])
  )
  returning * into v_evaluation;

  update public.krypton_ai_experiments
  set status = 'completed', completed_at = v_now, updated_at = v_now
  where id = p_experiment_id and workspace_id = p_workspace_id and owner_user_id = p_owner_user_id;

  if v_experiment.hypothesis_id is not null then
    v_hypothesis_status := case p_evaluation->>'decision'
      when 'candidate_better' then 'supported'
      when 'baseline_better' then 'rejected'
      else 'inconclusive'
    end;

    update public.krypton_ai_hypotheses
    set status = v_hypothesis_status, updated_at = v_now
    where id = v_experiment.hypothesis_id
      and workspace_id = p_workspace_id
      and owner_user_id = p_owner_user_id;
  end if;

  if p_proposal is not null and jsonb_typeof(p_proposal) = 'object' then
    insert into public.krypton_ai_improvement_proposals (
      workspace_id, owner_user_id, experiment_id, title, rationale, change_scope,
      proposed_change, expected_benefit, risk_assessment, status
    ) values (
      p_workspace_id, p_owner_user_id, p_experiment_id,
      left(coalesce(p_proposal->>'title', 'Proposta de melhoria'), 180),
      left(coalesce(p_proposal->>'rationale', ''), 6000),
      case when p_proposal->>'change_scope' in ('prompt','retrieval','tool_config','evaluation','model_config','code_change')
        then p_proposal->>'change_scope' else 'evaluation' end,
      case when jsonb_typeof(p_proposal->'proposed_change') = 'object' then p_proposal->'proposed_change' else '{}'::jsonb end,
      left(coalesce(p_proposal->>'expected_benefit', ''), 4000),
      left(coalesce(p_proposal->>'risk_assessment', ''), 4000),
      'pending_review'
    )
    returning * into v_proposal;

    insert into public.krypton_ai_audit_events (
      workspace_id, owner_user_id, actor_user_id, event_type, entity_type, entity_id, details
    ) values (
      p_workspace_id, p_owner_user_id, v_actor, 'improvement.proposed',
      'improvement_proposal', v_proposal.id::text,
      jsonb_build_object('experiment_id', p_experiment_id, 'evaluation_id', v_evaluation.id, 'score_run_id', p_score_run_id, 'change_scope', v_proposal.change_scope)
    );
  end if;

  insert into public.krypton_ai_audit_events (
    workspace_id, owner_user_id, actor_user_id, event_type, entity_type, entity_id, details
  ) values (
    p_workspace_id, p_owner_user_id, v_actor, 'experiment.evaluated', 'experiment', p_experiment_id::text,
    jsonb_build_object('evaluation_id', v_evaluation.id, 'decision', p_evaluation->>'decision', 'sample_size', v_evaluation.sample_size, 'score_run_id', p_score_run_id)
  );

  return jsonb_build_object(
    'evaluation', to_jsonb(v_evaluation),
    'improvement_proposal', case when v_proposal.id is null then null else to_jsonb(v_proposal) end
  );
end;
$$;

revoke execute on function public.krypton_finalize_benchmark_evaluation(uuid, uuid, uuid, text, text, jsonb, jsonb, text) from public;
revoke execute on function public.krypton_finalize_benchmark_evaluation(uuid, uuid, uuid, text, text, jsonb, jsonb, text) from anon;
grant execute on function public.krypton_finalize_benchmark_evaluation(uuid, uuid, uuid, text, text, jsonb, jsonb, text) to authenticated;
