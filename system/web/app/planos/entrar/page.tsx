import type { Metadata } from "next";
import { CheckoutLogin } from "../../components/checkout";

export const metadata: Metadata = { title: "Entrar para continuar | AutenticAI" };

export default function CheckoutLoginPage() {
  return <CheckoutLogin />;
}
