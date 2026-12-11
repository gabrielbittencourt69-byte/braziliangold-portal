"use client";

import { useState } from "react";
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

/** Login único para todos: usuário e senha criados pela agência na tela Acessos. */
export default function LoginPage() {
  const { login, mode: dataMode } = useStore();
  const router = useRouter();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const go = () => {
    markEntry();
    // Admin começa na Visão geral; cliente é levado de lá para o próprio Início.
    router.replace(safeNext(new URLSearchParams(window.location.search).get("next"), "/geral"));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (await login(loginEmail(user), password)) go();
      else setError("Usuário ou senha incorretos.");
    } finally {
      setBusy(false);
    }
  };

  const demo = async (who: "agency" | "client") => {
    const { DEMO_ACCOUNTS } = await import("@/lib/seed");
    if (await login(DEMO_ACCOUNTS[who].email, DEMO_ACCOUNTS[who].password)) go();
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
            <p className="pb-1 text-[15px] font-semibold uppercase sm:text-[17px]">Entrar</p>

            <form onSubmit={submit} className="mt-6 space-y-5">
              <label className="block">
                <span className={labelCls}>Usuário</span>
                <input
                  className={fieldCls}
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  placeholder="seu usuário"
                />
              </label>
              <label className="block">
                <span className={labelCls}>Senha</span>
                <input className={fieldCls} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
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
                {busy ? "Aguarde…" : "Entrar"}
              </button>
              <p className="text-[12.5px] text-white/55">Esqueceu a senha? Fale com a agência.</p>
            </form>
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
