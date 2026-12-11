"use client";

import { Lightbulb } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      title="Ideias e Referências"
      phase={2}
      icon={Lightbulb}
      intro="Um espaço para sugerir pautas e guardar inspirações."
      items={[
        "Banco de ideias: sugira lançamentos, promoções e datas especiais.",
        "A agência transforma a ideia em card na Produção com um toque.",
        "Referências: salve links de posts e perfis, inclusive de concorrentes, com comentário.",
      ]}
    />
  );
}
