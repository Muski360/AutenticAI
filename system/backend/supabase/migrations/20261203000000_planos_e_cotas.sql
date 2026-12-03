create table public.planos_conta (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  plano text not null default 'gratuito' check (plano in ('gratuito', 'plus'))
);

create table public.consumo_diario (
  usuario_id uuid references auth.users(id) on delete cascade,
  dia date,
  quantidade bigint not null check (quantidade > 0),
  primary key (usuario_id, dia)
);

create table public.consumo_diario_ip (
  ip_hash text,
  dia date,
  quantidade integer not null check (quantidade > 0),
  primary key (ip_hash, dia)
);

alter table public.planos_conta enable row level security;
alter table public.consumo_diario enable row level security;
alter table public.consumo_diario_ip enable row level security;

revoke all on public.planos_conta, public.consumo_diario, public.consumo_diario_ip
  from public, anon, authenticated, service_role;
grant select on public.planos_conta to authenticated;
grant select, insert, update on public.planos_conta, public.consumo_diario, public.consumo_diario_ip to service_role;

create policy plano_do_usuario on public.planos_conta for select to authenticated
  using (usuario_id = (select auth.uid()));

create function public.reservar_verificacao(
  p_usuario uuid, p_ip_hash text, p_exige_plus boolean, p_limite_conta integer, p_limite_ip integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  hoje date := (statement_timestamp() at time zone 'America/Sao_Paulo')::date;
  tem_plus boolean := exists (
    select 1 from public.planos_conta where usuario_id = p_usuario and plano = 'plus'
  );
begin
  if p_exige_plus and not tem_plus then
    return 'plano';
  end if;

  insert into public.consumo_diario as conta (usuario_id, dia, quantidade)
  values (p_usuario, hoje, 1)
  on conflict (usuario_id, dia) do update set quantidade = conta.quantidade + 1
  where tem_plus or conta.quantidade < p_limite_conta;
  if not found then
    return 'conta';
  end if;

  if not tem_plus and p_ip_hash is not null then
    insert into public.consumo_diario_ip as ip (ip_hash, dia, quantidade)
    values (p_ip_hash, hoje, 1)
    on conflict (ip_hash, dia) do update set quantidade = ip.quantidade + 1
    where ip.quantidade < p_limite_ip;
    if not found then
      -- Reverte a reserva da conta se a cota compartilhada do IP acabou.
      raise sqlstate 'PZ001';
    end if;
  end if;

  return 'ok';
exception when sqlstate 'PZ001' then
  return 'ip';
end;
$$;

revoke all on function public.reservar_verificacao(uuid, text, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reservar_verificacao(uuid, text, boolean, integer, integer) to service_role;
