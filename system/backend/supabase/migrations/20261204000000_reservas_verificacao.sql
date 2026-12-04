-- Reserva temporária com dados mínimos para liberar cota mesmo quando o Worker
-- é interrompido. A linha permanece até a limpeza para contar o custo potencial
-- no teto global, inclusive após estorno ou exclusão do histórico.
create table public.reservas_verificacao (
  id uuid primary key,
  usuario_id uuid not null,
  impressao text not null,
  ip_hash text,
  dia date not null,
  iniciada_em timestamptz not null,
  expira_em timestamptz not null,
  encerrada_em timestamptz,
  analise_id uuid
);

create index reservas_verificacao_usuario_idx on public.reservas_verificacao (usuario_id, iniciada_em desc);
create index reservas_verificacao_dia_idx on public.reservas_verificacao (dia);
create index reservas_verificacao_ip_ativa_idx on public.reservas_verificacao (ip_hash, dia)
  where encerrada_em is null;

alter table public.reservas_verificacao enable row level security;
revoke all on public.reservas_verificacao from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.reservas_verificacao to service_role;

create function public.reservar_verificacao(
  p_usuario uuid, p_ip_hash text, p_exige_plus boolean, p_limite_conta integer, p_limite_ip integer,
  p_reserva uuid, p_impressao text, p_limite_global integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  agora timestamptz;
  hoje date;
  ate_amanha integer;
  tem_plus boolean;
  ativa public.reservas_verificacao%rowtype;
  repetida_em timestamptz;
  ultima_em timestamptz;
begin
  -- As três RPCs compartilham este lock apenas durante a transação. Assim, o
  -- teto global, a reserva de IP e as tentativas simultâneas são verificados
  -- juntos, mesmo se os pedidos entrarem por instâncias diferentes do Worker.
  perform pg_advisory_xact_lock(hashtextextended('autenticai.verificacoes', 0));
  agora := clock_timestamp();
  hoje := (agora at time zone 'America/Sao_Paulo')::date;
  ate_amanha := ceil(extract(epoch from
    (((hoje + 1)::timestamp at time zone 'America/Sao_Paulo') - agora)))::integer;
  select exists (
    select 1 from public.planos_conta where usuario_id = p_usuario and plano = 'plus'
  ) into tem_plus;

  if p_exige_plus and not tem_plus then
    return jsonb_build_object('resultado', 'plano');
  end if;

  select * into ativa from public.reservas_verificacao
  where usuario_id = p_usuario and encerrada_em is null and expira_em > agora
  limit 1;
  if found then
    return jsonb_build_object('resultado', case when ativa.impressao = p_impressao then 'duplicada' else 'ocupada' end);
  end if;

  -- A repetição depois de um sucesso cobre cliques e novas tentativas quando
  -- a resposta se perdeu. Após falha, a conta pode reenviar no próximo intervalo.
  select max(encerrada_em) into repetida_em from public.reservas_verificacao
  where usuario_id = p_usuario and impressao = p_impressao and analise_id is not null
    and encerrada_em > agora - interval '30 seconds';
  if repetida_em is not null then
    return jsonb_build_object('resultado', 'duplicada',
      'repetir_em', ceil(extract(epoch from repetida_em + interval '30 seconds' - agora))::integer);
  end if;

  select max(iniciada_em) into ultima_em from public.reservas_verificacao
  where usuario_id = p_usuario and iniciada_em > agora - interval '10 seconds';
  if ultima_em is not null then
    return jsonb_build_object('resultado', 'frequencia',
      'repetir_em', ceil(extract(epoch from ultima_em + interval '10 seconds' - agora))::integer);
  end if;

  if not tem_plus and coalesce((select quantidade from public.consumo_diario
       where usuario_id = p_usuario and dia = hoje), 0) >= p_limite_conta then
    return jsonb_build_object('resultado', 'conta', 'repetir_em', ate_amanha);
  end if;

  if not tem_plus and p_ip_hash is not null and
      coalesce((select quantidade from public.consumo_diario_ip where ip_hash = p_ip_hash and dia = hoje), 0) +
      (select count(*) from public.reservas_verificacao
       where ip_hash = p_ip_hash and dia = hoje and encerrada_em is null and expira_em > agora) >= p_limite_ip then
    return jsonb_build_object('resultado', 'ip', 'repetir_em', ate_amanha);
  end if;

  -- Cada admissão pode gastar até quatro chamadas Groq e duas buscas Tavily.
  -- Estornos liberam a conta e a rede, mas não devolvem capacidade dos provedores.
  if p_limite_global = 0 or
      (select count(*) from public.reservas_verificacao where dia = hoje) >= p_limite_global then
    return jsonb_build_object('resultado', 'global', 'repetir_em', ate_amanha);
  end if;

  -- Guardar hoje e ontem mantém as janelas que atravessam a meia-noite.
  delete from public.reservas_verificacao where dia < hoje - 1;
  insert into public.reservas_verificacao (id, usuario_id, impressao, ip_hash, dia, iniciada_em, expira_em)
  values (p_reserva, p_usuario, p_impressao, case when tem_plus then null else p_ip_hash end,
    hoje, agora, agora + interval '5 minutes');
  return jsonb_build_object('resultado', 'ok');
end;
$$;

create function public.estornar_verificacao(p_reserva uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('autenticai.verificacoes', 0));
  -- Liberar só uma reserva aberta torna o estorno seguro para repetição e
  -- para uma falha de rede depois que o banco já salvou o relatório.
  update public.reservas_verificacao set encerrada_em = clock_timestamp()
  where id = p_reserva and encerrada_em is null;
end;
$$;

create function public.salvar_analise(relatorio jsonb, p_reserva uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  reserva public.reservas_verificacao%rowtype;
  nova_analise uuid;
begin
  -- A busca pela chave primária verifica a conta do JWT e o estado. Chamadas
  -- inválidas são rejeitadas antes do bloqueio e salvamentos confirmados
  -- devolvem o ID já gravado pela mesma consulta.
  select r.analise_id into nova_analise from public.reservas_verificacao r
  where r.id = p_reserva and r.usuario_id = usuario
    and (r.analise_id is not null or (r.encerrada_em is null and r.expira_em > clock_timestamp()));
  if not found then
    raise sqlstate 'PZ002';
  end if;
  if nova_analise is not null then
    return nova_analise;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('autenticai.verificacoes', 0));
  -- Uma transação pode estornar ou salvar a reserva entre a primeira leitura
  -- e o bloqueio. Releia para gravar apenas se ela ainda estiver ativa.
  select * into reserva from public.reservas_verificacao
  where id = p_reserva and usuario_id = usuario;
  if not found then
    raise sqlstate 'PZ002';
  end if;
  if reserva.analise_id is not null then
    return reserva.analise_id;
  end if;
  if reserva.encerrada_em is not null or reserva.expira_em <= clock_timestamp() then
    raise sqlstate 'PZ002';
  end if;

  -- Histórico, consumo da conta e consumo da rede confirmam na mesma transação.
  -- Uma falha de gravação deixa o saldo intacto. O dia é o da reserva original.
  nova_analise := public.salvar_analise(relatorio);
  insert into public.consumo_diario as conta (usuario_id, dia, quantidade)
  values (reserva.usuario_id, reserva.dia, 1)
  on conflict (usuario_id, dia) do update set quantidade = conta.quantidade + 1;
  if reserva.ip_hash is not null then
    insert into public.consumo_diario_ip as ip (ip_hash, dia, quantidade)
    values (reserva.ip_hash, reserva.dia, 1)
    on conflict (ip_hash, dia) do update set quantidade = ip.quantidade + 1;
  end if;
  update public.reservas_verificacao set encerrada_em = clock_timestamp(), analise_id = nova_analise
  where id = p_reserva;
  return nova_analise;
end;
$$;

revoke all on function public.reservar_verificacao(uuid, text, boolean, integer, integer, uuid, text, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.estornar_verificacao(uuid) from public, anon, authenticated, service_role;
revoke all on function public.salvar_analise(jsonb, uuid) from public, anon, authenticated, service_role;
grant execute on function public.reservar_verificacao(uuid, text, boolean, integer, integer, uuid, text, integer)
  to service_role;
grant execute on function public.estornar_verificacao(uuid) to service_role;
grant execute on function public.salvar_analise(jsonb, uuid) to authenticated;
