"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { requestAnalysis } from "../../../analysis-client.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const api = process.env.NEXT_PUBLIC_API_URL;
export const configured = Boolean(url && key && api);
export const oauthDestinationKey = "autenticai:oauth-destination";
const accessPaths = ["/analise", "/historico", "/planos/checkout"] as const;
export type AccessPath = typeof accessPaths[number];
export type Effort = "leve" | "medio" | "alto" | "ultra";
type AccountPlan = {
  plano: "gratuito" | "plus";
  limite_diario: number | null;
  esforcos: Effort[];
  checkout_demonstrativo: boolean;
  ativado_em: string | null;
  proxima_renovacao: string | null;
};
let client: SupabaseClient | undefined;

export function profileName(user: Session["user"]) {
  return [user.user_metadata.full_name, user.user_metadata.name]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0)?.trim() ?? "";
}

const SessionContext = createContext<{
  session: Session | null | undefined;
  auth: SupabaseClient["auth"] | undefined;
  plan: AccountPlan | null | undefined;
  confirmBeforeSending: boolean;
  activateDemoPlus: () => Promise<void>;
  callbackError: string;
  clearCallbackError: () => void;
} | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>();
  const [callbackError, setCallbackError] = useState("");
  const [planState, setPlanState] = useState<{ token: string; value: AccountPlan | null }>();
  const token = session?.access_token;
  const plan = planState?.token === token ? planState?.value : undefined;

  useEffect(() => {
    if (!url || !key || !api) return;
    const callback = new URL(window.location.href);
    const fragment = new URLSearchParams(callback.hash.slice(1));
    const onLanding = callback.pathname === "/";
    const returned = onLanding && callback.searchParams.has("code");
    const failed = onLanding && (callback.searchParams.has("error") || fragment.has("error"));
    client ??= createClient(url, key, { auth: { flowType: "pkce" } });
    const { data: { subscription } } = client.auth.onAuthStateChange((event, current) => {
      setSession(current);
      if (event !== "INITIAL_SESSION" || (!returned && !failed)) return;

      const destination = sessionStorage.getItem(oauthDestinationKey);
      sessionStorage.removeItem(oauthDestinationKey);
      if (failed || !current) {
        setCallbackError("Não foi possível concluir o acesso. Tente entrar novamente.");
        window.history.replaceState(null, "", callback.pathname);
      } else {
        const path = accessPaths.find(path => path === destination);
        if (path) router.replace(path);
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!token || !api) return;
    const controller = new AbortController();
    const { signal } = controller;
    function store(value: AccountPlan | null) {
      if (!signal.aborted && token) setPlanState(previous => previous?.token === token ? previous : { token, value });
    }
    void requestAnalysis<AccountPlan>(api, token, "/conta/plano", { signal }).then(store, () => store(null));
    return () => controller.abort();
  }, [token]);

  async function activateDemoPlus() {
    if (!api || !token) throw new Error("Entre com sua conta para continuar.");
    const value = await requestAnalysis<AccountPlan>(api, token, "/conta/plano/plus-demonstrativo", { method: "POST" });
    setPlanState({ token, value });
  }

  return (
    <SessionContext value={{
      session,
      auth: session === undefined ? undefined : client?.auth,
      plan,
      confirmBeforeSending: session?.user.user_metadata.confirmar_antes_de_enviar !== false,
      activateDemoPlus,
      callbackError,
      clearCallbackError: () => setCallbackError(""),
    }}>
      {children}
    </SessionContext>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("SessionProvider ausente.");
  return context;
}
