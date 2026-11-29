import type { Metadata } from "next";
import { SessionProvider } from "./components/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "AutenticAI",
  description: "Projeto acadêmico do SENAI para investigar informações.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
