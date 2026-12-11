"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/kit";
import { markEntry } from "@/components/route-loader";

/** Destino do link mágico do Supabase: conclui o login e abre a tela pedida. */
export default function ConfirmPage() {
  const { confirmLink } = useStore();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const q = new URLSearchParams(window.location.search);
    const next = q.get("next");
    const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/inicio";
    confirmLink({ code: q.get("code"), tokenHash: q.get("token_hash"), type: q.get("type") })
      .then((ok) => {
        if (!ok) return setFailed(true);
        markEntry();
        router.replace(target);
      })
      .catch(() => setFailed(true));
  }, [confirmLink, router]);

  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      {failed ? (
        <div className="max-w-sm">
          <h1 className="title-md">Este link não vale mais</h1>
          <p className="mt-2 text-label-2">O link pode ter expirado ou já ter sido usado. Entre com e-mail e senha ou peça um novo link.</p>
          <Link href="/login" className="mt-6 inline-block">
            <Button variant="primary">Ir para o login</Button>
          </Link>
        </div>
      ) : (
        <p className="text-label-2">Entrando…</p>
      )}
    </div>
  );
}
