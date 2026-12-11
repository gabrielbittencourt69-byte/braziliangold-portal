"use client";

import { useState } from "react";
import { PageHeader, Segmented } from "@/components/kit";
import { MaterialsTab } from "@/components/materials";
import { ProductsTab } from "@/components/products";

export default function CatalogoPage() {
  const [tab, setTab] = useState<"materiais" | "produtos">("materiais");
  return (
    <>
      <PageHeader title="Catálogo" subtitle={tab === "materiais" ? "Fotos, vídeos e links da marca para a agência usar." : "Peças da marca, prontas para vincular aos posts."} />
      <Segmented
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: "materiais", label: "Materiais" },
          { value: "produtos", label: "Produtos" },
        ]}
      />
      {tab === "materiais" ? <MaterialsTab /> : <ProductsTab />}
    </>
  );
}
