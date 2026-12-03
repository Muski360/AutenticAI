alter table public.planos_conta add column ativado_em timestamptz;

create function public.registrar_ativacao_plus()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.plano = 'gratuito' then
    new.ativado_em := null;
  elsif tg_op = 'INSERT' then
    new.ativado_em := statement_timestamp();
  elsif old.plano = 'gratuito' then
    new.ativado_em := statement_timestamp();
  else
    new.ativado_em := old.ativado_em;
  end if;
  return new;
end;
$$;

create trigger registrar_ativacao_plus
before insert or update on public.planos_conta
for each row execute function public.registrar_ativacao_plus();

revoke all on function public.registrar_ativacao_plus() from public, anon, authenticated;

create function public.consultar_utilizacao()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with periodo as (
    select (statement_timestamp() at time zone 'America/Sao_Paulo')::date as hoje
  )
  select jsonb_build_object(
    'hoje', coalesce(sum(quantidade) filter (where dia = hoje), 0),
    'mes', coalesce(sum(quantidade) filter (where dia between date_trunc('month', hoje::timestamp)::date and hoje), 0),
    'total', coalesce(sum(quantidade), 0)
  )
  from public.consumo_diario cross join periodo
  where usuario_id = (select auth.uid());
$$;

revoke all on function public.consultar_utilizacao() from public, anon;
grant execute on function public.consultar_utilizacao() to authenticated;
