"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { requestAnalysis } from "../../../analysis-client.mjs";
import { Icon } from "./brand";
import { plusPrice } from "./plans";
import { api, profileName, useSession } from "./session";
import styles from "./settings.module.css";

const sections = [
  ["Geral", "settings"],
  ["Conta", "person"],
  ["Faturamento", "file"],
  ["Utilização", "effort"],
] as const;

function formatDate(date: string | null | undefined) {
  return date ? date.split("-").reverse().join("/") : "Sem registro";
}

function Usage({ token, limit }: { token: string; limit: number | null | undefined }) {
  type Consumption = { hoje: number; mes: number; total: number };
  const [usage, setUsage] = useState<Consumption | null>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!api) return;
    const controller = new AbortController();
    const { signal } = controller;
    void requestAnalysis<Consumption>(api, token, "/conta/utilizacao", { signal }).then(
      value => { if (!signal.aborted) setUsage(value); },
      () => { if (!signal.aborted) setUsage(null); },
    );
    return () => controller.abort();
  }, [token, attempt]);

  if (usage === undefined) return <p className="guide" role="status">Consultando sua utilização…</p>;
  if (usage === null) return (
    <>
      <p className="feedback error" role="alert">Não foi possível consultar sua utilização.</p>
      <button type="button" onClick={() => { setUsage(undefined); setAttempt(attempt + 1); }}>Tentar novamente</button>
    </>
  );
  const remaining = Math.max(0, (limit ?? 0) - usage.hoje);
  return (
    <>
      <dl className={styles.metrics}>
        <div><dt>Hoje</dt><dd>{usage.hoje.toLocaleString("pt-BR")}</dd></div>
        <div><dt>Neste mês</dt><dd>{usage.mes.toLocaleString("pt-BR")}</dd></div>
        <div><dt>Total</dt><dd>{usage.total.toLocaleString("pt-BR")}</dd></div>
      </dl>
      {typeof limit === "number" && (
        <div className={styles.quota}>
          <label htmlFor="daily-quota">Cota diária restante</label>
          <strong>{remaining} de {limit}</strong>
          <progress id="daily-quota" max={limit} value={remaining} />
        </div>
      )}
      <p className="guide">Verificações aceitas para análise, incluindo envios com falha no processamento. Os períodos seguem o horário de Brasília.</p>
    </>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { session, auth, plan, confirmBeforeSending } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<typeof sections[number][0]>("Geral");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  async function save(data: { full_name: string } | { confirmar_antes_de_enviar: boolean }) {
    if (!auth || busy) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      const { error } = await auth.updateUser({ data });
      if (error) throw error;
      setFeedback({ error: false, text: "Alteração salva." });
    } catch {
      setFeedback({ error: true, text: "Não foi possível salvar a alteração. Tente novamente." });
    } finally {
      setBusy(false);
    }
  }

  if (!session) return null;
  const isPlus = plan?.plano === "plus";
  const planName = plan ? isPlus ? "Plus" : "Gratuito" : plan === null ? "Indisponível" : "Consultando…";

  return (
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="settings-title" onClose={onClose}>
      <div className={styles.layout}>
        <header className={styles.header}>
          <h2 id="settings-title">Configurações</h2>
          <button type="button" aria-label="Fechar configurações" onClick={() => dialog.current?.close()}><Icon name="cross" /></button>
        </header>
        <nav className={styles.nav} aria-label="Categorias de configurações">
          {sections.map(([label, icon]) => (
            <button key={label} type="button" aria-pressed={section === label} disabled={busy} onClick={() => {
              setSection(label);
              setFeedback(undefined);
            }}><Icon name={icon} />{label}</button>
          ))}
        </nav>
        <section className={styles.content} aria-labelledby="settings-section">
          <h3 id="settings-section">{section}</h3>
          {section === "Geral" && (
            <label className={styles.preference}>
              <span><strong>Confirmar antes de enviar</strong>
                <span className="guide" id="confirm-before-sending-note">Revise o conteúdo antes do envio para análise.</span>
              </span>
              <input className={styles.switch} type="checkbox" role="switch" aria-label="Confirmar antes de enviar"
                aria-describedby="confirm-before-sending-note"
                checked={confirmBeforeSending} disabled={busy}
                onChange={event => void save({ confirmar_antes_de_enviar: event.target.checked })} />
            </label>
          )}
          {section === "Conta" && (
            <>
              <form className={styles.nameForm} onSubmit={event => {
                event.preventDefault();
                const value = String(new FormData(event.currentTarget).get("nome")).trim();
                if (value) void save({ full_name: value });
                else setFeedback({ error: true, text: "Informe um nome." });
              }}>
                <label className="field">Nome<input name="nome" autoComplete="name" defaultValue={profileName(session.user)} required maxLength={100} disabled={busy} /></label>
                <button className="button dark small" type="submit" disabled={busy}>Salvar nome</button>
              </form>
              <dl className={styles.details}>
                <div><dt>E-mail</dt><dd>{session.user.email ?? "Indisponível"}</dd></div>
                <div><dt>Plano atual</dt><dd>{planName}</dd></div>
              </dl>
              <Link className="text-link" href="/planos" onClick={() => dialog.current?.close()}>Gerenciar plano <Icon name="right" /></Link>
            </>
          )}
          {section === "Faturamento" && (
            <>
              <p className={styles.demo}><Icon name="lock" /> Faturamento demonstrativo. Nenhuma cobrança real será realizada.</p>
              <dl className={styles.details}>
                <div><dt>Plano atual</dt><dd>{planName}</dd></div>
                {plan && <>
                  <div><dt>Valor da assinatura</dt><dd>{isPlus ? plusPrice : "R$ 0"}</dd></div>
                  <div><dt>Periodicidade</dt><dd>{isPlus ? "Mensal" : "Sem assinatura"}</dd></div>
                  <div><dt>Data de ativação</dt><dd>{isPlus ? formatDate(plan.ativado_em) : "—"}</dd></div>
                  <div><dt>Próxima renovação</dt><dd>{isPlus ? formatDate(plan.proxima_renovacao) : "—"}</dd></div>
                </>}
              </dl>
            </>
          )}
          {section === "Utilização" && <Usage key={session.access_token} token={session.access_token} limit={plan?.limite_diario} />}
          {(feedback || busy) && <p className={`feedback ${feedback?.error ? "error" : ""}`} role={feedback?.error ? "alert" : "status"}>{busy ? "Salvando…" : feedback?.text}</p>}
        </section>
      </div>
    </dialog>
  );
}
