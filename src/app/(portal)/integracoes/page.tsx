"use client";

import { PlugZap } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { AgencyOnly } from "@/components/shell";

export default function Page() {
  return (
    <AgencyOnly>
      <ComingSoon
        title="Integrações"
        phase={3}
        icon={PlugZap}
        intro="Conexão com a API oficial da Meta e envio real das notificações."
        items={[
          "Conectar Instagram e Facebook de cada cliente.",
          "Post aprovado vai para o agendamento e é publicado na data e hora definidas.",
          "Métricas importadas automaticamente para Insights e Relatórios.",
          "Tags de produto do Instagram Shopping a partir do catálogo.",
          "Envio de e-mail e WhatsApp com o link de acesso rápido.",
        ]}
      />
    </AgencyOnly>
  );
}
