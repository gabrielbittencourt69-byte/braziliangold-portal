/**
 * Gera imagens de exemplo (SVG em data URL) para a demonstração:
 * peças de joia em ouro e molduras com área transparente.
 * Em produção, estas imagens são substituídas pelos arquivos reais enviados.
 */

export type ArtBg = "noir" | "creme" | "verde" | "vinho" | "rosa" | "areia";
export type ArtPiece = "anel" | "colar" | "brinco" | "pulseira" | "pingente" | "argola";

const BG: Record<ArtBg, { a: string; b: string; ink: string; sub: string }> = {
  noir: { a: "#2a2623", b: "#0d0c0b", ink: "#f3e6c4", sub: "#b9a988" },
  creme: { a: "#fbf6ec", b: "#e8dcc6", ink: "#3b2f1d", sub: "#7d6b4e" },
  verde: { a: "#1f4a3a", b: "#0b2219", ink: "#f1e2b6", sub: "#a8b9a6" },
  vinho: { a: "#5b1a25", b: "#2a0a10", ink: "#f4dfb0", sub: "#d0a6a6" },
  rosa: { a: "#f7e4e1", b: "#e3bfba", ink: "#4a2a26", sub: "#8b5f58" },
  areia: { a: "#efe6d8", b: "#cdbb9d", ink: "#3a2e1f", sub: "#6f5d43" },
};

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function svgUrl(svg: string) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const GOLD = `
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#7a5a1e"/>
  <stop offset=".28" stop-color="#e9c77b"/>
  <stop offset=".5" stop-color="#b8892f"/>
  <stop offset=".72" stop-color="#f6e2a8"/>
  <stop offset="1" stop-color="#8c6a2a"/>
</linearGradient>
<linearGradient id="g2" x1="1" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#f8e7b4"/>
  <stop offset=".5" stop-color="#a77b2c"/>
  <stop offset="1" stop-color="#e2bd6c"/>
</linearGradient>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>`;

function piece(kind: ArtPiece, cx: number, cy: number, s: number, rot: number) {
  const t = `translate(${cx} ${cy}) rotate(${rot}) scale(${s})`;
  const shadow = `<ellipse cx="0" cy="250" rx="260" ry="34" fill="#000" opacity=".28" filter="url(#soft)"/>`;
  switch (kind) {
    case "anel":
      return `<g transform="${t}">${shadow}
        <ellipse cx="0" cy="60" rx="210" ry="96" fill="none" stroke="url(#g)" stroke-width="40"/>
        <ellipse cx="0" cy="60" rx="210" ry="96" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4" transform="translate(0 -12)"/>
        <path d="M-58 -36 L0 -120 L58 -36 L0 -6 Z" fill="#f4f7fb"/>
        <path d="M-58 -36 L0 -120 L0 -6 Z" fill="#d9e1ea"/>
        <path d="M0 -120 L58 -36 L22 -40 Z" fill="#ffffff"/>
        <path d="M-40 -24 L40 -24 L0 4 Z" fill="url(#g2)"/>
      </g>`;
    case "colar": {
      let links = "";
      for (let i = 0; i <= 34; i++) {
        const u = i / 34;
        const x = -300 + 600 * u;
        const y = -260 + 420 * (1 - Math.pow(2 * u - 1, 2));
        links += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="11" ry="7" fill="none" stroke="url(#g)" stroke-width="5" transform="rotate(${(u * 120 - 60).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      }
      return `<g transform="${t}">${shadow}${links}
        <path d="M0 175 C-70 120 -95 210 0 290 C95 210 70 120 0 175 Z" fill="url(#g)"/>
        <path d="M0 190 C-40 160 -55 215 0 262" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5"/>
      </g>`;
    }
    case "brinco":
      return `<g transform="${t}">${shadow}
        ${[-120, 120]
          .map(
            (x) => `<circle cx="${x}" cy="-170" r="20" fill="none" stroke="url(#g)" stroke-width="10"/>
          <line x1="${x}" y1="-150" x2="${x}" y2="-70" stroke="url(#g)" stroke-width="8"/>
          <path d="M${x} -70 C${x - 80} 30 ${x - 70} 150 ${x} 170 C${x + 70} 150 ${x + 80} 30 ${x} -70 Z" fill="url(#g)"/>
          <path d="M${x - 20} 0 C${x - 36} 60 ${x - 30} 110 ${x} 140" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="7"/>`
          )
          .join("")}
      </g>`;
    case "pulseira":
      return `<g transform="${t}">${shadow}
        <ellipse cx="0" cy="40" rx="300" ry="150" fill="none" stroke="url(#g)" stroke-width="44"/>
        <ellipse cx="0" cy="40" rx="300" ry="150" fill="none" stroke="#5d4314" stroke-opacity=".35" stroke-width="44" stroke-dasharray="6 38"/>
        <ellipse cx="0" cy="28" rx="300" ry="150" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="5"/>
      </g>`;
    case "pingente":
      return `<g transform="${t}">${shadow}
        <path d="M-260 -300 Q0 -40 0 -40 Q0 -40 260 -300" fill="none" stroke="url(#g)" stroke-width="6" stroke-dasharray="10 6"/>
        <circle cx="0" cy="-26" r="16" fill="none" stroke="url(#g)" stroke-width="8"/>
        <path d="M0 40 C-30 -10 -130 -10 -130 80 C-130 160 -40 200 0 250 C40 200 130 160 130 80 C130 -10 30 -10 0 40 Z" fill="url(#g)"/>
        <path d="M-90 60 C-90 20 -50 10 -30 30" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="8"/>
      </g>`;
    case "argola":
      return `<g transform="${t}">${shadow}
        <circle cx="-110" cy="20" r="150" fill="none" stroke="url(#g)" stroke-width="30"/>
        <circle cx="130" cy="40" r="150" fill="none" stroke="url(#g2)" stroke-width="30"/>
        <circle cx="-110" cy="10" r="150" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="4"/>
      </g>`;
  }
}

export interface ArtOptions {
  w?: number;
  h?: number;
  bg: ArtBg;
  piece: ArtPiece;
  headline?: string;
  sub?: string;
  rot?: number;
  align?: "top" | "bottom";
}

export function jewelArt(o: ArtOptions) {
  const w = o.w ?? 1080;
  const h = o.h ?? 1350;
  const c = BG[o.bg];
  const s = Math.min(w, h) / 1080;
  const tall = h / w > 1.5;
  const cy = o.headline ? (o.align === "top" ? h * 0.6 : h * 0.42) : h * 0.48;
  const headY = o.align === "top" ? h * (tall ? 0.16 : 0.13) : h * (tall ? 0.8 : 0.82);
  const text = o.headline
    ? `<text x="${w * 0.08}" y="${headY}" font-family="Georgia, 'Times New Roman', serif" font-size="${78 * s}" fill="${c.ink}" letter-spacing="-1">${esc(o.headline)}</text>
       ${o.sub ? `<text x="${w * 0.08}" y="${headY + 62 * s}" font-family="-apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="${30 * s}" fill="${c.sub}">${esc(o.sub)}</text>` : ""}`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${GOLD}
    <radialGradient id="bg" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  ${piece(o.piece, w / 2, cy, s * (tall ? 1.05 : 0.95), o.rot ?? 0)}
  ${text}
</svg>`;
  return svgUrl(svg);
}

export function logoSvg(text: string, color = "#b8892f", sub = "18K") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160" viewBox="0 0 640 160">
  <text x="320" y="92" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="68" fill="${color}" letter-spacing="2">${esc(text)}</text>
  <text x="320" y="138" text-anchor="middle" font-family="-apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="24" fill="${color}" letter-spacing="10">${esc(sub)}</text>
</svg>`;
  return svgUrl(svg);
}

export type FrameStyle = "natal" | "maes" | "lancamento" | "classica";

/** Moldura com o centro transparente, no tamanho exato do formato. */
export function frameArt(style: FrameStyle, w: number, h: number) {
  const s = Math.min(w, h) / 1080;
  const sparkle = (x: number, y: number, r: number) =>
    `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="url(#g)"/>`;
  let body = "";
  if (style === "natal") {
    const band = h * 0.17;
    body = `
      <rect x="${28 * s}" y="${28 * s}" width="${w - 56 * s}" height="${h - 56 * s}" rx="${10 * s}" fill="none" stroke="url(#g)" stroke-width="${4 * s}"/>
      <rect x="0" y="${h - band}" width="${w}" height="${band}" fill="#0f3326"/>
      <rect x="0" y="${h - band}" width="${w}" height="${3 * s}" fill="url(#g)"/>
      <text x="${w / 2}" y="${h - band / 2 + 6 * s}" text-anchor="middle" font-family="Georgia, serif" font-size="${70 * s}" fill="#f1dfae">Feliz Natal</text>
      <text x="${w / 2}" y="${h - band / 2 + 58 * s}" text-anchor="middle" font-family="-apple-system, Arial, sans-serif" font-size="${24 * s}" fill="#b9c8b4" letter-spacing="${6 * s}">Brazilian Gold 18K</text>
      ${sparkle(110 * s, 120 * s, 26 * s)}${sparkle(170 * s, 80 * s, 14 * s)}${sparkle(w - 120 * s, 110 * s, 22 * s)}${sparkle(w - 180 * s, 170 * s, 12 * s)}`;
  } else if (style === "maes") {
    const m = 44 * s;
    body = `
      <path fill-rule="evenodd" fill="#f3dcd7" d="M0 0H${w}V${h}H0Z M${m} ${m + 24 * s} a${40 * s} ${40 * s} 0 0 1 ${40 * s} -${40 * s} H${w - m - 40 * s} a${40 * s} ${40 * s} 0 0 1 ${40 * s} ${40 * s} V${h - 190 * s} a${40 * s} ${40 * s} 0 0 1 -${40 * s} ${40 * s} H${m + 40 * s} a${40 * s} ${40 * s} 0 0 1 -${40 * s} -${40 * s} Z"/>
      <text x="${w / 2}" y="${h - 88 * s}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="${54 * s}" fill="#6b3b35">Para quem brilha todos os dias</text>
      <text x="${w / 2}" y="${h - 44 * s}" text-anchor="middle" font-family="-apple-system, Arial, sans-serif" font-size="${22 * s}" fill="#9a6b63" letter-spacing="${5 * s}">Brazilian Gold 18K</text>`;
  } else if (style === "lancamento") {
    body = `
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></linearGradient>
      <rect x="0" y="${h * 0.62}" width="${w}" height="${h * 0.38}" fill="url(#fade)"/>
      <rect x="${72 * s}" y="${h - 214 * s}" width="${120 * s}" height="${3 * s}" fill="url(#g)"/>
      <text x="${72 * s}" y="${h - 140 * s}" font-family="Georgia, serif" font-size="${72 * s}" fill="#fff">Coleção Aurora</text>
      <text x="${72 * s}" y="${h - 90 * s}" font-family="-apple-system, Arial, sans-serif" font-size="${26 * s}" fill="#e9d9b5">Lançamento em ouro 18K</text>`;
  } else {
    body = `
      <rect x="${36 * s}" y="${36 * s}" width="${w - 72 * s}" height="${h - 72 * s}" fill="none" stroke="url(#g)" stroke-width="${3 * s}"/>
      <rect x="${w / 2 - 190 * s}" y="${h - 110 * s}" width="${380 * s}" height="${80 * s}" fill="#fff" fill-opacity=".92"/>
      <text x="${w / 2}" y="${h - 60 * s}" text-anchor="middle" font-family="Georgia, serif" font-size="${34 * s}" fill="#8a6624" letter-spacing="${2 * s}">Brazilian Gold</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${GOLD}</defs>${body}</svg>`;
  return svgUrl(svg);
}
