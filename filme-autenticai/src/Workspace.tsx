
import type { CSSProperties } from "react";
import { Brand, Icon } from "./assets";
import { title } from "./document";
import { Pointer } from "./Platforms";
import { claim, demonstrationScore, evidence, signalText, source } from "./report-data";
import { mix, progress, settle, useSeconds } from "./timing";

function Sidebar() {
  return (
    <aside className="web-sidebar">
      <Brand />
      <nav>
        <div><Icon name="plus" /> Nova análise</div>
        <div className="selected"><Icon name="clock" /> Histórico</div>
        <div><Icon name="effort" /> Planos</div>
      </nav>
    </aside>
  );
}

function History({ selectSignals, time }: { selectSignals: boolean; time: number }) {
  const aim = progress(time, selectSignals ? 5.77 : 0.44, selectSignals ? 6.63 : 1.19);
  const names = selectSignals ? ["Calendário de manutenção", title] : [title];
  return (
    <div className="web-view web-history" data-state={selectSignals ? "segundo-relatorio" : "historico"}>
      <h1>Histórico</h1>
      <p>Consulte ou exclua suas análises salvas.</p>
      {names.map((name, index) => (
        <div className="history-record" key={name}>
          <Icon name="file" />
          <h2>{name}</h2>
          <span className="muted-button">
            Ver análise <Icon name="right" />
            {index === 0 && <Pointer x={mix(-98, 56, aim)} y={mix(45, 12, aim)} opacity={0.18 + 0.82 * aim} />}
          </span>
        </div>
      ))}
    </div>
  );
}

function Factual({ time }: { time: number }) {
  const flow = progress(time, 1.26, 1.7, settle);
  const focus = progress(time, 3.13, 4.05);
  return (
    <div className="web-view factual-view" data-state="factual">
      <div className="report-back"><Icon name="right" /> Voltar ao histórico</div>
      <h1>Resultado da análise</h1>
      <div className="report-title-row" style={{ opacity: flow }}>
        <h2>Afirmações verificadas</h2><h2>Fontes</h2>
      </div>
      <div className="report-grid" style={{ opacity: flow, translate: "0 " + 19 * (1 - flow) + "px" }}>
        <article className="report-claim">
          <header>
            <h3>{claim.texto}</h3>
            <span className="claim-verdict"><Icon name="check" /> Sustentada</span>
          </header>
          <div className="claim-reason">
            <strong>Justificativa</strong>
            <p>{claim.justificativa}</p>
          </div>
          <div className="claim-reference">
            <span>Fontes desta afirmação</span>
            <b style={{ boxShadow: "inset 0 0 0 " + 2 * focus + "px #0b6375" }}>
              {claim.fontes[0]}
              <Pointer x={mix(160, 9, focus)} y={mix(58, 8, focus)}
                opacity={progress(time, 2.98, 3.23) * (1 - progress(time, 4.46, 4.82))} />
            </b>
          </div>
        </article>
        <aside className="report-source" style={{ backgroundColor: "rgb(232 238 232 / " + focus + ")" }}>
          <span>{claim.fontes[0]}</span>
          <div><strong>{source.titulo}</strong><small>{new URL(source.url).hostname}</small></div>
          <Icon name="arrow" />
        </aside>
      </div>
    </div>
  );
}

function markTerms(quote: string, terms: readonly string[], high: number) {
  const pattern = new RegExp("(" + terms.join("|") + ")", "g");
  return quote.split(pattern).map((part, index) => (
    terms.includes(part)
      ? <mark key={index} style={{ backgroundColor: "rgb(45 187 239 / " + high + ")" }}>{part}</mark>
      : part
  ));
}

function Indications({ time }: { time: number }) {
  const reveal = progress(time, 6.83, 7.53, settle);
  const meter = progress(time, 7.28, 8.63, settle);
  const excerpt = progress(time, 8.46, 9.09, settle);
  const highlight = progress(time, 9.48, 10.18);
  const compare = progress(time, 10.25, 10.98, settle);
  const explanation = progress(time, 11.2, 11.95, settle);
  const reason = evidence.explicacao.split(" Trecho comparado")[0];
  return (
    <div className="web-view signals-view" data-state="indicios">
      <div className="report-back"><Icon name="right" /> Voltar ao histórico</div>
      <h1>Resultado da análise</h1>
      <div className="signal-sent"><Icon name="file" /><b>Texto analisado</b><span>{signalText}</span></div>
      <section className="signal-sheet" style={{ translate: "0 " + 20 * (1 - reveal) + "px", opacity: reveal }}>
        <h2>Indícios de conteúdo gerado por IA</h2>
        <div className="demo-meter" data-demonstracao="true">
          <strong>{Math.round(demonstrationScore * meter)}<span>%</span></strong>
          <div className="demo-measure">
            <div><span>Pontuação heurística</span><b>Demonstração visual</b></div>
            <div className="demo-track" style={{ "--demo-fill": meter } as CSSProperties}><i /></div>
          </div>
        </div>
        <div className="signal-evidence" style={{ opacity: excerpt, maxHeight: 500 * excerpt, paddingBlock: 20 * excerpt }}>
          <div className="signal-type">Vocabulário</div>
          <blockquote>“{markTerms(evidence.trecho, ["inspeção elétrica", "implementar"], 0.25 * highlight)}”</blockquote>
          <div className="signal-compare" style={{
            clipPath: "inset(0 " + 100 * (1 - compare) + "% 0 0)",
            opacity: compare,
            maxHeight: 140 * compare,
            marginTop: 19 * compare,
          }}>
            <div className="signal-type">Trecho comparado</div>
            <blockquote>“{markTerms(evidence.comparacao, ["revisão hidráulica", "adotar"], 0.25 * highlight)}”</blockquote>
          </div>
          <p className="signal-reason" style={{ opacity: explanation, maxHeight: 142 * explanation, marginTop: 22 * explanation }}>{reason}</p>
        </div>
        <div className="signal-note">Estimativa heurística. Indícios não comprovam autoria.</div>
      </section>
    </div>
  );
}

export function WebFrame({ time }: { time: number }) {
  return (
    <div className="web-frame">
      <Sidebar />
      {time < 1.25 || (time >= 5.65 && time < 6.81)
        ? <History selectSignals={time >= 5.65} time={time} />
        : time < 5.65
          ? <Factual time={time} />
          : <Indications time={time} />}
    </div>
  );
}

export function Workspace() {
  const time = useSeconds();
  const enter = progress(time, 0, 0.58);
  const detail = progress(time, 2.7, 3.76) * (1 - progress(time, 5.15, 5.58));
  const analysis = progress(time, 6.93, 7.91) - 0.29 * progress(time, 10.31, 11.12);
  return (
    <div className="scene web-shot" data-shot="web" style={{ clipPath: "inset(" + 100 * (1 - enter) + "% 0 0)" }}>
      <div className="web-camera" style={{
        scale: 1.0 + 0.145 * detail + 0.112 * analysis,
        translate: -32 * detail + "px " + (-18 * detail - 28 * analysis) + "px",
      }}>
        <WebFrame time={time} />
      </div>
      <div className="platform-name web-name" style={{ opacity: 1 - progress(time, 2.56, 3.28) }}>Web</div>
    </div>
  );
}

