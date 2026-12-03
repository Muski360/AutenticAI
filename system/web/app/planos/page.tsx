import type { Metadata } from "next";
import { PlanCards, PlansHeader } from "../components/plans";
import styles from "../components/plans.module.css";

export const metadata: Metadata = { title: "Planos | AutenticAI" };

export default function PlansPage() {
  return (
    <>
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <PlansHeader />
      <main id="main-content" tabIndex={-1} className={`frame ${styles.page}`}>
        <div className={styles.intro}>
          <h1>Planos do AutenticAI</h1>
          <p>Compare o limite diário de verificações e os níveis de esforço.</p>
        </div>
        <PlanCards />
      </main>
    </>
  );
}
