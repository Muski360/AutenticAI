"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { AccessForm } from "./access-form";
import { Brand, Icon } from "./brand";
import { api, configured, profileName, useSession } from "./session";
import { Settings } from "./settings";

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  const account = useRef<HTMLElement>(null);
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
  const name = profileName(session.user) || email || "Minha conta";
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
        <details className="sidebar-profile" ref={menu} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }} onKeyDown={event => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            account.current?.focus();
          }
        }}>
          <summary ref={account} aria-label={`Menu da conta de ${name}`}>
            <span className="sidebar-avatar" aria-hidden="true">
              {initials}
              {photo && photo !== failedPhoto && (
                <Image src={photo} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer"
                  onError={() => setFailedPhoto(photo)} />
              )}
            </span>
            <span className="sidebar-account">
              <span className="sidebar-name" title={name}>{name}</span>
              {plan?.plano === "plus" && <span className="sidebar-plus">PLUS</span>}
            </span>
            <Icon name="down" />
          </summary>
          <div className="sidebar-account-menu">
            <button type="button" onClick={() => {
              if (menu.current) menu.current.open = false;
              setSettingsOpen(true);
            }}><Icon name="settings" /> Configurações</button>
            <button type="button" disabled={busy} onClick={signOut}>
              <Icon name="logout" /> {busy ? "Saindo…" : "Sair da conta"}
            </button>
          </div>
        </details>
      </aside>
      <main id="main-content" className="app-main" tabIndex={-1}>
        {error && <p className="feedback error" role="alert">{error}</p>}
        {children}
      </main>
      {settingsOpen && <Settings key={session.user.id} onClose={() => {
        setSettingsOpen(false);
        account.current?.focus();
      }} />}
    </div>
  );
}
