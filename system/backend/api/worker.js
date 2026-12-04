import { analyze, ProviderError } from './analysis.js';
import { billingDates } from './billing.js';
import { InputError, readInput } from './input.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUMMARY = 'id,criada_em,texto_analisado,indicios_ia,limitacao';
const DETAILS = SUMMARY + ',analise_ia,afirmacoes(ordem,texto,classificacao,justificativa,afirmacao_fontes(fonte_ordem)),fontes(ordem,titulo,url)';
const LOGIN_PROVIDERS = ['google', 'email'];
const EFFORTS = ['leve', 'medio', 'alto', 'ultra'];
const DAILY_LIMIT = 3;
const DAILY_IP_LIMIT = 30;

async function hashIp(ip, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hash = await crypto.subtle.sign('HMAC', key, encoder.encode(ip));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const headers = { 'cache-control': 'no-store', vary: 'Origin' };
    const json = (value, status = 200, extraHeaders) => Response.json(value, {
      status, headers: { ...headers, ...extraHeaders },
    });
    const fail = (erro, status, extraHeaders) => json({ erro }, status, extraHeaders);
    const origin = request.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim());
    if (origin && !allowed.includes(origin)) {
      return fail('Origem não autorizada.', 403);
    }
    if (origin) headers['access-control-allow-origin'] = origin;
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
          'access-control-allow-headers': 'Authorization, Content-Type',
        },
      });
    }

    const url = new URL(request.url);
    const { pathname } = url;
    if (request.method === 'GET' && pathname === '/health') return json({ status: 'ok' });
    const item = pathname.match(/^\/analises\/([^/]+)$/);
    const plan = pathname === '/conta/plano';
    const upgrade = pathname === '/conta/plano/plus-demonstrativo';
    const usage = pathname === '/conta/utilizacao';
    if (pathname !== '/analises' && !item && !plan && !upgrade && !usage) return fail('Rota não encontrada.', 404);
    const methods = item ? ['GET', 'DELETE'] : plan || usage ? ['GET'] : upgrade ? ['POST'] : ['GET', 'POST'];
    if (!methods.includes(request.method)) {
      return fail('Método não permitido.', 405, { allow: methods.join(', ') });
    }
    if (item && !UUID.test(item[1])) return fail('ID de análise inválido.', 400);

    const authorization = request.headers.get('authorization');
    if (!/^Bearer \S+$/i.test(authorization ?? '')) return fail('Entre com sua conta para continuar.', 401);
    if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
      return fail('A API ainda precisa das credenciais do Supabase.', 503);
    }
    const postingAnalysis = pathname === '/analises' && request.method === 'POST';
    if (postingAnalysis && (!env.GROQ_API_KEY?.trim() || !env.TAVILY_API_KEY?.trim())) {
      return fail('Configure as chaves da Groq e da Tavily no backend para fazer análises.', 503);
    }

    const demo = env.DEMO_CHECKOUT_ENABLED === 'true';
    const planResponse = (plano, ativadoEm) => json({
      plano,
      limite_diario: plano === 'plus' ? null : DAILY_LIMIT,
      esforcos: plano === 'plus' ? EFFORTS : EFFORTS.slice(0, 1),
      checkout_demonstrativo: demo,
      ...billingDates(plano === 'plus' ? ativadoEm : null),
    });
    const supabase = (path, options = {}, privileged = false) => fetch(new URL(path, env.SUPABASE_URL), {
      ...options,
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(privileged ? { apikey: env.SUPABASE_SECRET_KEY } : { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization }),
        ...options.headers,
      },
    });
    try {
      const session = await supabase('/auth/v1/user');
      if ([401, 403].includes(session.status)) return fail('Sessão inválida ou expirada.', 401);
      if (!session.ok) return fail('O Supabase não conseguiu validar a sessão.', 502);
      const { id: userId, app_metadata, is_anonymous } = await session.json() ?? {};
      if (typeof userId !== 'string' || !UUID.test(userId)) {
        return fail('O Supabase não conseguiu validar a sessão.', 502);
      }
      const providers = Array.isArray(app_metadata?.providers) ? app_metadata.providers : [];
      if (is_anonymous || !LOGIN_PROVIDERS.some(provider =>
        provider === app_metadata?.provider || providers.includes(provider))) {
        return fail('Entre com Google ou e-mail para continuar.', 403);
      }

      if (plan) {
        const params = new URLSearchParams({ select: 'plano,ativado_em', usuario_id: `eq.${userId}` });
        const response = await supabase(`/rest/v1/planos_conta?${params}`);
        if (!response.ok) return fail('Não foi possível consultar o plano.', 502);
        const [row] = await response.json();
        return planResponse(row?.plano ?? 'gratuito', row?.ativado_em);
      }
      if (usage) {
        const response = await supabase('/rest/v1/rpc/consultar_utilizacao');
        if (!response.ok) return fail('Não foi possível consultar a utilização.', 502);
        return json(await response.json());
      }
      if (upgrade && !demo) return fail('O checkout demonstrativo está desativado.', 403);
      if ((upgrade || postingAnalysis) && !env.SUPABASE_SECRET_KEY?.trim()) {
        return fail('O serviço de planos ainda precisa ser configurado.', 503);
      }
      if (upgrade) {
        const response = await supabase('/rest/v1/planos_conta?on_conflict=usuario_id', {
          method: 'POST',
          headers: { 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify({ usuario_id: userId, plano: 'plus' }),
        }, true);
        if (!response.ok) return fail('Não foi possível ativar o Plus.', 502);
        const [row] = await response.json();
        if (!row) return fail('Não foi possível consultar a ativação do Plus.', 502);
        return planResponse('plus', row.ativado_em);
      }

      if (postingAnalysis) {
        const { effort = 'leve', ...input } = await readInput(request);
        if (!EFFORTS.includes(effort)) return fail('Nível de esforço inválido.', 400);
        const ip = request.cf && request.headers.get('cf-connecting-ip');
        if (ip && !env.QUOTA_IP_SECRET?.trim()) return fail('O serviço de cotas ainda precisa ser configurado.', 503);
        const reservation = await supabase('/rest/v1/rpc/reservar_verificacao', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            p_usuario: userId,
            p_ip_hash: ip ? await hashIp(ip, env.QUOTA_IP_SECRET) : null,
            p_exige_plus: effort !== 'leve',
            p_limite_conta: DAILY_LIMIT,
            p_limite_ip: DAILY_IP_LIMIT,
          }),
        }, true);
        if (!reservation.ok) return fail('Não foi possível validar a cota diária.', 502);
        const result = await reservation.json();
        if (result === 'plano') return fail('Você precisa do plano pago para isso.', 403);
        if (result === 'conta') return fail(`Você atingiu o limite de ${DAILY_LIMIT} verificações do plano Gratuito hoje.`, 429);
        if (result === 'ip') return fail('O limite diário de verificações desta rede foi atingido.', 429);
        if (result !== 'ok') return fail('Não foi possível validar a cota diária.', 502);
        const report = await analyze(env, input);
        const saved = await supabase('/rest/v1/rpc/salvar_analise', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ relatorio: report }),
        });
        if (!saved.ok) return fail('Não foi possível salvar a análise.', 502);
        return json({ id: await saved.json(), ...report }, 201);
      }

      const params = new URLSearchParams();
      if (item) params.set('id', `eq.${item[1]}`);
      if (request.method === 'DELETE') {
        params.set('select', 'id');
        const deleted = await supabase(`/rest/v1/analises?${params}`, {
          method: 'DELETE',
          headers: { prefer: 'return=representation' },
        });
        if (!deleted.ok) return fail('Não foi possível excluir a análise.', 502);
        if (!(await deleted.json()).length) return fail('Análise não encontrada.', 404);
        return new Response(null, { status: 204, headers });
      }

      params.set('select', item ? DETAILS : SUMMARY);
      if (item) {
        params.set('afirmacoes.order', 'ordem');
        params.set('fontes.order', 'ordem');
      } else {
        const offset = url.searchParams.get('offset') ?? '0';
        if (!/^\d{1,8}$/.test(offset)) return fail('Offset inválido.', 400);
        params.set('order', 'criada_em.desc,id.desc');
        params.set('limit', '20');
        params.set('offset', offset);
      }
      const response = await supabase(`/rest/v1/analises?${params}`);
      if (!response.ok) return fail('Não foi possível consultar o histórico.', 502);
      const rows = await response.json();
      if (!item) return json(rows);
      const row = rows[0];
      if (!row) return fail('Análise não encontrada.', 404);
      return json({
        ...row,
        afirmacoes: row.afirmacoes.map(({ ordem, afirmacao_fontes, ...claim }) => ({
          ...claim, fontes: afirmacao_fontes.map(link => link.fonte_ordem).sort((a, b) => a - b),
        })),
        fontes: row.fontes.map(({ ordem, ...fonte }) => fonte),
      });
    } catch (error) {
      if (error instanceof ProviderError && error.retryAfter !== null) {
        return fail(error.message, error.status, {
          'retry-after': String(error.retryAfter), 'access-control-expose-headers': 'Retry-After',
        });
      }
      if (error instanceof InputError || error instanceof ProviderError) return fail(error.message, error.status);
      if (error?.name === 'TimeoutError') return fail('O serviço não respondeu a tempo. Tente novamente.', 504);
      return fail('Não foi possível concluir a solicitação.', 502);
    }
  },
};
