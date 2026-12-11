import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { CursorRing } from "@/components/cursor-ring";
import { Toaster } from "@/components/ui/sonner";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

// Grotesca neutra e discreta: a hierarquia vem de dois pesos (regular e medium), não de cor.
const grotesk = Hanken_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], weight: ["300", "400", "500", "600"] });
export const metadata: Metadata = {
  title: "Portal de Social Media",
  description: "Calendário, aprovações, criativos e materiais em um só lugar.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${grotesk.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full">
        {/* Escuro por padrão, como uma sala de cinema; quem escolheu outro tema mantém a escolha. */}
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <StoreProvider>{children}</StoreProvider>
          <Toaster position="top-center" />
        </ThemeProvider>
        <CursorRing />
      </body>
    </html>
  );
}
