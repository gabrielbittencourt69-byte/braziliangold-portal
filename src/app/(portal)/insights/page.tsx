"use client";

import { Sparkles } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      title="Insights IA"
      phase={2}
      icon={Sparkles}
      intro="As métricas do Instagram e do Facebook, explicadas em linguagem simples."
      items={[
        "Alcance, impressões, engajamento, seguidores e cliques.",
        "Os posts que mais funcionaram, e por quê.",
        "Melhores dias e horários para publicar.",
        "Sugestões de próximos conteúdos com base nos resultados.",
        "Gerador de legendas: 3 opções no tom de voz da marca, com hashtags e CTA.",
      ]}
    />
  );
}
