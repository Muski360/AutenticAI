"use client";

import Link from "next/link";
import { Brand, Icon } from "./brand";
import { useSession } from "./session";
import styles from "./plans.module.css";

export const plusPrice = "R$ 20";

const plans = {
  gratuito: { name: "Gratuito", price: "R$ 0", checks: "3 verificações por dia", efforts: "Esforço Leve" },
  plus: { name: "Plus", price: plusPrice, checks: "Verificações ilimitadas", efforts: "Leve, Médio, Alto e Ultra" },
} as const;

export function PlansHeader({ checkout = false }: { checkout?: boolean }) {
  return (
    <header className="site-header">
      <div className={`frame header-inner ${styles.header}`}>
        <Link href="/" aria-label="Página inicial do AutenticAI"><Brand /></Link>
        <Link className="text-link" href={checkout ? "/planos" : "/analise"}>
          {checkout ? "Voltar aos planos" : "Nova análise"}
          {!checkout && <Icon name="right" />}
        </Link>
      </div>
    </header>
  );
}

export function PlanCards() {
  const { session, plan } = useSession();

  return (
    <>
      <div className={styles.cards}>
        {Object.entries(plans).map(([id, details]) => (
          <article className={styles.card} data-plan={id} key={id} aria-labelledby={`plan-${id}`}>
            <div className={styles.cardHeading}>
              <h3 id={`plan-${id}`}>{details.name}</h3>
              {plan?.plano === id && <span className={styles.current}>Plano atual</span>}
            </div>
            <p className={styles.price}><strong>{details.price}</strong>{id === "plus" && <span>/ mês</span>}</p>
            {plan?.plano !== "plus" && (
              id === "gratuito" ? (
                <Link className={`button ${styles.planAction}`} href="/analise">
                  {session ? "Ir para análise" : "Começar grátis"} <Icon name="right" />
                </Link>
              ) : plan?.checkout_demonstrativo === false ? (
                <p className={styles.unavailable}>Checkout indisponível neste ambiente</p>
              ) : (
                <Link className={`button dark ${styles.planAction}`} href={session ? "/planos/checkout" : "/planos/entrar"}>
                  Simular upgrade <Icon name="right" />
                </Link>
              )
            )}
            <ul className={styles.features}>
              {[details.checks, "Verificação de informações", "Indícios de conteúdo gerado por IA", details.efforts].map(feature => (
                <li key={feature}><Icon name="check" /> {feature}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      {session && plan === null && <p className="hero-note" role="status">Não foi possível consultar seu plano atual.</p>}
      <p className={styles.note}>Médio, Alto e Ultra são demonstrativos. Toda análise usa o esforço Leve.</p>
    </>
  );
}
