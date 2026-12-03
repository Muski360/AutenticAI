"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AccessForm } from "./access-form";
import { Brand, Icon } from "./brand";
import { api, configured, useSession } from "./session";

function profilePhoto(value: unknown) {
  if (typeof value !== "string" || !URL.canParse(value)) return;
  const photo = new URL(value);
  if (photo.protocol === "https:" && !photo.username && !photo.password) return photo.href;
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { session, auth, plan, callbackError, clearCallbackError } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failedPhoto, setFailedPhoto] = useState("");
  const destination = pathname === "/historico" ? "/historico" : "/analise";

  async function signOut() {
    if (!auth || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await auth.signOut({ scope: "local" });
      // A revogação no servidor pode falhar depois que a sessão local já foi encerrada.
      if (error) {
        const current = await auth.getSession();
        if (current.error || current.data.session) throw error;
      }
      router.replace("/");
    } catch {
      setError("Não foi possível sair. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (!session || !auth || !api) {
    return (
      <>
        <header className="site-header">
          <div className="frame header-inner">
            <Link href="/" aria-label="Página inicial do AutenticAI"><Brand /></Link>
          </div>
        </header>
        <main className="workspace-gate">
          <h1>{destination === "/historico" ? "Entre para acessar seu histórico" : "Entre para fazer uma análise"}</h1>
          {busy ? <p className="hero-note" role="status">Saindo…</p> : auth ? (
            <AccessForm auth={auth} callbackError={callbackError} clearCallbackError={clearCallbackError} destination={destination} />
          ) : (
            <p className="hero-note" role="status">{configured ? "Verificando sua sessão…" : "O acesso ainda não está disponível neste ambiente."}</p>
          )}
        </main>
      </>
    );
  }

  const { email, user_metadata: metadata } = session.user;
  const name = [metadata.full_name, metadata.name, email].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  )?.trim() ?? "Minha conta";
  const initials = name.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toLocaleUpperCase("pt-BR");
  const photo = profilePhoto(metadata.avatar_url) ?? profilePhoto(metadata.picture);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <header className="app-header">
        <Link href="/" aria-label="Página inicial do AutenticAI"><Brand /></Link>
      </header>
      <aside className="app-sidebar">
        <Link className="sidebar-brand" href="/" aria-label="Página inicial do AutenticAI"><Brand /></Link>
        <nav className="sidebar-nav" aria-label="Espaço de análise">
          <Link href="/analise" aria-current={destination === "/analise" ? "page" : undefined}><Icon name="plus" /> Nova análise</Link>
          <Link href="/historico" aria-current={destination === "/historico" ? "page" : undefined}><Icon name="clock" /> Histórico</Link>
          <Link href="/planos"><Icon name="effort" /> Planos</Link>
        </nav>
        <div className="sidebar-profile">
          <span className="sidebar-avatar" aria-hidden="true">
            {initials}
            {photo && photo !== failedPhoto && (
              <Image src={photo} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer"
                onError={() => setFailedPhoto(photo)} />
            )}
          </span>
          <div className="sidebar-account">
            <span className="sidebar-name" title={name}>{name}</span>
            {plan?.plano === "plus" && <span className="sidebar-plus">PLUS</span>}
          </div>
          <button className="sidebar-logout" type="button" aria-label={busy ? "Saindo…" : "Sair da conta"}
            title="Sair da conta" disabled={busy} onClick={signOut}>
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <main id="main-content" className="app-main" tabIndex={-1}>
        {error && <p className="feedback error" role="alert">{error}</p>}
        {children}
      </main>
    </div>
  );
}
