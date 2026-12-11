"use client";

import { FileText } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      title="Relatórios"
      phase={2}
      icon={FileText}
      intro="Um relatório mensal em PDF, com o visual da marca, gerado automaticamente."
      items={[
        "Entregas do mês comparadas ao contrato.",
        "Métricas e os melhores posts.",
        "Resumo escrito pela IA: o que funcionou e o que testar a seguir.",
        "Histórico de relatórios para baixar quando quiser.",
      ]}
    />
  );
}
