import Link from "next/link";
import { Brand, Icon } from "./components/brand";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      <header className="site-header">
        <div className={`frame ${styles.header}`}>
          <Link href="/" aria-label="AutenticAI, página inicial"><Brand /></Link>
        </div>
      </header>
      <main className={styles.main}>
        <p className={styles.code}><span className="sr-only">Erro </span>404</p>
        <div className={styles.message}>
          <h1>Página não <em>encontrada.</em></h1>
          <p>Confira se o endereço está correto.</p>
          <Link className={`button dark ${styles.home}`} href="/">
            Voltar à página inicial <Icon name="right" />
          </Link>
        </div>
      </main>
    </div>
  );
}
