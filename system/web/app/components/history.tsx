"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { historyPageSize, historyTitleText, requestAnalysis } from "../../../analysis-client.mjs";
import { Icon } from "./brand";
import { ReportBody, type ReportData } from "./report";
import styles from "./history.module.css";

type Summary = { id: string; criada_em: string; texto_analisado: string };
type HistoryPage = { records: Summary[]; offset: number };

async function readPage(api: string, token: string, offset: number): Promise<HistoryPage> {
  const records = await requestAnalysis<Summary[]>(api, token, `/analises?offset=${offset}`);
  if (!Array.isArray(records)) throw new Error("A API retornou um histórico inválido.");
  if (!records.length && offset > 0) return readPage(api, token, offset - historyPageSize);
  return { records, offset };
}

function failureMessage(error: unknown) {
  if (error instanceof Error && error.name === "TimeoutError") {
    return "A solicitação demorou demais. Tente novamente.";
  }
  if (error instanceof TypeError) {
    return "Não foi possível conectar à API. Verifique a conexão e tente novamente.";
  }
  return error instanceof Error ? error.message : "Não foi possível concluir esta ação.";
}

export function History({ api, token }: { api: string; token: string }) {
  const [query, setQuery] = useState({ offset: 0 });
  const [page, setPage] = useState<HistoryPage>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<ReportData>();
  const [deleting, setDeleting] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const reportOpener = useRef<HTMLButtonElement>(null);
  const deletionOpener = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const actionPending = useRef(false);
  const disabled = loading || !!busy;

  useEffect(() => {
    let current = true;
    void readPage(api, token, query.offset).then(
      result => {
        if (!current) return;
        setPage(result);
        setLoadError("");
        setLoading(false);
      },
      error => {
        if (!current) return;
        setLoadError(failureMessage(error));
        setLoading(false);
      },
    );
    return () => { current = false; };
  }, [api, token, query]);

  useEffect(() => {
    if (report) {
      resultHeading.current?.focus();
    } else if (reportOpener.current) {
      reportOpener.current.focus();
      reportOpener.current = null;
    }
  }, [report]);

  useEffect(() => {
    if (deleting) {
      confirmButton.current?.focus();
    } else if (deletionOpener.current) {
      deletionOpener.current.focus();
      deletionOpener.current = null;
    }
  }, [deleting]);

  function load(offset: number) {
    setLoading(true);
    setLoadError("");
    setQuery({ offset });
  }

  function navigate(offset: number) {
    deletionOpener.current = null;
    setDeleting(undefined);
    setActionError("");
    setNotice("");
    if (offset !== page?.offset) heading.current?.focus();
    load(offset);
  }

  async function run(message: string, action: () => Promise<void>) {
    if (loading || actionPending.current) return;
    actionPending.current = true;
    setBusy(message);
    setActionError("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      setActionError(failureMessage(error));
    } finally {
      actionPending.current = false;
      setBusy("");
    }
  }

  function openReport(id: string, opener: HTMLButtonElement) {
    void run("Carregando análise…", async () => {
      const result = await requestAnalysis<ReportData>(api, token, `/analises/${encodeURIComponent(id)}`);
      reportOpener.current = opener;
      setReport(result);
    });
  }

  function remove(id: string) {
    void run("Excluindo análise…", async () => {
      await requestAnalysis<void>(api, token, `/analises/${encodeURIComponent(id)}`, { method: "DELETE" });
      deletionOpener.current = null;
      setDeleting(undefined);
      setPage(current => current && {
        ...current,
        records: current.records.filter(item => item.id !== id),
      });
      setNotice("Análise excluída.");
      heading.current?.focus();
      load(page?.offset ?? 0);
    });
  }

  return (
    <section aria-labelledby="history-title">
      <header className={styles.header}>
        <div>
          <h1 id="history-title" ref={heading} tabIndex={-1}>Histórico</h1>
          {!report && <p>Consulte ou exclua suas análises salvas.</p>}
        </div>
        {!report && page && (
          <button type="button" disabled={disabled} onClick={() => navigate(page.offset)}>Atualizar histórico</button>
        )}
      </header>

      {(busy || loading) && <p className="feedback progress" role="status">{busy || "Carregando histórico…"}</p>}
      {notice && <p className="feedback success" role="status">{notice}</p>}
      {actionError && <p className="feedback error" role="alert">{actionError}</p>}
      {loadError && (
        <div className="feedback error">
          <p role="alert">{loadError}</p>
          <button type="button" disabled={disabled} onClick={() => load(query.offset)}>Tentar novamente</button>
        </div>
      )}

      {report && (
        <section className={styles.result} aria-labelledby="saved-report-title">
          <button className={styles.back} type="button" onClick={() => setReport(undefined)}>
            <Icon name="right" /> Voltar ao histórico
          </button>
          <h2 id="saved-report-title" ref={resultHeading} tabIndex={-1}>Resultado da análise</h2>
          <ReportBody report={report} />
        </section>
      )}

      <div hidden={!!report}>
        {page?.records.length === 0 && !loading && (
          <div className={styles.empty}>
            <Icon name="clock" />
            <h2>Você ainda não tem análises.</h2>
            <Link className={styles.newAnalysis} href="/analise">Fazer uma análise <Icon name="right" /></Link>
          </div>
        )}
        {!!page?.records.length && (
          <ul className={styles.records} aria-label="Análises salvas" role="list">
            {page.records.map(item => {
              const titleId = `analise-${item.id}`;
              return (
                <li className={styles.record} key={item.id}>
                  <div className={styles.recordSummary}>
                    <span className={styles.recordIcon}><Icon name="file" /></span>
                    <div>
                      <h2 id={titleId}>{historyTitleText(item.texto_analisado)}</h2>
                      <time dateTime={item.criada_em}>
                        {new Date(item.criada_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                      </time>
                    </div>
                  </div>
                  <div className="actions">
                    <button type="button" className={styles.open} aria-describedby={titleId} disabled={disabled}
                      onClick={event => openReport(item.id, event.currentTarget)}>
                      Ver análise <Icon name="right" />
                    </button>
                    <button className={styles.delete} type="button" aria-describedby={titleId}
                      hidden={deleting === item.id} disabled={disabled || !!deleting} onClick={event => {
                        deletionOpener.current = event.currentTarget;
                        setActionError("");
                        setDeleting(item.id);
                      }}>Excluir</button>
                  </div>
                  {deleting === item.id && (
                    <div className={styles.confirm}>
                      <p>Excluir esta análise do histórico?</p>
                      <div className="actions">
                        <button type="button" className="danger-button" disabled={disabled}
                          ref={confirmButton} onClick={() => remove(item.id)}>Confirmar exclusão</button>
                        <button type="button" disabled={disabled} onClick={() => setDeleting(undefined)}>Cancelar</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {page && (page.offset > 0 || page.records.length === historyPageSize) && (
          <nav className={styles.pagination} aria-label="Páginas do histórico">
            <button type="button" disabled={disabled || page.offset === 0}
              onClick={() => navigate(page.offset - historyPageSize)}>Anterior</button>
            <span aria-current="page">Página {page.offset / historyPageSize + 1}</span>
            <button type="button" disabled={disabled || page.records.length < historyPageSize}
              onClick={() => navigate(page.offset + historyPageSize)}>Próxima</button>
          </nav>
        )}
      </div>
    </section>
  );
}
