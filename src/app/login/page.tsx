"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useStore } from "@/lib/store";
import { markEntry } from "@/components/route-loader";
import { loginEmail, safeNext } from "@/lib/utils";

// Campos "sobre o cromo": texto branco, só a linha de baixo, sem caixa.
const fieldCls =
  "h-11 w-full border-0 border-b border-white/35 bg-transparent px-0 text-[15px] text-white outline-none transition-colors placeholder:text-white/45 focus:border-white";
const labelCls = "text-[10.5px] font-semibold tracking-[0.12em] text-white/70 uppercase";

const ease = [0.16, 1, 0.3, 1] as const;
/** true só no `npm run dev` deste computador; no build publicado é sempre false. */
const DEV = process.env.NODE_ENV === "development";

export default function LoginPage() {
  const { login, requestMagicLink, mode: dataMode } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<"senha" | "link">("senha");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // undefined = formulário; null = link enviado por e-mail; string = link do modo demonstração.
  const [sentLink, setSentLink] = useState<string | null | undefined>(undefined);

  const nextPath = () => {
    return safeNext(new URLSearchParams(window.location.search).get("next"));
  };
  const go = () => {
    markEntry();
    router.replace(nextPath());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "senha") {
        // Aceita e-mail ou nome de usuário (ex.: o administrador).
        if (await login(loginEmail(email), password)) go();
        else setError("Usuário, e-mail ou senha incorretos.");
      } else {
        const r = await requestMagicLink(email, nextPath());
        if (r.ok) setSentLink(r.demoHref ?? null);
        else setError("Não foi possível enviar o link. Confira o e-mail cadastrado pela agência.");
      }
    } finally {
      setBusy(false);
    }
  };

  const demo = async (who: "agency" | "client") => {
    const { DEMO_ACCOUNTS } = await import("@/lib/seed");
    if (await login(DEMO_ACCOUNTS[who].email, DEMO_ACCOUNTS[who].password)) go();
  };

  const switchMode = (v: "senha" | "link") => {
    setMode(v);
    setError("");
    setSentLink(undefined);
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#8b8885] text-white">
      <div aria-hidden className="chrome-bg -z-10" />

      {/* Faixa central escura: marca, chamadas e acesso, em três colunas como na referência. */}
      <main className="flex flex-1 items-center px-6 py-16 sm:px-12 lg:px-[6vw]">
        <div className="grid w-full gap-12 lg:grid-cols-3 lg:items-start lg:gap-8">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}>
            <p className="relative inline-block text-[clamp(44px,5.2vw,68px)] leading-[0.9] font-semibold tracking-[-0.035em]">
              The Frame.
              <sup className="absolute -top-1 -right-4 text-[11px] font-normal tracking-normal text-white/80">®</sup>
            </p>
            <p className="mt-2 text-[15px] font-semibold tracking-[0.01em] uppercase sm:text-[17px]">Social media sob medida</p>
          </motion.div>

          <motion.p
            className="hidden text-[15px] leading-[1.35] font-semibold uppercase sm:text-[17px] lg:block lg:pt-[calc(clamp(44px,5.2vw,68px)*0.9-1.1em)]"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease, delay: 0.08 }}
          >
            Calendário
            <br />
            Aprovações
          </motion.p>

          <motion.div
            className="w-full max-w-[340px] lg:pt-1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease, delay: 0.16 }}
          >
            <div className="flex gap-5" role="tablist" aria-label="Forma de acesso">
              {(
                [
                  ["senha", "Entrar"],
                  ["link", "Link de acesso"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={mode === v}
                  onClick={() => switchMode(v)}
                  className={`pb-1 text-[15px] font-semibold uppercase transition-colors sm:text-[17px] ${mode === v ? "text-white" : "text-white/45 hover:text-white/75"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {sentLink !== undefined ? (
              <div className="mt-6">
                <p className="text-[15px] font-medium">Link enviado para {email}</p>
                {sentLink ? (
                  <>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/70">
                      O link vale por 1 hora. No modo demonstração não há envio de e-mail, então abra o link por aqui:
                    </p>
                    <Link href={sentLink} className="mt-5 inline-flex h-11 items-center rounded-full bg-white px-6 text-[14px] font-semibold text-black transition-opacity hover:opacity-85">
                      Abrir link de acesso
                    </Link>
                  </>
                ) : (
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/70">Abra o e-mail neste aparelho e toque no link para entrar. Confira também a caixa de spam.</p>
                )}
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-5">
                <label className="block">
                  <span className={labelCls}>{mode === "senha" ? "E-mail ou usuário" : "E-mail"}</span>
                  {/* Na senha aceita também nome de usuário; no link precisa ser um e-mail de verdade. */}
                  <input
                    className={fieldCls}
                    type={mode === "senha" ? "text" : "email"}
                    autoComplete={mode === "senha" ? "username" : "email"}
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com.br"
                  />
                </label>
                {mode === "senha" && (
                  <label className="block">
                    <span className={labelCls}>Senha</span>
                    <input className={fieldCls} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                  </label>
                )}
                {error && (
                  <p className="text-[13.5px] text-[#ffb4ab]" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 inline-flex h-11 items-center rounded-full bg-white px-7 text-[14px] font-semibold text-black transition-opacity hover:opacity-85 disabled:opacity-60"
                >
                  {busy ? "Aguarde…" : mode === "senha" ? "Entrar" : "Enviar link"}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </main>

      {/* Rodapé sobre a parte clara do cromo. */}
      <footer className="flex flex-col items-center gap-3 px-6 pb-[calc(28px+env(safe-area-inset-bottom))] text-[#2a2826]">
        {/* Atalhos de demonstração: só no servidor de desenvolvimento deste computador, nunca no site publicado. */}
        {DEV && dataMode === "local" && (
          <div className="flex items-center gap-4 text-[12.5px] font-medium">
            <span className="text-[#2a2826]/60">Demonstração (só neste computador):</span>
            <button type="button" onClick={() => demo("agency")} className="underline-offset-4 hover:underline">
              Ver como agência
            </button>
            <button type="button" onClick={() => demo("client")} className="underline-offset-4 hover:underline">
              Ver como cliente
            </button>
          </div>
        )}
        {!DEV && dataMode === "local" && (
          <p className="text-[12.5px] font-medium text-[#2a2826]/60">The Frame em configuração: o acesso abre assim que a agência liberar.</p>
        )}
        <p className="text-[17px] sm:text-[19px]">Acesso restrito a clientes</p>
      </footer>
    </div>
  );
}
