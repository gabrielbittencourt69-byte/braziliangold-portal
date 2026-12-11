import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY as key, SUPABASE_URL as url } from "./config";

/** Sem Supabase o portal roda no modo demonstração (dados no navegador, só no computador local). */
export const supabaseEnabled = !!(url && key);

let instance: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseEnabled) throw new Error("Supabase não configurado");
  instance ??= createBrowserClient(url, key);
  return instance;
}
