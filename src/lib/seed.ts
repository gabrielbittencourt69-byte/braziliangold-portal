import { ROTEIROS_2027 } from "./roteiros-2027";
import { frameArt, jewelArt, type ArtBg, type ArtPiece, type FrameStyle } from "./art";
import { DAY, HOUR, addDays, startOfDay, ymd } from "./dates";
import type {
  AuditEntry,
  CatalogItem,
  Comment,
  Db,
  Format,
  Frame,
  FrameFormat,
  KanbanColumn,
  Network,
  PartStatus,
  Post,
  PostStatus,
  Product,
} from "./types";

export const DB_VERSION = 16;

/**
 * Contas de demonstração (somente para o protótipo local).
 * Agência:  admin@agencia.com.br / admin123
 * Cliente:  cliente@braziliangold.com.br / cliente123
 * Cliente 2: cliente@casaoliva.com.br / oliva123
 */
export const DEMO_ACCOUNTS = {
  agency: { email: "admin@agencia.com.br", password: "admin123" },
  client: { email: "cliente@braziliangold.com.br", password: "cliente123" },
};

const BG = "cl-bg";

/** Artes reais da Brazilian Gold (public/clients/brazilian-gold/a/NN.webp). */
const A = (n: number) => `/clients/brazilian-gold/a/${String(n).padStart(2, "0")}.webp`;
// 05 pingente cruz · 06 cruz "Jesus" · 07 anel coração · 08 anel infinito · 09 anel pomba
// 10 anel "Dezembro" · 11 brinco gota · 12 brinco auto-presente · 13 brinco (modelo) · 14 brinco (produto)
// 15 brinco cruz (modelo) · 16 brinco cruz (produto) · 17 terço · 18 colar "Magia Natalina" · 19 anel safira
// 20 anel "O Natal está chegando" · 21 anel elos · 22 anel prego · 23 piercing · 24 colar ferradura
const OLIVA = "cl-oliva";

function at(dayOffset: number, hour: number, minute = 0) {
  const d = addDays(startOfDay(new Date()), dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function inHours(h: number) {
  return new Date(Date.now() + h * HOUR).toISOString();
}

function nextMothersDayOffset() {
  const now = new Date();
  let year = now.getFullYear();
  const md = (y: number) => {
    const first = new Date(y, 4, 1);
    return new Date(y, 4, 1 + ((7 - first.getDay()) % 7) + 7);
  };
  if (md(year).getTime() < now.getTime()) year += 1;
  return Math.round((md(year).getTime() - startOfDay(now).getTime()) / DAY);
}

interface Spec {
  id: string;
  clientId?: string;
  title: string;
  network?: Network;
  format: Format;
  date: string;
  status: PostStatus;
  column: KanbanColumn;
  campaignId?: string;
  productIds?: string[];
  assigneeId?: string;
  deadline?: string;
  art?: PartStatus;
  caption?: PartStatus;
  look?: { bg: ArtBg; piece: ArtPiece; headline?: string; sub?: string }[];
  /** Artes prontas; quando presentes, substituem as geradas. */
  photos?: string[];
  captions: string[];
  comments?: Comment[];
  audit?: AuditEntry[];
}

function makePost(s: Spec): Post {
  const tall = s.format === "reels" || s.format === "stories";
  const h = tall ? 1920 : 1350;
  const versions = s.captions.map((caption, i) => {
    const looks = s.format === "carrossel" ? (s.look ?? []) : (s.look ?? []).slice(0, 1);
    const photos = s.photos && (s.format === "carrossel" ? s.photos : s.photos.slice(0, 1));
    return {
      n: i + 1,
      images: photos ?? looks.map((l, j) =>
        jewelArt({
          ...l,
          w: 1080,
          h,
          rot: (i * 7 + j * 11) % 18 - 9,
          headline: j === 0 ? l.headline : undefined,
          align: tall ? "top" : "bottom",
        })
      ),
      caption,
      createdAt: new Date(Date.now() - (s.captions.length - i) * 2 * DAY).toISOString(),
      createdBy: s.assigneeId ?? "u-marina",
      note: i > 0 ? "Ajustes aplicados conforme comentários." : undefined,
    };
  });
  const approved = ["aprovado", "agendado", "publicado"].includes(s.status);
  return {
    id: s.id,
    clientId: s.clientId ?? BG,
    title: s.title,
    network: s.network ?? "instagram",
    format: s.format,
    date: s.date,
    status: s.status,
    column: s.column,
    campaignId: s.campaignId,
    productIds: s.productIds ?? [],
    assigneeId: s.assigneeId ?? "u-marina",
    deadline: s.deadline,
    versions,
    art: s.art ?? (approved ? "aprovado" : "pendente"),
    caption: s.caption ?? (approved ? "aprovado" : "pendente"),
    comments: s.comments ?? [],
    audit:
      s.audit ??
      [
        {
          id: s.id + "-a1",
          userId: s.assigneeId ?? "u-marina",
          action: "enviou_versao" as const,
          version: versions.length,
          at: versions[versions.length - 1].createdAt,
          via: "portal" as const,
        },
        ...(approved
          ? [
              { id: s.id + "-a2", userId: "u-juliana", action: "aprovou_arte" as const, version: versions.length, at: new Date(Date.now() - DAY).toISOString(), via: "portal" as const },
              { id: s.id + "-a3", userId: "u-juliana", action: "aprovou_legenda" as const, version: versions.length, at: new Date(Date.now() - DAY).toISOString(), via: "link" as const },
            ]
          : []),
      ],
  };
}

const PRODUCTS: Omit<Product, "photos">[] = [
  { id: "pr-1", clientId: BG, name: "Anel Solitário Aurora", sku: "BG-AN-0101", collection: "Aurora", material: "Ouro amarelo 18K e diamante 0,15 ct", price: 3890, storeUrl: "https://braziliangold.com.br/anel-solitario-aurora" },
  { id: "pr-2", clientId: BG, name: "Colar Riviera Dourada", sku: "BG-CO-0207", collection: "Clássicos", material: "Ouro amarelo 18K", price: 5240, storeUrl: "https://braziliangold.com.br/colar-riviera-dourada" },
  { id: "pr-3", clientId: BG, name: "Brinco Gota de Luz", sku: "BG-BR-0312", collection: "Aurora", material: "Ouro amarelo 18K", price: 2150, storeUrl: "https://braziliangold.com.br/brinco-gota-de-luz" },
  { id: "pr-4", clientId: BG, name: "Pulseira Elos Clássicos", sku: "BG-PU-0405", collection: "Clássicos", material: "Ouro amarelo 18K", price: 4380, storeUrl: "https://braziliangold.com.br/pulseira-elos-classicos" },
  { id: "pr-5", clientId: BG, name: "Pingente Coração Mãe", sku: "BG-PI-0520", collection: "Afeto", material: "Ouro amarelo 18K", price: 1690, storeUrl: "https://braziliangold.com.br/pingente-coracao-mae" },
  { id: "pr-6", clientId: BG, name: "Aliança Eterna", sku: "BG-AL-0611", collection: "Clássicos", material: "Ouro amarelo 18K, 4 mm", price: 2790, storeUrl: "https://braziliangold.com.br/alianca-eterna" },
  { id: "pr-7", clientId: BG, name: "Choker Veneziana", sku: "BG-CH-0718", collection: "Réveillon", material: "Ouro amarelo 18K", price: 3320, storeUrl: "https://braziliangold.com.br/choker-veneziana" },
  { id: "pr-8", clientId: BG, name: "Argola Lisa Média", sku: "BG-AR-0803", collection: "Essenciais", material: "Ouro amarelo 18K", price: 1290, storeUrl: "https://braziliangold.com.br/argola-lisa-media" },
];

const PRODUCT_LOOK: Record<string, [ArtPiece, ArtBg]> = {
  "pr-1": ["anel", "creme"],
  "pr-2": ["colar", "noir"],
  "pr-3": ["brinco", "areia"],
  "pr-4": ["pulseira", "creme"],
  "pr-5": ["pingente", "rosa"],
  "pr-6": ["anel", "noir"],
  "pr-7": ["colar", "vinho"],
  "pr-8": ["argola", "areia"],
};

const PRODUCT_ARTS: Record<string, number[]> = {
  "pr-1": [19, 9],
  "pr-2": [18, 17],
  "pr-3": [11, 14],
  "pr-4": [21, 8],
  "pr-5": [7, 5],
  "pr-6": [20, 10],
  "pr-7": [24, 6],
  "pr-8": [13, 12],
};

export function buildSeed(): Db {
  const md = nextMothersDayOffset();

  const posts: Post[] = [
    makePost({
      id: "p1",
      title: "Natal: a joia que fica",
      format: "carrossel",
      date: at(3, 19),
      status: "aguardando",
      column: "aprovacao",
      campaignId: "cmp-natal",
      productIds: ["pr-1", "pr-2"],
      deadline: inHours(20),
      photos: [A(7), A(21), A(18)],
      captions: [
        "Neste Natal, presenteie com algo que atravessa gerações. Anel Solitário Aurora e Colar Riviera em ouro 18K. ✨\n\n#braziliangold #ouro18k #natal",
        "Tem presente que vira lembrança. Tem presente que vira herança. 🎄\n\nAnel Solitário Aurora e Colar Riviera Dourada, em ouro 18K, com embalagem especial de Natal.\n\nToque na sacolinha para ver os detalhes.\n\n#braziliangold #ouro18k #presentedenatal",
      ],
      comments: [
        {
          id: "c1",
          userId: "u-juliana",
          part: "arte",
          text: "O brilho do anel ficou estourado nesta foto. Dá para suavizar?",
          version: 1,
          pin: { x: 0.52, y: 0.36, slide: 0 },
          createdAt: new Date(Date.now() - 3 * DAY).toISOString(),
          resolved: true,
        },
        {
          id: "c2",
          userId: "u-marina",
          part: "arte",
          text: "Suavizado na v2 e reforçamos o verde de fundo.",
          version: 2,
          createdAt: new Date(Date.now() - 2 * DAY).toISOString(),
        },
      ],
      audit: [
        { id: "p1-a1", userId: "u-marina", action: "enviou_versao", version: 1, at: new Date(Date.now() - 4 * DAY).toISOString(), via: "portal" },
        { id: "p1-a2", userId: "u-juliana", action: "ajuste_arte", version: 1, comment: "O brilho do anel ficou estourado nesta foto. Dá para suavizar?", at: new Date(Date.now() - 3 * DAY).toISOString(), via: "link" },
        { id: "p1-a3", userId: "u-marina", action: "enviou_versao", version: 2, at: new Date(Date.now() - 2 * DAY).toISOString(), via: "portal" },
      ],
    }),
    makePost({
      id: "p20",
      title: "Natal: kit presente",
      format: "carrossel",
      date: at(5, 12),
      status: "aguardando",
      column: "aprovacao",
      campaignId: "cmp-natal",
      productIds: ["pr-3", "pr-8"],
      deadline: inHours(30),
      photos: [A(14), A(13)],
      captions: [
        "Kit presente Brazilian Gold: Argola Lisa Média + Brinco Gota de Luz, com caixa de veludo e cartão escrito à mão. 🎁\n\nDisponível até 23/12 ou enquanto durar o estoque.\n\n#braziliangold #kitpresente #natal",
      ],
    }),
    makePost({
      id: "p2",
      title: "Presente perfeito: Gota de Luz",
      format: "imagem",
      date: at(4, 12),
      status: "aguardando",
      column: "aprovacao",
      campaignId: "cmp-natal",
      productIds: ["pr-3"],
      deadline: inHours(52),
      photos: [A(11)],
      captions: [
        "Leves, delicados e feitos para brilhar o ano inteiro. O Brinco Gota de Luz é o presente que acerta em cheio. 💛\n\n#braziliangold #brincodeouro #ouro18k",
      ],
    }),
    makePost({
      id: "p3",
      title: "Contagem para o Natal",
      format: "stories",
      date: at(2, 9),
      status: "aguardando",
      column: "aprovacao",
      campaignId: "cmp-natal",
      productIds: ["pr-6"],
      deadline: inHours(-3),
      assigneeId: "u-rafael",
      photos: [A(20)],
      captions: ["Stories com enquete: ‘Qual joia você quer ganhar?’ e link para a loja."],
    }),
    makePost({
      id: "p4",
      title: "Reels: embrulhando presentes",
      format: "reels",
      date: at(6, 18, 30),
      status: "aguardando",
      column: "aprovacao",
      campaignId: "cmp-natal",
      productIds: ["pr-4"],
      deadline: inHours(75),
      art: "aprovado",
      assigneeId: "u-rafael",
      photos: [A(22)],
      captions: [
        "Cada presente Brazilian Gold é embalado à mão, peça por peça. 🎀 Vem ver o cuidado por trás da Pulseira Elos Clássicos.\n\n#braziliangold #bastidores #ouro18k",
      ],
      audit: [
        { id: "p4-a1", userId: "u-rafael", action: "enviou_versao", version: 1, at: new Date(Date.now() - 2 * DAY).toISOString(), via: "portal" },
        { id: "p4-a2", userId: "u-juliana", action: "aprovou_arte", version: 1, comment: "Vídeo lindo!", at: new Date(Date.now() - 20 * HOUR).toISOString(), via: "link" },
      ],
    }),
    makePost({
      id: "p5",
      title: "Guia de presentes até R$ 2.000",
      format: "carrossel",
      date: at(8, 11),
      status: "ajuste",
      column: "design",
      campaignId: "cmp-natal",
      productIds: ["pr-3", "pr-5", "pr-8"],
      art: "aprovado",
      caption: "ajuste",
      photos: [A(23), A(12), A(8)],
      captions: ["Separamos as joias mais pedidas até R$ 2.000 para você acertar no presente. Arraste para o lado. 👉\n\n#braziliangold #guiadepresentes"],
      comments: [
        {
          id: "c3",
          userId: "u-juliana",
          part: "legenda",
          text: "Trocar ‘mais pedidas’ por ‘mais desejadas’ e incluir o parcelamento em 10x sem juros.",
          version: 1,
          createdAt: new Date(Date.now() - 5 * HOUR).toISOString(),
        },
      ],
      audit: [
        { id: "p5-a1", userId: "u-marina", action: "enviou_versao", version: 1, at: new Date(Date.now() - 2 * DAY).toISOString(), via: "portal" },
        { id: "p5-a2", userId: "u-juliana", action: "aprovou_arte", version: 1, at: new Date(Date.now() - 5 * HOUR).toISOString(), via: "portal" },
        { id: "p5-a3", userId: "u-juliana", action: "ajuste_legenda", version: 1, comment: "Trocar ‘mais pedidas’ por ‘mais desejadas’ e incluir o parcelamento em 10x sem juros.", at: new Date(Date.now() - 5 * HOUR).toISOString(), via: "portal" },
      ],
    }),
    makePost({ id: "p6", title: "Pulseira Elos Clássicos", network: "facebook", format: "imagem", date: at(-2, 12), status: "publicado", column: "publicado", productIds: ["pr-4"], photos: [A(19)], captions: ["Um clássico que nunca sai de moda. Pulseira Elos Clássicos em ouro 18K."] }),
    makePost({ id: "p7", title: "Bastidores do ateliê", format: "reels", date: at(-4, 18), status: "publicado", column: "publicado", assigneeId: "u-rafael", photos: [A(10)], captions: ["Do ouro bruto ao polimento final: vem ver como nasce uma joia Brazilian Gold."] }),
    makePost({ id: "p8", title: "Aliança Eterna", format: "imagem", date: at(1, 20), status: "agendado", column: "agendado", campaignId: "cmp-natal", productIds: ["pr-6"], photos: [A(9)], captions: ["Pedido de casamento no Natal? A Aliança Eterna em ouro 18K está pronta para esse momento. 💍"] }),
    makePost({ id: "p9", title: "Frete grátis no Natal", format: "stories", date: at(5, 9), status: "aprovado", column: "aprovacao", campaignId: "cmp-natal", assigneeId: "u-rafael", photos: [A(16)], captions: ["Stories com sticker de link para a loja."] }),
    makePost({ id: "p10", title: "Última chamada de Natal", format: "imagem", date: at(11, 10), status: "producao", column: "design", campaignId: "cmp-natal", productIds: ["pr-2"], photos: [A(6)], captions: ["Rascunho de legenda."] }),
    makePost({ id: "p11", title: "Réveillon dourado", format: "carrossel", date: at(18, 19), status: "producao", column: "revisao", campaignId: "cmp-reveillon", productIds: ["pr-7"], photos: [A(17), A(15)], captions: ["Para virar o ano brilhando: Choker Veneziana e brincos em ouro 18K. ✨"] }),
    makePost({ id: "p12", title: "Choker Veneziana para o Ano Novo", format: "reels", date: at(20, 18), status: "producao", column: "roteiro", campaignId: "cmp-reveillon", productIds: ["pr-7"], assigneeId: "u-rafael", photos: [A(24)], captions: ["Roteiro: close na choker, transição para look completo."] }),
    makePost({ id: "p13", title: "Black Friday: o ouro que volta", format: "imagem", date: at(-14, 9), status: "publicado", column: "publicado", photos: [A(5)], captions: ["Black Friday Brazilian Gold: até 20% off em peças selecionadas."] }),
    makePost({ id: "p14", title: "Argolas do dia a dia", format: "imagem", date: at(-7, 12), status: "publicado", column: "publicado", productIds: ["pr-8"], photos: [A(12)], captions: ["As argolas que combinam com tudo."] }),
    makePost({ id: "p15", title: "Depoimento de cliente", format: "stories", date: at(-9, 15), status: "publicado", column: "publicado", assigneeId: "u-rafael", photos: [A(15)], captions: ["Repost do depoimento da cliente Ana."] }),
    makePost({ id: "p16", title: "Coleção Aurora: teaser", format: "reels", date: at(25, 19), status: "ideia", column: "ideia", campaignId: "cmp-aurora", productIds: ["pr-1", "pr-3"], photos: [A(22)], captions: ["Ideia: luz do amanhecer batendo nas peças."] }),
    makePost({ id: "p17", title: "Dia das Mães: Coração Mãe", format: "imagem", date: at(md - 6, 12), status: "ideia", column: "ideia", campaignId: "cmp-maes", productIds: ["pr-5"], photos: [A(7)], captions: ["Ideia: foto mãe e filha usando o pingente."] }),
    makePost({ id: "p18", title: "Mães que brilham", format: "carrossel", date: at(md - 3, 19), status: "producao", column: "roteiro", campaignId: "cmp-maes", productIds: ["pr-5", "pr-3"], photos: [A(11), A(19)], captions: ["Roteiro: 5 mães reais, 5 histórias, 5 joias."] }),
    makePost({ id: "p19", title: "Reels Dia das Mães", format: "reels", date: at(md, 10), status: "ideia", column: "ideia", campaignId: "cmp-maes", assigneeId: "u-rafael", photos: [A(17)], captions: ["Ideia: reação de mães abrindo o presente."] }),
    // Casa Oliva (segundo cliente, mostra o isolamento entre portais)
    makePost({ id: "o1", clientId: OLIVA, title: "Cesta de Natal Casa Oliva", format: "imagem", date: at(3, 12), status: "aguardando", column: "aprovacao", campaignId: "cmp-oliva", deadline: inHours(40), assigneeId: "u-rafael", look: [{ bg: "verde", piece: "argola", headline: "Cesta de Natal" }], captions: ["Cestas com azeites premiados para presentear."] }),
    makePost({ id: "o2", clientId: OLIVA, title: "Colheita 2026", format: "reels", date: at(-3, 18), status: "publicado", column: "publicado", assigneeId: "u-rafael", look: [{ bg: "areia", piece: "argola", headline: "Colheita" }], captions: ["A colheita deste ano chegou."] }),
    makePost({ id: "o3", clientId: OLIVA, title: "Receita: bacalhau ao forno", format: "carrossel", date: at(7, 11), status: "producao", column: "design", assigneeId: "u-marina", look: [{ bg: "creme", piece: "argola", headline: "Receita" }], captions: ["Passo a passo."] }),
  ];

  const products: Product[] = PRODUCTS.map((p) => {
    const [piece, bg] = PRODUCT_LOOK[p.id];
    const real = PRODUCT_ARTS[p.id];
    return { ...p, photos: real ? real.map(A) : [jewelArt({ bg, piece, w: 1080, h: 1080 }), jewelArt({ bg: bg === "noir" ? "creme" : "noir", piece, w: 1080, h: 1080, rot: 12 })] };
  });

  const frames: Frame[] = [];
  const styles: [FrameStyle, string, string | undefined][] = [
    ["natal", "Natal verde e ouro", "cmp-natal"],
    ["maes", "Dia das Mães", "cmp-maes"],
    ["lancamento", "Lançamento Aurora", "cmp-aurora"],
    ["classica", "Clássica com logo", undefined],
  ];
  const sizes: Record<FrameFormat, [number, number]> = { feed: [1080, 1350], stories: [1080, 1920], quadrado: [1080, 1080] };
  for (const [style, name, campaignId] of styles) {
    for (const f of Object.keys(sizes) as FrameFormat[]) {
      const [w, h] = sizes[f];
      frames.push({ id: `fr-${style}-${f}`, clientId: BG, campaignId, name, format: f, src: frameArt(style, w, h) });
    }
  }

  const now = Date.now();
  const catalog: CatalogItem[] = [
    { id: "ct-1", clientId: BG, kind: "foto", title: "Anel Aurora em estúdio", description: "Foto de estúdio, fundo creme, luz lateral.", tags: { produto: ["Anel Solitário Aurora"], colecao: ["Aurora"], campanha: ["Natal 2026"] }, src: A(19), createdAt: new Date(now - 6 * DAY).toISOString(), createdBy: "u-juliana", watermarked: true },
    { id: "ct-2", clientId: BG, kind: "foto", title: "Colar Riviera no veludo", description: "Para usar em stories de Natal.", tags: { produto: ["Colar Riviera Dourada"], colecao: ["Clássicos"], campanha: ["Natal 2026"] }, src: A(18), createdAt: new Date(now - 5 * DAY).toISOString(), createdBy: "u-juliana" },
    { id: "ct-3", clientId: BG, kind: "foto", title: "Pingente Coração Mãe", description: "Prévia para a campanha de Dia das Mães.", tags: { produto: ["Pingente Coração Mãe"], colecao: ["Afeto"], campanha: ["Dia das Mães"] }, src: A(7), createdAt: new Date(now - 3 * DAY).toISOString(), createdBy: "u-juliana" },
    { id: "ct-4", clientId: BG, kind: "foto", title: "Argolas lifestyle", description: "Foto da modelo no ensaio de novembro.", tags: { produto: ["Argola Lisa Média"], colecao: ["Essenciais"], campanha: [] }, src: A(13), createdAt: new Date(now - 2 * DAY).toISOString(), createdBy: "u-juliana" },
    { id: "ct-5", clientId: BG, kind: "link", title: "Ensaio Coleção Aurora (Drive)", description: "Pasta com as 48 fotos em alta do ensaio.", tags: { produto: [], colecao: ["Aurora"], campanha: [] }, url: "https://drive.google.com/drive/folders/exemplo-aurora", createdAt: new Date(now - 1 * DAY).toISOString(), createdBy: "u-juliana" },
    { id: "ct-6", clientId: BG, kind: "link", title: "Vídeos de bastidores (WeTransfer)", description: "Brutos do ateliê para o reels de Natal.", tags: { produto: [], colecao: [], campanha: ["Natal 2026"] }, url: "https://we.tl/exemplo-bastidores", createdAt: new Date(now - 10 * HOUR).toISOString(), createdBy: "u-juliana" },
  ];

  return {
    version: DB_VERSION,
    users: [
      { id: "u-admin", name: "Administrador", email: DEMO_ACCOUNTS.agency.email, password: DEMO_ACCOUNTS.agency.password, role: "agency", title: "Diretor de conta", color: "#0071e3" },
      { id: "u-marina", name: "Marina Costa", email: "marina@agencia.com.br", password: "marina123", role: "agency", title: "Designer", color: "#af52de" },
      { id: "u-rafael", name: "Rafael Lima", email: "rafael@agencia.com.br", password: "rafael123", role: "agency", title: "Social media", color: "#ff9500" },
      { id: "u-juliana", name: "Juliana Prado", email: DEMO_ACCOUNTS.client.email, password: DEMO_ACCOUNTS.client.password, role: "client", clientId: BG, title: "Marketing, Brazilian Gold", color: "#9a7432" },
      { id: "u-pedro", name: "Pedro Antunes", email: "cliente@casaoliva.com.br", password: "oliva123", role: "client", clientId: OLIVA, title: "Sócio, Casa Oliva", color: "#5e7a3a" },
    ],
    clients: [
      { id: BG, name: "Brazilian Gold", handle: "braziliangold_18k", subdomain: "braziliangold", domain: "portal.braziliangold.com.br", brandColor: "#173f33", accentColor: "#b89b64", logoText: "Brazilian Gold 18K", logoUrl: "/clients/brazilian-gold/logo-principal.webp", logoDarkUrl: "/clients/brazilian-gold/logo-branco.webp", segment: "Joias em ouro 18K", watermark: { enabled: true, position: "bottom-right", opacity: 0.55 }, scope: { feed: 12, stories: 8, reels: 4 } },
      { id: OLIVA, name: "Casa Oliva", handle: "casaoliva", subdomain: "casaoliva", brandColor: "#3f5527", accentColor: "#d9c58f", logoText: "Casa Oliva", segment: "Azeites e empório", watermark: { enabled: false, position: "bottom-right", opacity: 0.5 }, scope: { feed: 8, stories: 6, reels: 2 } },
    ],
    posts,
    campaigns: [
      { id: "cmp-natal", clientId: BG, name: "Natal 2026", color: "#1f6b4f" },
      { id: "cmp-reveillon", clientId: BG, name: "Réveillon dourado", color: "#6e5a2e" },
      { id: "cmp-aurora", clientId: BG, name: "Coleção Aurora", color: "#9a7432" },
      { id: "cmp-maes", clientId: BG, name: "Dia das Mães", color: "#b5655c" },
      { id: "cmp-oliva", clientId: OLIVA, name: "Natal Casa Oliva", color: "#5e7a3a" },
    ],
    specialDates: [
      { id: "sd-aurora", clientId: BG, date: ymd(addDays(new Date(), 28)), name: "Lançamento Coleção Aurora", kind: "marca" },
      { id: "sd-aniv", clientId: BG, date: ymd(addDays(new Date(), 45)), name: "Aniversário da loja (12 anos)", kind: "marca" },
    ],
    catalog,
    products,
    frames,
    notifications: [
      { id: "n1", userId: "u-juliana", clientId: BG, type: "prazo_vencido", title: "Prazo vencido: Contagem para o Natal", body: "Este post pode atrasar. Aprove ou peça ajuste para manter a data.", postId: "p3", href: "/aprovacoes/p3", createdAt: inHours(-3), read: false, channels: ["portal", "email", "whatsapp"] },
      { id: "n2", userId: "u-juliana", clientId: BG, type: "nova_peca", title: "Nova peça para aprovar", body: "Natal: a joia que fica (v2) está esperando sua aprovação.", postId: "p1", href: "/aprovacoes/p1", createdAt: inHours(-30), read: false, channels: ["portal", "email", "whatsapp"] },
      { id: "n3", userId: "u-juliana", clientId: BG, type: "publicado", title: "Post publicado", body: "Pulseira Elos Clássicos foi publicada no Facebook.", postId: "p6", href: "/criativos?post=p6", createdAt: inHours(-48), read: true, channels: ["portal", "email"] },
      { id: "n4", userId: "u-admin", clientId: BG, type: "ajuste", title: "Ajuste solicitado na legenda", body: "Juliana pediu ajuste em Guia de presentes até R$ 2.000.", postId: "p5", href: "/aprovacoes/p5", createdAt: inHours(-5), read: false, channels: ["portal", "email"] },
      { id: "n5", userId: "u-admin", clientId: BG, type: "catalogo", title: "Material novo no catálogo", body: "Vídeos de bastidores (WeTransfer) enviados por Juliana.", href: "/catalogo", createdAt: inHours(-10), read: false, channels: ["portal", "email"] },
    ],
    magicLinks: [],
    notices: [
      { id: "nt-1", clientId: BG, text: "Recesso da agência de 24/12 a 1/1. Os posts de fim de ano já estão agendados.", createdAt: inHours(-24) },
      { id: "nt-2", clientId: BG, text: "Envie as fotos finais da Coleção Aurora até sexta para começarmos o teaser.", createdAt: inHours(-50) },
    ],
    requests: [
      { id: "rq-1", clientId: BG, requesterName: "Juliana Prado", interests: ["Stories", "Campanhas"], message: "Sequência de stories para o frete grátis de Natal, com contagem regressiva até 20/12.", confidential: false, status: "producao", createdAt: inHours(-28), createdBy: "u-juliana" },
      { id: "rq-2", clientId: BG, requesterName: "Juliana Prado", interests: ["Fotografia de produto"], message: "Fotos do Anel Solitário Aurora em fundo verde para o site.", confidential: false, status: "entregue", createdAt: inHours(-120), createdBy: "u-juliana" },
    ],
    ideas: [
      { id: "id-1", clientId: BG, kind: "ideia", title: "Reels: como saber se o ouro é 18K", note: "Muita cliente pergunta na loja. Dá para mostrar o teste do ímã e a marcação 750 no fecho.", date: ymd(addDays(new Date(), 12)), status: "nova", createdAt: inHours(-6), createdBy: "u-juliana" },
      { id: "id-2", clientId: BG, kind: "referencia", title: "Fundo verde com luz dura", note: "Gosto desse contraste para a Coleção Aurora.", src: A(19), status: "nova", createdAt: inHours(-20), createdBy: "u-juliana" },
      { id: "id-3", clientId: BG, kind: "referencia", title: "Carrossel de presentes por faixa de preço", note: "Formato que funcionou bem em outra joalheria: um preço por slide.", url: "https://www.instagram.com/", status: "producao", postId: "p5", createdAt: inHours(-70), createdBy: "u-marina" },
      { id: "id-4", clientId: BG, kind: "ideia", title: "Dia dos Namorados: gravação de iniciais", note: "Promoção de gravação grátis nas alianças.", status: "arquivada", createdAt: inHours(-160), createdBy: "u-rafael" },
    ],
    creations: [],
    tasks: ROTEIROS_2027.map((t, i) => ({ ...t, id: `tk-${i + 1}`, clientId: BG })),
  };
}
