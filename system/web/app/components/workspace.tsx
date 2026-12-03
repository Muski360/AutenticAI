import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { maxText, requestAnalysis } from "../../../analysis-client.mjs";
import { Icon } from "./brand";
import { ReportBody, type ReportData } from "./report";
import { useSession, type Effort } from "./session";
import styles from "./workspace.module.css";

type Input = { text: string } | { file: File; url?: string };
const maxImage = 5 * 1024 * 1024;
const imageTypes = ["image/png", "image/jpeg", "image/webp"];
const effortLabels: Record<Effort, string> = { leve: "Leve", medio: "Médio", alto: "Alto", ultra: "Ultra" };
const efforts: Effort[] = ["leve", "medio", "alto", "ultra"];
const effortIcons = { leve: "effort", medio: "search", alto: "scan", ultra: "spark" } as const;

export function Workspace({ api, token }: { api: string; token: string }) {
  const { plan, confirmBeforeSending } = useSession();
  const [mode, setMode] = useState<"text" | "image">("text");
  const [effort, setEffort] = useState<Effort>("leve");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<Input>();
  const [report, setReport] = useState<ReportData>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const previewTitle = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const returnToEditor = useRef(false);
  const canAnalyze = effort === "leve" || plan?.esforcos.includes(effort);

  useEffect(() => {
    if (preview) previewTitle.current?.focus();
    if (!preview && returnToEditor.current) {
      returnToEditor.current = false;
      reviewButton.current?.focus();
    }
    const url = preview && "file" in preview ? preview.url : undefined;
    if (url) return () => URL.revokeObjectURL(url);
  }, [preview]);

  useEffect(() => {
    if (report) resultTitle.current?.focus();
  }, [report]);

  function review(event: FormEvent) {
    event.preventDefault();
    if (!canAnalyze || busy) return;
    setError("");
    let input: Input;
    if (mode === "text") {
      const value = text.trim();
      if (!value || value.length > maxText) {
        setError("Digite um texto de 1 a 20.000 caracteres.");
        return;
      }
      input = { text: value };
    } else {
      if (!file || !file.size || file.size > maxImage || !imageTypes.includes(file.type)) {
        setError("Selecione um print PNG, JPEG ou WebP de até 5 MiB.");
        return;
      }
      input = { file };
    }
    if (!confirmBeforeSending) {
      void submit(input);
      return;
    }
    setPreview("file" in input ? { ...input, url: URL.createObjectURL(input.file) } : input);
  }

  async function submit(input: Input) {
    if (busy || !canAnalyze) return;
    setBusy(true);
    setError("");
    try {
      const options: RequestInit = { method: "POST" };
      if ("text" in input) {
        options.headers = { "content-type": "application/json" };
        options.body = JSON.stringify({ texto: input.text, esforco: effort });
      } else {
        const data = new FormData();
        data.set("imagem", input.file);
        data.set("esforco", effort);
        options.body = data;
      }
      setReport(await requestAnalysis<ReportData>(api, token, "/analises", options));
      setPreview(undefined);
      setText("");
      setFile(undefined);
    } catch (error) {
      setError(error instanceof Error && error.name === "TimeoutError"
        ? "A solicitação demorou demais. Tente novamente."
        : error instanceof TypeError
          ? "Não foi possível conectar à API. Verifique a conexão e tente novamente."
          : error instanceof Error ? error.message : "Não foi possível concluir esta ação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="app-intro" id="new-analysis" tabIndex={-1}>
        <h1>Nova <span>análise</span></h1>
        <p className={styles.description}>Verifique afirmações de um texto ou print e consulte as fontes.</p>
      </header>
      {busy && <p className="feedback progress workspace-feedback" role="status">Analisando conteúdo…</p>}
      {error && <p className="feedback error workspace-feedback" role="alert">{error}</p>}
      <section className={styles.editor} aria-label="Conteúdo para análise" aria-busy={busy}>
        {preview ? (
          <>
            <div className={styles.editorBody}>
              <h2 className={styles.previewTitle} ref={previewTitle} tabIndex={-1}>Revise o conteúdo</h2>
              {"text" in preview
                ? <p className={`content ${styles.previewText}`}>{preview.text}</p>
                : preview.url && <div className={styles.previewImage}>
                    <Image className="preview" src={preview.url} alt="Print selecionado para análise" width={640} height={480} unoptimized />
                  </div>}
              <p className={`guide ${styles.consent}`}><Icon name="lock" /> Ao confirmar, você envia o conteúdo à Groq e à Tavily. O histórico privado guarda o texto e o relatório.</p>
            </div>
            <div className={styles.editorActions}>
              <button type="button" disabled={busy} onClick={() => {
                returnToEditor.current = true;
                setPreview(undefined);
                setError("");
              }}>Voltar e editar</button>
              <button className="button dark" type="button" disabled={busy || !canAnalyze} onClick={() => void submit(preview)}>Confirmar envio <Icon name="right" /></button>
            </div>
          </>
        ) : (
          <form onSubmit={review}>
            <fieldset className={styles.editorBody} disabled={busy}>
              <legend className="sr-only">O que você quer analisar?</legend>
              <div className={styles.modeTabs}>
                <label>
                  <input className="sr-only" type="radio" name="mode" checked={mode === "text"} onChange={() => { setMode("text"); setError(""); }} />
                  <span><Icon name="file" /> Texto</span>
                </label>
                <label>
                  <input className="sr-only" type="radio" name="mode" checked={mode === "image"} onChange={() => { setMode("image"); setError(""); }} />
                  <span><Icon name="image" /> Print</span>
                </label>
              </div>
              {mode === "text" ? (
                <>
                  <label className="field">Texto para análise
                    <textarea className={styles.textarea} value={text} onChange={event => setText(event.target.value)} maxLength={maxText} rows={6} required />
                  </label>
                  <p className={styles.characterCount}>{text.length.toLocaleString("pt-BR")} / {maxText.toLocaleString("pt-BR")} caracteres</p>
                </>
              ) : (
                <div className={styles.upload}>
                  <Icon name="image" />
                  <strong>{file?.name || "Selecione um print"}</strong>
                  <p id="upload-types">PNG, JPEG ou WebP, até 5 MiB</p>
                  <input className="sr-only" id="analysis-image" type="file" aria-describedby="upload-types" accept={imageTypes.join(",")} onChange={event => setFile(event.target.files?.[0])} />
                  <label htmlFor="analysis-image">{file ? "Trocar print" : "Escolher arquivo"}</label>
                </div>
              )}
              <div className={styles.effortRow}>
                <div className={styles.effortControl} data-effort={effort}>
                  <div className={styles.effortHeading}>
                    <span className={styles.effortIcon}><Icon name={effortIcons[effort]} /></span>
                    <span><span className={styles.effortCaption}>Nível de esforço</span>
                      <strong>{effortLabels[effort]}</strong>
                    </span>
                  </div>
                  <div className={styles.effortTrack}>
                    <div className={styles.effortDots} aria-hidden="true">
                      {efforts.map(level => <span key={level} />)}
                    </div>
                    <input type="range" min="0" max="3" step="1" value={efforts.indexOf(effort)}
                      aria-label="Nível de esforço" aria-valuetext={effortLabels[effort]}
                      aria-describedby={effort !== "leve" ? "effort-message" : undefined}
                      onChange={event => setEffort(efforts[Number(event.target.value)])}
                      style={{ background: `linear-gradient(to right, currentColor ${efforts.indexOf(effort) * 100 / 3}%, var(--border) ${efforts.indexOf(effort) * 100 / 3}%)` }} />
                  </div>
                </div>
                <div className={styles.effortMessage} id="effort-message" role="status">
                  {effort !== "leve" && (
                    <p key={effort}>
                      {canAnalyze ? "Esforço demonstrativo, leve como padrão" : plan ? (
                        <>Você precisa do plano pago para isso. <Link href="/planos">Ver planos</Link></>
                      ) : plan === null ? "Não foi possível consultar seu plano." : "Consultando seu plano…"}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>
            <div className={styles.editorActions}>
              <p className="guide"><Icon name="shield" /> {confirmBeforeSending ? "Você poderá revisar o conteúdo antes de enviar." : "O conteúdo será enviado à Groq e à Tavily para análise."}</p>
              <button className="button dark" disabled={busy || !canAnalyze} ref={reviewButton} type="submit">{confirmBeforeSending ? "Revisar conteúdo" : "Enviar para análise"} <Icon name="right" /></button>
            </div>
          </form>
        )}
      </section>
      {report && (
        <section className="workspace-section" aria-labelledby="result">
          <h2 id="result" ref={resultTitle} tabIndex={-1}>Resultado</h2>
          <ReportBody report={report} />
        </section>
      )}
    </>
  );
}
