import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Referências literais: o Next embute as variáveis NEXT_PUBLIC_* no bundle do navegador.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sem as variáveis de ambiente o portal roda no modo demonstração (dados no navegador). */
export const supabaseEnabled = !!(url && key);

let instance: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseEnabled) throw new Error("Supabase não configurado");
  instance ??= createBrowserClient(url!, key!);
  return instance;
}
