export const maxText = 20_000;
export const historyPageSize = 20;

/** @param {string} value */
export function historyTitleText(value) {
  const text = value.trim();
  if (!text) return "Análise de print";
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/**
 * @template T
 * @param {string} api
 * @param {string} token
 * @param {string} path
 * @param {RequestInit} [options]
 * @returns {Promise<T>}
 */
export async function requestAnalysis(api, token, path, options = {}) {
  const headers = new Headers(options.headers);
  headers.set("authorization", `Bearer ${token}`);
  // O prazo da análise inclui os provedores e a reserva, gravação ou estorno.
  const timeout = options.method === "POST" ? (path === "/analises" ? 310_000 : 135_000) : 25_000;
  const deadline = AbortSignal.timeout(timeout);
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
  const response = await fetch(new URL(path, api), {
    ...options, headers, signal,
  });
  if (response.status === 401) throw new Error("Sua sessão expirou. Saia e entre novamente.");
  if (response.status === 204) return /** @type {T} */ (/** @type {unknown} */ (undefined));
  const body = await response.json().catch(error => {
    if (error instanceof SyntaxError) return null;
    throw error;
  });
  if (!response.ok) {
    throw new Error(typeof body?.erro === "string" ? body.erro : "Não foi possível concluir a solicitação.");
  }
  if (!body || typeof body !== "object") throw new Error("A API retornou uma resposta inválida.");
  return body;
}

/** @param {unknown} error */
export function analysisErrorMessage(error) {
  if (error instanceof Error && error.name === "TimeoutError") {
    return "A solicitação demorou demais. Tente novamente.";
  }
  if (error instanceof TypeError) {
    return "Não foi possível conectar à API. Verifique a conexão e tente novamente.";
  }
  return error instanceof Error ? error.message : "Não foi possível concluir esta ação.";
}

/** @param {unknown} value */
export function claimBasisLabel(value) {
  if (value === "fontes") return "Fundamentada em fontes";
  if (value === "conhecimento_modelo") return "Conhecimento do modelo · sem confirmação externa";
  return null;
}

/** @param {string} value */
export function sourceUrl(value) {
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    // Relatórios antigos podem conter endereços inválidos.
  }
  return null;
}
