import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meu sistema | NoClipCode",
  description: "Veja sistema operacional, navegador, hardware disponível, tela, IP público e região aproximada.",
  alternates: { canonical: "/meu-sistema" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
