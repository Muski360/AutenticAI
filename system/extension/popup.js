import { claimBasisLabel, historyPageSize, historyTitleText, maxText, requestAnalysis, sourceUrl } from "../analysis-client.mjs";

const $ = id => document.getElementById(id);
let pendingText = "";
let busy = false;
let reportId;
let accessMode = "login";

const labels = {
  sustentada: "Sustentada",
  contradita: "Contradita",
  mista: "Evidências mistas",
  inconclusiva: "Inconclusiva",
};

async function auth(type, payload) {
  const reply = await chrome.runtime.sendMessage({ type, ...payload });
  if (!reply) throw new Error("Não foi possível confirmar a sessão.");
  if (reply.error) throw new Error(reply.error);
  return reply.data;
}

function showSession(signedIn) {
  $("access").hidden = signedIn;
  $("workspace").hidden = !signedIn;
  $("logout").hidden = !signedIn;
  setAccessMode("login");
  if (signedIn) $("auth-email").value = "";
  if (!signedIn) {
    clearPreview();
    $("result").hidden = true;
    $("report").replaceChildren();
    $("records").replaceChildren();
    reportId = undefined;
  }
}

function setAccessMode(mode) {
  accessMode = mode;
  const confirming = mode === "confirm";
  $("password-field").hidden = confirming;
  $("auth-password").disabled = confirming;
  $("auth-password").value = "";
  $("auth-password").autocomplete = mode === "signup" ? "new-password" : "current-password";
  $("code-field").hidden = !confirming;
  $("auth-code").disabled = !confirming;
  $("auth-code").value = "";
  $("auth-email").readOnly = confirming;
  $("access-google").hidden = confirming;
  $("password-submit").textContent = mode === "signup" ? "Criar conta" : confirming ? "Confirmar e-mail" : "Entrar com e-mail";
  $("access-switch").textContent = mode === "login" ? "Criar conta" : "Voltar para entrar";
}

async function run(status, action) {
  if (busy) return;
  busy = true;
  $("status").textContent = status;
  $("error").textContent = "";
  const buttons = document.querySelectorAll("button:enabled");
  $("access-fields").disabled = true;
  $("effort").disabled = true;
  buttons.forEach(button => { button.disabled = true; });
  try {
    await action();
  } catch (error) {
    $("error").textContent = error instanceof TypeError ? "Falha de conexão. Tente novamente."
      : error.name === "TimeoutError" ? "A solicitação demorou demais. Tente novamente."
      : error.message || "Não foi possível concluir a ação.";
  } finally {
    busy = false;
    $("status").textContent = "";
    $("access-fields").disabled = false;
    $("effort").disabled = false;
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function request(path, options = {}) {
  const token = await auth("session");
  if (!token) {
    showSession(false);
    throw new Error("Sua sessão expirou. Entre novamente.");
  }
  return requestAnalysis(API_URL, token, path, options);
}

function showProviderNotice() {
  const provider = $("effort").value === "medio" ? "Gemini" : "Groq";
  $("provider-notice").textContent = `Seu texto vai para análise no ${provider}. A Tavily pesquisa as fontes.`;
}

function clearPreview() {
  pendingText = "";
  $("text").textContent = "";
  $("preview").hidden = true;
  $("effort").value = "leve";
  $("medium-effort").disabled = true;
}

async function readTab() {
  clearPreview();
  let text;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:\/\//i.test(tab.url || "")) throw new Error();
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: limit => (document.body?.innerText || "").trim().slice(0, limit + 1),
      args: [maxText],
    });
    text = frame.result;
  } catch {
    throw new Error("O Chrome não permitiu a leitura desta aba. Abra uma página comum da web.");
  }
  if (!text) throw new Error("A aba não contém texto legível.");
  if (text.length > maxText) throw new Error("O texto da aba ultrapassa 20.000 caracteres.");
  pendingText = text;
  const plan = await request("/conta/plano").catch(error => {
    if (!pendingText) throw error;
    return null;
  });
  $("medium-effort").disabled = !Array.isArray(plan?.esforcos) || !plan.esforcos.includes("medio");
  showProviderNotice();
  $("text").textContent = text;
  $("preview").hidden = false;
  $("preview").querySelector("h2").focus();
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, onClick) {
  const node = element("button", label);
  node.addEventListener("click", onClick);
  return node;
}

function showReport(report) {
  reportId = report.id;
  const body = $("report");
  body.replaceChildren();
  if (report.texto_analisado) {
    const details = element("details");
    details.append(element("summary", "Texto analisado"), element("pre", report.texto_analisado));
    body.append(details);
  }
  if (report.limitacao) {
    const limitation = element("p", report.limitacao);
    limitation.className = "muted";
    body.append(limitation);
  }
  if (!report.afirmacoes.length) body.append(element("p", "Nenhuma afirmação verificável foi identificada."));
  for (const claim of report.afirmacoes) {
    const article = element("article");
    const verdict = element("strong", labels[claim.classificacao]);
    verdict.className = "verdict";
    verdict.dataset.verdict = claim.classificacao;
    article.append(element("h3", claim.texto), verdict);
    const basis = claimBasisLabel(claim.fundamentacao);
    if (basis) {
      const note = element("p", basis);
      note.className = "muted";
      article.append(note);
    }
    article.append(element("p", claim.justificativa));
    const references = claim.fontes.filter(number => report.fontes[number - 1]);
    if (references.length) {
      const citations = element("p", "Fontes: ");
      for (const number of references) {
        const link = element("a", number);
        link.className = "reference";
        link.href = `#source-${number}`;
        link.setAttribute("aria-label", `Fonte ${number}`);
        citations.append(link);
      }
      article.append(citations);
    }
    body.append(article);
  }
  const sourcesSection = element("section");
  sourcesSection.className = "report-sources";
  sourcesSection.append(element("h3", "Fontes"));
  if (report.fontes.length) {
    const sources = element("ol");
    for (const [index, source] of report.fontes.entries()) {
      const item = element("li");
      item.id = `source-${index + 1}`;
      item.tabIndex = -1;
      const url = sourceUrl(source.url);
      if (url) {
        const link = element("a", source.titulo);
        link.href = url;
        link.target = "_blank";
        link.rel = "noreferrer";
        item.append(link);
      } else item.textContent = source.titulo;
      sources.append(item);
    }
    sourcesSection.append(sources);
  } else {
    const empty = element("p", "Nenhuma fonte disponível para este relatório.");
    empty.className = "muted";
    sourcesSection.append(empty);
  }
  body.append(sourcesSection);
  const authorship = element("div");
  authorship.className = "authorship";
  const assessment = report.analise_ia;
  const unavailable = assessment?.status === "indisponivel";
  authorship.append(element("h3", "Indícios de conteúdo gerado por IA"));
  if (unavailable) authorship.append(element("strong", "Falha técnica na avaliação de indícios"));
  authorship.append(element("p", assessment?.conclusao || report.indicios_ia || "O relatório não apontou indícios."));
  if (!unavailable) authorship.append(element("p", "Indícios não confirmam a autoria do conteúdo."));
  body.append(authorship);
  $("result").hidden = false;
  $("result").querySelector("h2").focus();
}

async function loadHistory(offset = 0) {
  const rows = await request(`/analises?offset=${offset}`);
  const records = $("records");
  records.replaceChildren();
  if (!rows.length) records.append(element("p", offset ? "Fim do histórico." : "Você ainda não tem análises."));
  const list = element("ul");
  for (const item of rows) {
    const id = encodeURIComponent(item.id);
    const row = element("li");
    row.append(element("p", historyTitleText(item.texto_analisado)),
      element("small", new Date(item.criada_em).toLocaleString("pt-BR")),
      button("Ver análise", () => run("Carregando análise…", async () => showReport(await request(`/analises/${id}`)))));
    const remove = button("Excluir", () => {
      if (busy) return;
      remove.hidden = true;
      confirmation.hidden = false;
      confirm.focus();
    });
    const confirmation = element("div");
    confirmation.className = "actions";
    confirmation.hidden = true;
    const confirm = button("Confirmar exclusão", () => run("Excluindo análise…", async () => {
      await request(`/analises/${id}`, { method: "DELETE" });
      if (reportId === item.id) {
        $("result").hidden = true;
        $("report").replaceChildren();
        reportId = undefined;
      }
      row.remove();
      if (!list.childElementCount) records.prepend(element("p", "Nenhuma análise nesta página."));
      $("history-title").focus();
    }));
    confirm.classList.add("danger");
    confirmation.append(confirm, button("Cancelar", () => {
      confirmation.hidden = true;
      remove.hidden = false;
      remove.focus();
    }));
    row.append(remove, confirmation);
    list.append(row);
  }
  if (rows.length) records.append(list);
  if (offset) records.append(button("Anterior", () => run("Carregando histórico…", () => loadHistory(offset - historyPageSize))));
  if (rows.length === historyPageSize) records.append(button("Próxima", () => run("Carregando histórico…", () => loadHistory(offset + historyPageSize))));
}

$("login").onclick = () => run("Abrindo login Google…", async () => showSession(Boolean(await auth("login"))));
$("access-switch").onclick = () => {
  $("error").textContent = "";
  if (accessMode === "confirm") {
    void run("Voltando ao acesso…", async () => {
      await chrome.storage.session.remove("pendingSignupEmail");
      setAccessMode("login");
    });
  } else {
    setAccessMode(accessMode === "login" ? "signup" : "login");
  }
};
$("access-form").onsubmit = async event => {
  event.preventDefault();
  const mode = accessMode;
  const email = $("auth-email").value;
  const secret = $(mode === "confirm" ? "auth-code" : "auth-password").value;
  const progress = mode === "signup" ? "Criando conta…" : mode === "confirm" ? "Confirmando e-mail…" : "Entrando…";
  await run(progress, async () => {
    const token = await auth("password", { mode, email, secret });
    if (mode === "signup" && !token) setAccessMode("confirm");
    else showSession(Boolean(token));
  });
  if (mode === "signup" && accessMode === "confirm") $("auth-code").focus();
};
$("logout").onclick = () => run("Encerrando sessão…", async () => { await auth("logout"); showSession(false); });
$("read").onclick = () => run("Lendo a aba…", readTab);
$("effort").onchange = showProviderNotice;
$("cancel").onclick = () => { clearPreview(); $("read").focus(); };
$("submit").onclick = () => {
  if (!pendingText) return;
  void run("Analisando texto…", async () => {
    const report = await request("/analises", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto: pendingText, esforco: $("effort").value }),
    });
    clearPreview();
    $("records").replaceChildren();
    showReport(report);
  });
};
$("history").onclick = () => run("Carregando histórico…", () => loadHistory());
void run("Verificando sessão…", async () => {
  try {
    const signedIn = Boolean(await auth("session"));
    showSession(signedIn);
    if (!signedIn) {
      const { pendingSignupEmail } = await chrome.storage.session.get("pendingSignupEmail");
      if (pendingSignupEmail) {
        $("auth-email").value = pendingSignupEmail;
        setAccessMode("confirm");
      }
    }
  } catch (error) {
    showSession(false);
    throw error;
  }
});
