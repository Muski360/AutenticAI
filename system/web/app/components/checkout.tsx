"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AccessForm } from "./access-form";
import { Icon } from "./brand";
import { PlansHeader, plusPrice } from "./plans";
import { configured, useSession } from "./session";
import styles from "./plans.module.css";

export function Checkout() {
  const { session, auth, plan, activateDemoPlus, callbackError, clearCallbackError } = useSession();
  const router = useRouter();
  const [pix, setPix] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canActivate = session && plan?.plano === "gratuito" && plan.checkout_demonstrativo;

  async function activate() {
    if (!pix || !canActivate || busy) return;
    setBusy(true);
    setError("");
    try {
      await activateDemoPlus();
      router.replace("/analise");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível ativar o Plus.");
      setBusy(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <PlansHeader checkout />
      <main className={`frame ${styles.page}`} id="main-content" tabIndex={-1}>
        <div className={styles.intro}>
          <h1>Checkout demonstrativo</h1>
          <p>A simulação ativa o Plus na sua conta sem cobrança ou coleta de dados financeiros.</p>
        </div>
        <div className={styles.checkout}>
          <section className={styles.payment} aria-labelledby="payment-title">
            <h2 id="payment-title">Forma de pagamento</h2>
            <div className={styles.methods}>
              <button type="button" disabled>Apple Pay</button>
              <button type="button" disabled>Google Pay</button>
              <button type="button" aria-expanded={pix} aria-controls="pix-details" onClick={() => setPix(true)}>
                <Icon name="scan" /> PIX
              </button>
              <button type="button" disabled>Cartão de crédito</button>
            </div>
            <div id="pix-details" hidden={!pix}>
              {pix && (
                <>
                  <figure className={styles.pix}>
                    <Image src="/brand/pix-demonstrativo.png" width={136} height={136} unoptimized alt="QR Code PIX ilustrativo, sem valor de pagamento" />
                    <figcaption>
                      <strong>PIX demonstrativo · {plusPrice}</strong>
                      <p>Use a câmera do celular para ler o QR Code ilustrativo.</p>
                      <p>Seu pagamento pode ser processado em até 24h (mensagem simulada).</p>
                    </figcaption>
                  </figure>
                  {session === null && auth && (
                    <section className={styles.checkoutAccess} aria-labelledby="checkout-access-title">
                      <h3 id="checkout-access-title">Entre para continuar</h3>
                      <AccessForm auth={auth} callbackError={callbackError} clearCallbackError={clearCallbackError} destination="/planos/checkout" />
                    </section>
                  )}
                  {!configured && <p className="hero-note">O acesso ainda não está disponível neste ambiente.</p>}
                  {configured && session === undefined && <p className="hero-note" role="status">Verificando sua sessão…</p>}
                  {session && plan === undefined && <p className="hero-note" role="status">Consultando seu plano…</p>}
                  {session && plan === null && <p className="hero-note" role="alert">Não foi possível consultar seu plano. Recarregue a página para tentar novamente.</p>}
                  {plan?.plano === "gratuito" && !plan.checkout_demonstrativo && (
                    <p className="hero-note" role="status">O checkout demonstrativo está desativado neste ambiente.</p>
                  )}
                  {error && <p className="feedback error" role="alert">{error}</p>}
                  {plan?.plano === "plus" && !busy ? (
                    <>
                      <p className="hero-note">O Plus já está ativo na sua conta.</p>
                      <Link className={`button dark ${styles.planAction}`} href="/analise">Ir para análise <Icon name="right" /></Link>
                    </>
                  ) : (
                    <button type="button" className="button dark" disabled={!canActivate || busy} onClick={() => void activate()}>
                      {busy ? "Ativando…" : "Continuar"} <Icon name="right" />
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
          <aside className={styles.summary} aria-labelledby="summary-title">
            <h2 id="summary-title">Resumo do plano</h2>
            <p className={styles.summaryPlan}>AutenticAI Plus</p>
            <p className={styles.price}><strong>{plusPrice}</strong><span>/ mês</span></p>
            <div><span>Total a pagar</span><strong>R$ 0,00</strong></div>
          </aside>
        </div>
      </main>
    </>
  );
}
