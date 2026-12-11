"use client";

import { Palette } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      title="Marca"
      phase={2}
      icon={Palette}
      intro="O manual da marca sempre à mão, para consulta e download."
      items={[
        "Logos em todas as versões.",
        "Paleta de cores e fontes.",
        "Tom de voz, usado também pelo gerador de legendas.",
        "Regras de uso: o que pode e o que não pode.",
      ]}
    />
  );
}
