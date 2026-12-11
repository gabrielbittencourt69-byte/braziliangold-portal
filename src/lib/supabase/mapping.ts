/* Conversão entre o formato do app (camelCase) e as tabelas do Supabase (snake_case).
   Sem dependências de navegador: também é usado pelo script de seed. */
import type {
  AppNotification,
  ArtRequest,
  Campaign,
  CatalogItem,
  Client,
  Db,
  Frame,
  Notice,
  Post,
  Product,
  SpecialDate,
  User,
} from "../types";

export type Row = Record<string, unknown>;

/** Coleções do Db que viram tabelas. A ordem respeita as chaves estrangeiras. */
export const TABLE_KEYS = [
  "clients",
  "campaigns",
  "products",
  "posts",
  "specialDates",
  "catalog",
  "frames",
  "notices",
  "requests",
  "notifications",
] as const;
export type TableKey = (typeof TABLE_KEYS)[number];

type Item<K extends TableKey> = Db[K][number];

interface Mapper<K extends TableKey> {
  table: string;
  toRow: (x: Item<K>) => Row;
  fromRow: (r: Row) => Item<K>;
}

const s = (v: unknown) => (v == null ? undefined : String(v));
const iso = (v: unknown) => new Date(String(v)).toISOString();

export const MAPPERS: { [K in TableKey]: Mapper<K> } = {
  clients: {
    table: "clients",
    toRow: (c: Client) => ({
      id: c.id,
      name: c.name,
      handle: c.handle,
      subdomain: c.subdomain,
      domain: c.domain ?? null,
      brand_color: c.brandColor,
      logo_text: c.logoText,
      logo_url: c.logoUrl ?? null,
      logo_dark_url: c.logoDarkUrl ?? null,
      accent_color: c.accentColor ?? null,
      segment: c.segment,
      watermark: c.watermark,
      scope: c.scope,
    }),
    fromRow: (r) => ({
      id: String(r.id),
      name: String(r.name),
      handle: String(r.handle),
      subdomain: String(r.subdomain),
      domain: s(r.domain),
      brandColor: String(r.brand_color),
      logoText: String(r.logo_text),
      logoUrl: s(r.logo_url),
      logoDarkUrl: s(r.logo_dark_url),
      accentColor: s(r.accent_color),
      segment: String(r.segment),
      watermark: r.watermark as Client["watermark"],
      scope: r.scope as Client["scope"],
    }),
  },
  campaigns: {
    table: "campaigns",
    toRow: (c: Campaign) => ({ id: c.id, client_id: c.clientId, name: c.name, color: c.color }),
    fromRow: (r) => ({ id: String(r.id), clientId: String(r.client_id), name: String(r.name), color: String(r.color) }),
  },
  products: {
    table: "products",
    toRow: (p: Product) => ({
      id: p.id,
      client_id: p.clientId,
      name: p.name,
      sku: p.sku,
      collection: p.collection,
      material: p.material,
      price: p.price,
      photos: p.photos,
      store_url: p.storeUrl,
    }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: String(r.client_id),
      name: String(r.name),
      sku: String(r.sku),
      collection: String(r.collection),
      material: String(r.material),
      price: Number(r.price),
      photos: (r.photos as string[]) ?? [],
      storeUrl: String(r.store_url),
    }),
  },
  posts: {
    table: "posts",
    toRow: (p: Post) => ({
      id: p.id,
      client_id: p.clientId,
      title: p.title,
      network: p.network,
      format: p.format,
      date: p.date,
      status: p.status,
      kanban_column: p.column,
      campaign_id: p.campaignId ?? null,
      product_ids: p.productIds,
      assignee_id: p.assigneeId || null,
      deadline: p.deadline ?? null,
      versions: p.versions,
      art: p.art,
      caption: p.caption,
      comments: p.comments,
      audit: p.audit,
      reminded: p.reminded ?? {},
      updated_at: new Date().toISOString(),
    }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: String(r.client_id),
      title: String(r.title),
      network: r.network as Post["network"],
      format: r.format as Post["format"],
      date: iso(r.date),
      status: r.status as Post["status"],
      column: r.kanban_column as Post["column"],
      campaignId: s(r.campaign_id),
      productIds: (r.product_ids as string[]) ?? [],
      assigneeId: s(r.assignee_id) ?? "",
      deadline: r.deadline ? iso(r.deadline) : undefined,
      versions: (r.versions as Post["versions"]) ?? [],
      art: r.art as Post["art"],
      caption: r.caption as Post["caption"],
      comments: (r.comments as Post["comments"]) ?? [],
      audit: (r.audit as Post["audit"]) ?? [],
      reminded: (r.reminded as Post["reminded"]) ?? {},
    }),
  },
  specialDates: {
    table: "special_dates",
    toRow: (d: SpecialDate) => ({ id: d.id, client_id: d.clientId, date: d.date, name: d.name, kind: d.kind }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: r.client_id == null ? null : String(r.client_id),
      date: String(r.date).slice(0, 10),
      name: String(r.name),
      kind: r.kind as SpecialDate["kind"],
    }),
  },
  catalog: {
    table: "catalog_items",
    toRow: (c: CatalogItem) => ({
      id: c.id,
      client_id: c.clientId,
      kind: c.kind,
      title: c.title,
      description: c.description,
      tags: c.tags,
      src: c.src ?? null,
      url: c.url ?? null,
      created_at: c.createdAt,
      created_by: c.createdBy || null,
      watermarked: !!c.watermarked,
    }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: String(r.client_id),
      kind: r.kind as CatalogItem["kind"],
      title: String(r.title),
      description: String(r.description),
      tags: r.tags as CatalogItem["tags"],
      src: s(r.src),
      url: s(r.url),
      createdAt: iso(r.created_at),
      createdBy: s(r.created_by) ?? "",
      watermarked: !!r.watermarked,
    }),
  },
  frames: {
    table: "frames",
    toRow: (f: Frame) => ({ id: f.id, client_id: f.clientId, campaign_id: f.campaignId ?? null, name: f.name, format: f.format, src: f.src }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: String(r.client_id),
      campaignId: s(r.campaign_id),
      name: String(r.name),
      format: r.format as Frame["format"],
      src: String(r.src),
    }),
  },
  notices: {
    table: "notices",
    toRow: (n: Notice) => ({ id: n.id, client_id: n.clientId, text: n.text, created_at: n.createdAt }),
    fromRow: (r) => ({ id: String(r.id), clientId: String(r.client_id), text: String(r.text), createdAt: iso(r.created_at) }),
  },
  requests: {
    table: "art_requests",
    toRow: (q: ArtRequest) => ({
      id: q.id,
      client_id: q.clientId,
      requester_name: q.requesterName,
      interests: q.interests,
      message: q.message,
      confidential: q.confidential,
      status: q.status,
      created_at: q.createdAt,
      created_by: q.createdBy || null,
    }),
    fromRow: (r) => ({
      id: String(r.id),
      clientId: String(r.client_id),
      requesterName: String(r.requester_name),
      interests: (r.interests as string[]) ?? [],
      message: String(r.message),
      confidential: !!r.confidential,
      status: r.status as ArtRequest["status"],
      createdAt: iso(r.created_at),
      createdBy: s(r.created_by) ?? "",
    }),
  },
  notifications: {
    table: "notifications",
    // magicToken fica de fora: com Supabase o acesso rápido usa o link mágico do Supabase Auth.
    toRow: (n: AppNotification) => ({
      id: n.id,
      user_id: n.userId,
      client_id: n.clientId,
      type: n.type,
      title: n.title,
      body: n.body,
      post_id: n.postId ?? null,
      href: n.href,
      created_at: n.createdAt,
      read: n.read,
      channels: n.channels,
    }),
    fromRow: (r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      clientId: String(r.client_id),
      type: r.type as AppNotification["type"],
      title: String(r.title),
      body: String(r.body),
      postId: s(r.post_id),
      href: String(r.href),
      createdAt: iso(r.created_at),
      read: !!r.read,
      channels: (r.channels as AppNotification["channels"]) ?? ["portal"],
    }),
  },
};

export function profileToRow(u: User): Row {
  return { id: u.id, name: u.name, email: u.email, role: u.role, client_id: u.clientId ?? null, title: u.title ?? null, color: u.color };
}

export function profileFromRow(r: Row): User {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    role: r.role as User["role"],
    clientId: s(r.client_id),
    title: s(r.title),
    color: String(r.color),
  };
}
