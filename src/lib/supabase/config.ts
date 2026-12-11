/*
 * Projeto Supabase do The Frame. Endereço e chave "publishable" são públicos por natureza
 * (vão para o navegador de qualquer visitante); quem protege os dados são as regras do banco.
 * No site publicado valem estes valores; no `npm run dev` só ligam se estiverem no .env.local,
 * para a demonstração local continuar funcionando.
 */
const PROD = process.env.NODE_ENV === "production";
const DEFAULT_URL = "https://mrxcqmuhzehjzbuklbws.supabase.co";
const DEFAULT_KEY = "sb_publishable_kgxbGx1KEl375xiX4yOnyg_mUke-b--";

// Referências literais: o Next embute as variáveis NEXT_PUBLIC_* no bundle do navegador.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || (PROD ? DEFAULT_URL : "");
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || (PROD ? DEFAULT_KEY : "");
