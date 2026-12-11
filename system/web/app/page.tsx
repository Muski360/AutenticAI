"use client";

import Image from "next/image";
import Link from "next/link";
import { AccessForm } from "./components/access-form";
import { Brand, Icon } from "./components/brand";
import { PlanCards } from "./components/plans";
import styles from "./components/plans.module.css";
import { ReportBody, Verdict, type ReportData } from "./components/report";
import { configured, useSession } from "./components/session";

const votingExample = {
  afirmacoes: [
    {
      texto: "No Brasil, é obrigatório votar aos 16 anos.",
      classificacao: "contradita",
      fundamentacao: "fontes",
      justificativa: "O TSE informa que o voto é facultativo para jovens de 16 e 17 anos.",
      fontes: [1],
    },
    {
      texto: "O voto é facultativo para quem tem mais de 70 anos.",
      classificacao: "sustentada",
      fundamentacao: "fontes",
      justificativa: "O TSE inclui pessoas com mais de 70 anos entre os grupos para os quais o voto é facultativo.",
      fontes: [1],
    },
  ],
  fontes: [{
    titulo: "Tribunal Superior Eleitoral · Quem pode votar",
    url: "https://www.tse.jus.br/comunicacao/noticias/2026/Setembro/faltam-18-dias-quem-vota-quem-pode-votar-e-o-que-muda-aos-18-anos",
  }],
} satisfies ReportData;

export default function Home() {
  const { session, auth, callbackError, clearCallbackError } = useSession();
  return (
    <>
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <header className="site-header">
        <div className="frame header-inner">
          <a href="#main-content"><Brand /></a>
          <nav aria-label="Navegação principal">
            <a href="#metodo">O método</a>
            <a href="#plataformas">Onde usar</a>
            <Link href="/planos">Planos</Link>
            <a href="#compromisso">Privacidade</a>
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-heading">
          <div className="frame hero-grid">
            <div className="hero-intro">
              <h1 id="hero-heading">Investigue o que <em>você lê.</em></h1>
              <p>Envie um texto ou print. Confira as justificativas e as fontes disponíveis.</p>
            </div>
            <section className="hero-access" aria-labelledby="access-heading">
              <div className="access-heading">
                <Icon name={session ? "file" : "lock"} />
                <h2 id="access-heading">{session ? "Sua área de análise" : "Acesse sua conta"}</h2>
              </div>
              {session ? (
                <div className="landing-workspace">
                  <Link className="button dark" href="/analise">Nova análise <Icon name="right" /></Link>
                  <Link className="button" href="/historico">Ver histórico <Icon name="clock" /></Link>
                </div>
              ) : auth ? (
                <AccessForm auth={auth} callbackError={callbackError} clearCallbackError={clearCallbackError} />
              ) : (
                <p className="hero-note" role="status">{configured ? "Verificando sua sessão…" : "O acesso ainda não está disponível neste ambiente."}</p>
              )}
            </section>
            <figure className="debate-hero">
              <div className="debate-visual">
                <Image src="/brand/debate-stage.webp" alt="" fill preload unoptimized className="debate-image" />
              </div>
              <figcaption className="debate-caption">
                <p>Exemplo de checagem</p>
                <blockquote>“{votingExample.afirmacoes[0].texto}”</blockquote>
                <div className="debate-caption-actions">
                  <Verdict classification={votingExample.afirmacoes[0].classificacao} />
                  <a className="debate-link" href="#exemplo">Ver exemplo <Icon name="right" /></a>
                </div>
              </figcaption>
            </figure>
          </div>
        </section>
        <section className="frame landing-section" id="exemplo" tabIndex={-1} aria-labelledby="example-title">
          <h2 id="example-title">Relatório de exemplo</h2>
          <ReportBody report={votingExample} />
        </section>
        <section className="method" id="metodo" aria-labelledby="method-title">
          <div className="frame method-layout">
            <div className="method-head">
              <h2 id="method-title">O método</h2>
              <div className="method-dial" aria-hidden="true"><Image src="/brand/symbol.webp" width={320} height={320} alt="" unoptimized /></div>
            </div>
            <ol>
              <li><span aria-hidden="true">01</span><p>Escolha um texto ou print.</p><Icon name="file" /></li>
              <li><span aria-hidden="true">02</span><p>Revise o conteúdo antes de enviar.</p><Icon name="shield" /></li>
              <li><span aria-hidden="true">03</span><p>Consulte as justificativas e fontes.</p><Icon name="search" /></li>
            </ol>
          </div>
        </section>
        <section className="platforms" id="plataformas" aria-labelledby="platforms-title">
          <div className="frame landing-section">
            <h2 id="platforms-title">Onde usar</h2>
            <dl className="platform-list">
              <div><dt><Icon name="browser" /> Web</dt><dd>Texto ou print.</dd></div>
              <div><dt><Icon name="scan" /> Extensão Chrome</dt><dd>Texto da aba ativa.</dd></div>
              <div><dt><Icon name="phone" /> Android</dt><dd>Texto, print ou captura de tela com autorização.</dd></div>
            </dl>
          </div>
        </section>
        <section className={styles.landing} id="planos" aria-labelledby="plans-title">
          <div className="frame landing-section">
            <h2 id="plans-title">Planos</h2>
            <PlanCards />
          </div>
        </section>
        <section className="frame landing-section commitment" id="compromisso" aria-labelledby="commitment-title">
          <h2 id="commitment-title">Privacidade <span>e limites</span></h2>
          <dl>
            <div><dt>O histórico é privado</dt><dd>Você pode consultar e excluir suas análises.</dd></div>
            <div><dt>Limites da análise</dt><dd>O resultado pode conter erros ou ser inconclusivo.</dd></div>
          </dl>
        </section>
      </main>
      <footer className="frame site-footer"><Brand /><span>Projeto acadêmico do SENAI</span></footer>
    </>
  );
}
