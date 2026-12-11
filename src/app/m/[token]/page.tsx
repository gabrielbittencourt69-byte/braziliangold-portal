"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useNow, useStore } from "@/lib/store";
import { Button } from "@/components/kit";

/** Link mágico: entra sem senha e abre direto a peça indicada. */
export default function MagicLinkPage() {
  const { token } = useParams<{ token: string }>();
  const { db, loginWithToken } = useStore();
  const router = useRouter();
  const now = useNow();
  const done = useRef(false);
  const link = db.magicLinks.find((m) => m.token === token);
  const valid = !!link && new Date(link.expiresAt).getTime() > now;

  useEffect(() => {
    if (!valid || done.current) return;
    done.current = true;
    const href = loginWithToken(token);
    if (href) router.replace(href);
  }, [valid, token, loginWithToken, router]);

  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      {valid ? (
        <p className="text-label-2">Abrindo…</p>
      ) : (
        <div className="max-w-sm">
          <h1 className="title-md">Este link expirou</h1>
          <p className="mt-2 text-label-2">Links de acesso rápido valem por 72 horas. Entre com e-mail e senha ou peça um novo link.</p>
          <Link href="/login" className="mt-6 inline-block">
            <Button variant="primary">Ir para o login</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
