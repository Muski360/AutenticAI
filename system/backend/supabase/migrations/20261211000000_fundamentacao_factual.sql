-- Relatórios anteriores mantêm a fundamentação nula.
alter table public.afirmacoes
  add column fundamentacao text check (
    fundamentacao is null or
    (classificacao in ('sustentada', 'contradita') and fundamentacao = 'conhecimento_modelo') or
    (classificacao in ('sustentada', 'contradita', 'mista') and fundamentacao = 'fontes')
  );

create or replace function public.salvar_analise(relatorio jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  nova_analise uuid;
begin
  insert into public.analises (texto_analisado, indicios_ia, analise_ia, limitacao)
  values (
    relatorio->>'texto_analisado',
    relatorio->>'indicios_ia',
    nullif(relatorio->'analise_ia', 'null'::jsonb),
    relatorio->>'limitacao'
  )
  returning id into nova_analise;

  insert into public.fontes (analise_id, ordem, titulo, url)
  select nova_analise, n, fonte->>'titulo', fonte->>'url'
  from jsonb_array_elements(relatorio->'fontes') with ordinality as f(fonte, n);

  insert into public.afirmacoes (analise_id, ordem, texto, classificacao, justificativa, fundamentacao)
  select nova_analise, n, item->>'texto', item->>'classificacao', item->>'justificativa', item->>'fundamentacao'
  from jsonb_array_elements(relatorio->'afirmacoes') with ordinality as a(item, n);

  insert into public.afirmacao_fontes (analise_id, afirmacao_ordem, fonte_ordem)
  select nova_analise, n, fonte_ordem::integer
  from jsonb_array_elements(relatorio->'afirmacoes') with ordinality as a(item, n)
  cross join lateral jsonb_array_elements_text(item->'fontes') as fonte_ordem;

  return nova_analise;
end;
$$;
