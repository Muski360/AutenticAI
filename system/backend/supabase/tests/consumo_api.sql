-- Execute em um banco local com as migrações aplicadas. Os casos usam
-- parâmetros pequenos para acionar todos os limites e terminam em rollback.
begin;
set local plpgsql.check_asserts = on;

create function pg_temp.tentar(conta uuid, reserva uuid, impressao text, ip text,
                               global integer default 100, exige_plus boolean default false)
returns text
language sql
as $$
  select public.reservar_verificacao(conta, ip, exige_plus, 1, 1, reserva, impressao, global)->>'resultado';
$$;

do $$
declare
  gratuita uuid := '00000000-0000-4000-8000-000000000101';
  vizinha uuid := '00000000-0000-4000-8000-000000000102';
  plus uuid := '00000000-0000-4000-8000-000000000103';
  primeira uuid := gen_random_uuid();
  segunda uuid := gen_random_uuid();
  terceira uuid := gen_random_uuid();
  expirada uuid := gen_random_uuid();
  salva uuid;
  relatorio jsonb := '{
    "texto_analisado":"Teste local",
    "analise_ia":{"status":"indisponivel","pontuacao":null,"conclusao":"Avaliação indisponível.","evidencias":[]},
    "afirmacoes":[
      {"texto":"Primeira","classificacao":"sustentada","justificativa":"Trecho da fonte.","fundamentacao":"fontes","fontes":[1]},
      {"texto":"Segunda","classificacao":"contradita","justificativa":"Resultado do cálculo.","fundamentacao":"conhecimento_modelo","fontes":[]},
      {"texto":"Legado","classificacao":"sustentada","justificativa":"Resultado anterior.","fontes":[1]}
    ],
    "fontes":[{"titulo":"Fonte de teste","url":"https://example.org/"}]
  }';
  hoje date := (clock_timestamp() at time zone 'America/Sao_Paulo')::date;
begin
  insert into auth.users (id) values (gratuita), (vizinha), (plus);
  insert into public.planos_conta (usuario_id, plano) values (plus, 'plus');

  assert not has_table_privilege('authenticated', 'public.reservas_verificacao', 'SELECT');
  assert not has_function_privilege('authenticated', 'public.estornar_verificacao(uuid)', 'EXECUTE');
  assert not has_function_privilege('anon', 'public.salvar_analise(jsonb,uuid)', 'EXECUTE');
  assert not has_function_privilege('authenticated',
    'public.reservar_verificacao(uuid,text,boolean,integer,integer,uuid,text,integer)', 'EXECUTE');

  set local role service_role;
  assert pg_temp.tentar(gratuita, primeira, 'amostra', 'rede', 100, true) = 'plano';
  assert pg_temp.tentar(gratuita, primeira, 'amostra', 'rede') = 'ok';
  assert pg_temp.tentar(gratuita, gen_random_uuid(), 'amostra', 'rede') = 'duplicada';
  assert pg_temp.tentar(gratuita, gen_random_uuid(), 'outra', 'rede') = 'ocupada';
  assert pg_temp.tentar(vizinha, gen_random_uuid(), 'vizinha', 'rede') = 'ip';
  assert not exists (select 1 from public.consumo_diario where usuario_id = gratuita);

  perform public.estornar_verificacao(primeira);
  perform public.estornar_verificacao(primeira);
  assert pg_temp.tentar(gratuita, segunda, 'amostra', null) = 'frequencia';
  assert pg_temp.tentar(vizinha, terceira, 'vizinha', 'rede') = 'ok';
  perform public.estornar_verificacao(terceira);
  assert not exists (select 1 from public.consumo_diario_ip where ip_hash = 'rede');
  assert pg_temp.tentar(plus, gen_random_uuid(), 'nova', null, 2, true) = 'global';
  assert pg_temp.tentar(plus, gen_random_uuid(), 'nova', null, 0, true) = 'global';
  update public.reservas_verificacao set iniciada_em = clock_timestamp() - interval '11 seconds' where id = primeira;
  assert pg_temp.tentar(gratuita, segunda, 'amostra', 'rede') = 'ok';
  reset role;

  perform set_config('request.jwt.claim.sub', vizinha::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', vizinha)::text, true);
  set local role authenticated;
  begin
    perform public.salvar_analise(relatorio, segunda);
    raise exception 'Reserva alheia deveria ser rejeitada';
  exception when sqlstate 'PZ002' then
    null;
  end;
  reset role;

  perform set_config('request.jwt.claim.sub', gratuita::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', gratuita)::text, true);
  set local role authenticated;
  begin
    perform public.salvar_analise(relatorio || '{"fontes":[{"titulo":"Invalida","url":"x"}]}', segunda);
    raise exception 'O relatório inválido deveria falhar';
  exception when check_violation then
    null;
  end;
  assert public.consultar_utilizacao()->>'hoje' = '0';
  assert not exists (select 1 from public.analises where usuario_id = gratuita);
  salva := public.salvar_analise(relatorio, segunda);
  assert salva = public.salvar_analise(relatorio, segunda);
  assert (select count(*) from public.analises where usuario_id = gratuita) = 1;
  assert (select analise_ia->>'status' from public.analises where id = salva) = 'indisponivel';
  assert (select array_agg(fundamentacao order by ordem) from public.afirmacoes where analise_id = salva)
    is not distinct from array['fontes', 'conhecimento_modelo', null];
  assert (select array_agg(afirmacao_ordem order by afirmacao_ordem) from public.afirmacao_fontes where analise_id = salva)
    is not distinct from array[1, 3];
  delete from public.analises where id = salva;
  assert public.consultar_utilizacao()->>'hoje' = '1';
  reset role;

  set local role service_role;
  perform public.estornar_verificacao(segunda);
  assert (select quantidade from public.consumo_diario where usuario_id = gratuita and dia = hoje) = 1;
  assert (select quantidade from public.consumo_diario_ip where ip_hash = 'rede' and dia = hoje) = 1;
  assert pg_temp.tentar(gratuita, gen_random_uuid(), 'amostra', 'rede') = 'duplicada';
  update public.reservas_verificacao set iniciada_em = clock_timestamp() - interval '11 seconds' where id in (segunda, terceira);
  assert pg_temp.tentar(gratuita, gen_random_uuid(), 'outra', null) = 'conta';
  assert pg_temp.tentar(vizinha, gen_random_uuid(), 'vizinha', 'rede') = 'ip';

  -- A reserva do Plus passa pela rede cheia, mas expira antes do salvamento.
  assert pg_temp.tentar(plus, expirada, 'amostra plus', 'rede', 100, true) = 'ok';
  assert (select ip_hash from public.reservas_verificacao where id = expirada) is null;
  update public.reservas_verificacao
  set iniciada_em = clock_timestamp() - interval '6 minutes',
    expira_em = clock_timestamp() - interval '1 minute'
  where id = expirada;
  assert pg_temp.tentar(plus, gen_random_uuid(), 'amostra plus', 'rede', 100, true) = 'ok';
  reset role;

  perform set_config('request.jwt.claim.sub', plus::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', plus)::text, true);
  set local role authenticated;
  begin
    perform public.salvar_analise(relatorio, expirada);
    raise exception 'A reserva vencida deveria ser rejeitada';
  exception when sqlstate 'PZ002' then
    null;
  end;
  reset role;
  assert not exists (select 1 from public.consumo_diario where usuario_id = plus);
end;
$$;

rollback;
