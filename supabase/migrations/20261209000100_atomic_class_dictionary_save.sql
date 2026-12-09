-- Apply to projects with the Dictionary Builder entries table before publishing
-- the workspace. This function keeps the project's existing grants and RLS.
create or replace function public.hearsay_save_class_entries(
  p_class_slug text,
  p_expected_rows jsonb,
  p_new_rows jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_rows jsonb;
  affected integer;
begin
  if p_class_slug is null or p_class_slug in ('', 'demo', 'all')
     or jsonb_typeof(p_expected_rows) is distinct from 'array'
     or jsonb_typeof(p_new_rows) is distinct from 'array' then
    raise sqlstate '22023' using message = 'Choose a class and supply both dictionary snapshots.';
  end if;

  -- Serializes the comparison and replacement, including writes from older
  -- clients that update entries directly. Readers can keep using the table.
  lock table public.entries in share row exclusive mode;
  select coalesce(jsonb_agg(jsonb_build_object(
      'text', coalesce(e.text, ''), 'substitution', coalesce(e.substitution, ''),
      'app', coalesce(e.app, 'All Apps'), 'ignore_case', coalesce(e.ignore_case, 'Yes'),
      'note', coalesce(e.note, ''), 'position', e.position
    ) order by e.position, e.text, e.substitution, e.app, e.ignore_case, e.note), '[]'::jsonb)
    into current_rows
    from public.entries e where e.class_slug = p_class_slug;

  if current_rows is distinct from p_expected_rows then
    -- An identical retry after a lost response is already complete.
    if current_rows = p_new_rows then return jsonb_array_length(current_rows); end if;
    raise sqlstate 'PT409' using message = 'The shared dictionary changed. Refresh class checks and review your draft before saving.';
  end if;
  if current_rows = p_new_rows then return jsonb_array_length(current_rows); end if;

  delete from public.entries where class_slug = p_class_slug;
  get diagnostics affected = row_count;
  if affected <> jsonb_array_length(current_rows) then
    raise insufficient_privilege using message = 'You cannot replace every entry in this class.';
  end if;

  insert into public.entries (class_slug, text, substitution, app, ignore_case, note, position)
  select p_class_slug, r.text, r.substitution, r.app, r.ignore_case, r.note, r.position
    from jsonb_populate_recordset(null::public.entries, p_new_rows) as r;
  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke all on function public.hearsay_save_class_entries(text, jsonb, jsonb) from public;
grant execute on function public.hearsay_save_class_entries(text, jsonb, jsonb) to anon, authenticated, service_role;
notify pgrst, 'reload schema';
