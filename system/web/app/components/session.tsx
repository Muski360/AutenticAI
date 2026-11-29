"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const api = process.env.NEXT_PUBLIC_API_URL;
export const configured = Boolean(url && key && api);
export const oauthDestinationKey = "autenticai:oauth-destination";
export type WorkspacePath = "/analise" | "/historico";
let client: SupabaseClient | undefined;

const SessionContext = createContext<{
  session: Session | null | undefined;
  auth: SupabaseClient["auth"] | undefined;
  callbackError: string;
  clearCallbackError: () => void;
} | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>();
  const [callbackError, setCallbackError] = useState("");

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
      } else if (destination === "/analise" || destination === "/historico") {
        router.replace(destination);
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  return (
    <SessionContext value={{
      session,
      auth: session === undefined ? undefined : client?.auth,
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
