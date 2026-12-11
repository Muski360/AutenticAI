import { claimBasisLabel, sourceUrl } from "../../../analysis-client.mjs";
import { Icon } from "./brand";

const classifications = {
  sustentada: { label: "Sustentada", total: "Sustentadas", icon: "check" },
  contradita: { label: "Contradita", total: "Contraditas", icon: "cross" },
  mista: { label: "Evidências mistas", total: "Mistas", icon: "mixed" },
  inconclusiva: { label: "Inconclusiva", total: "Inconclusivas", icon: "question" },
} as const;

type Classification = keyof typeof classifications;
const verdictOrder = Object.keys(classifications) as Classification[];

const criteria = {
  padroes: "Padrões linguísticos",
  previsibilidade: "Previsibilidade",
  estrutura: "Estrutura",
  repeticao: "Repetição",
  vocabulario: "Vocabulário",
  naturalidade: "Naturalidade",
  contexto: "Contextualização",
};

type AiAssessment = {
  status?: "avaliada" | "inconclusiva" | "indisponivel";
  pontuacao: number | null;
  conclusao: string;
  evidencias: { criterio: keyof typeof criteria; sinal: "ia" | "humano"; trecho: string; explicacao: string }[];
};

export type ReportData = {
  texto_analisado?: string;
  afirmacoes: {
    texto: string;
    classificacao: Classification;
    fundamentacao?: "fontes" | "conhecimento_modelo" | null;
    justificativa: string;
    fontes: number[];
  }[];
  fontes: { titulo: string; url: string }[];
  indicios_ia?: string | null;
  analise_ia?: AiAssessment | null;
  limitacao?: string | null;
};

export function Verdict({ classification }: { classification: Classification }) {
  const { label, icon } = classifications[classification];
  return <span className="verdict" data-verdict={classification}><Icon name={icon} /> {label}</span>;
}

function AiSignals({ assessment, legacy, Heading }: {
  assessment?: AiAssessment | null;
  legacy?: string | null;
  Heading: "h2" | "h3";
}) {
  if (!assessment && legacy === undefined) return null;
  const score = assessment?.pontuacao;
  const evidence = assessment?.evidencias ?? [];
  const unavailable = assessment?.status === "indisponivel";
  const EvidenceHeading = Heading === "h2" ? "h3" : "h4";
  return (
    <section className="ai-note" aria-labelledby="report-ai-heading">
      <Heading className="report-heading" id="report-ai-heading" tabIndex={Heading === "h2" ? -1 : undefined}>Indícios de conteúdo gerado por IA</Heading>
      <div className="ai-overview">
        {score != null && (
          <div className="ai-score">
            <span className="ai-score-value" aria-hidden="true">{score}%</span>
            <div className="ai-score-scale">
              <meter min={0} max={100} value={score} aria-label="Pontuação heurística de indícios de IA" aria-valuetext={`${score}%`} />
              <p>Pontuação heurística</p>
            </div>
          </div>
        )}
        {unavailable && <p className="ai-conclusion">Falha técnica na avaliação de indícios</p>}
        <p className={assessment && !unavailable ? "ai-conclusion" : undefined}>
          {assessment?.conclusao ?? (legacy || "Este relatório não registra indícios de IA.")}
        </p>
        {!unavailable && <p className="field-note">Indícios não comprovam autoria.</p>}
      </div>
      {evidence.length > 0 && (
        <div className="ai-evidence">
          {(["ia", "humano"] as const).map(signal => {
            const items = evidence.filter(item => item.sinal === signal);
            if (!items.length) return null;
            return (
              <section className="ai-evidence-group" key={signal}>
                <EvidenceHeading>{signal === "ia" ? "Indícios de geração por IA" : "Traços compatíveis com escrita humana"}</EvidenceHeading>
                <ul role="list">
                  {items.map((item, index) => (
                    <li key={index}>
                      <strong>{criteria[item.criterio]}</strong>
                      <blockquote>“{item.trecho}”</blockquote>
                      <p>{item.explicacao}</p>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ReportBody({ report, quickLinks = false, showTranscript = true }: {
  report: ReportData;
  quickLinks?: boolean;
  showTranscript?: boolean;
}) {
  const Heading = quickLinks ? "h2" : "h3";
  const ClaimHeading = quickLinks ? "h3" : "h4";
  const hasSignals = !!report.analise_ia || report.indicios_ia !== undefined;
  return (
    <div className="report">
      {quickLinks && (
        <nav className="report-nav" aria-label="Seções do relatório">
          <a href="#report-claims-heading">Verificação factual</a>
          {hasSignals && <a href="#report-ai-heading">Indícios de IA</a>}
          <a href="#report-sources-heading">Fontes</a>
        </nav>
      )}
      {report.afirmacoes.length > 0 && (
        <ul className="report-totals" aria-label="Resumo das classificações" role="list">
          {verdictOrder.map(classification => (
            <li key={classification} data-verdict={classification}>
              <Icon name={classifications[classification].icon} />
              <strong>{report.afirmacoes.filter(claim => claim.classificacao === classification).length}</strong>
              <span>{classifications[classification].total}</span>
            </li>
          ))}
        </ul>
      )}
      {showTranscript && report.texto_analisado && (
        <details className="report-transcript">
          <summary>Texto analisado</summary>
          <p className="content">{report.texto_analisado}</p>
        </details>
      )}
      {report.limitacao && <p className="report-limit"><strong>Limites da análise</strong>{report.limitacao}</p>}
      <div className="report-layout">
        <section aria-labelledby="report-claims-heading">
          <Heading className="report-heading" id="report-claims-heading" tabIndex={quickLinks ? -1 : undefined}>Afirmações analisadas</Heading>
          {report.afirmacoes.length === 0 ? (
            <p className="report-empty">Nenhuma afirmação verificável foi identificada.</p>
          ) : (
            <div className="report-claims">
              {report.afirmacoes.map((claim, index) => {
                const references = claim.fontes.filter(number => report.fontes[number - 1]);
                return (
                  <article className="claim" key={index} data-verdict={claim.classificacao}>
                    <header className="claim-header">
                      <ClaimHeading>{claim.texto}</ClaimHeading>
                      <Verdict classification={claim.classificacao} />
                    </header>
                    <div className="claim-body">
                      <div className="claim-reason">
                        <strong>{claimBasisLabel(claim.fundamentacao) ?? "Justificativa"}</strong>
                        <p>{claim.justificativa}</p>
                      </div>
                      {references.length > 0 && (
                        <div className="claim-references">
                          <span>Fontes desta afirmação</span>
                          {references.map(number => (
                            <a className="reference" key={number} href={`#source-${number}`} aria-label={`Fonte ${number}`}>{number}</a>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <aside className="report-sources" aria-labelledby="report-sources-heading">
          <Heading className="report-heading" id="report-sources-heading" tabIndex={quickLinks ? -1 : undefined}>Fontes</Heading>
          {report.fontes.length > 0 ? (
            <ol className="sources" role="list">
              {report.fontes.map((source, index) => {
                const url = sourceUrl(source.url);
                return (
                  <li id={`source-${index + 1}`} key={index} tabIndex={-1}>
                    <span className="source-number"><span className="sr-only">Fonte </span>{index + 1}</span>
                    {url ? (
                      <a href={url} target="_blank" rel="noreferrer">
                        <span>{source.titulo}<small>{new URL(url).hostname}</small></span>
                        <Icon name="arrow" />
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    ) : <span>{source.titulo}</span>}
                  </li>
                );
              })}
            </ol>
          ) : <p className="report-empty">Nenhuma fonte disponível para este relatório.</p>}
        </aside>
      </div>
      <AiSignals assessment={report.analise_ia} legacy={report.indicios_ia} Heading={Heading} />
    </div>
  );
}
