"use client";

import { FileSignature } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { AgencyOnly } from "@/components/shell";

export default function Page() {
  return (
    <AgencyOnly>
      <ComingSoon
        title="Contratos"
        phase={2}
        icon={FileSignature}
        intro="O escopo mensal de cada cliente e o acompanhamento das entregas."
        items={[
          "Escopo por cliente, por exemplo 12 posts de feed, 8 stories e 4 reels.",
          "Entregue x contratado com barra de progresso, visível para a agência e o cliente.",
          "Alerta quando o escopo for excedido.",
        ]}
      />
    </AgencyOnly>
  );
}
