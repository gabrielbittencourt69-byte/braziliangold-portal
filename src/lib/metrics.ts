import type { Client, Post } from "./types";

export function deliveries(posts: Post[], client: Client, ref = new Date()) {
  const inMonth = posts.filter((p) => {
    const d = new Date(p.date);
    return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear() && ["aprovado", "agendado", "publicado"].includes(p.status);
  });
  const feed = inMonth.filter((p) => p.format === "imagem" || p.format === "carrossel").length;
  const stories = inMonth.filter((p) => p.format === "stories").length;
  const reels = inMonth.filter((p) => p.format === "reels").length;
  const total = feed + stories + reels;
  const contracted = client.scope.feed + client.scope.stories + client.scope.reels;
  return {
    total,
    contracted,
    rows: [
      { label: "Feed", done: feed, of: client.scope.feed },
      { label: "Stories", done: stories, of: client.scope.stories },
      { label: "Reels", done: reels, of: client.scope.reels },
    ],
  };
}
