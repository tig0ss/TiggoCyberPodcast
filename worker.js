// Tiggo Cyber — feed corrigido "ao vivo" (Cloudflare Worker, plano gratuito)
// Busca o feed original a cada pedido, aplica as mesmas correções do
// atualizar_feed.py (autor, categoria, capa, explicit, owner, locked, guid)
// e devolve o XML pronto. Sem agendador, sem token, sem aprovação diária.

const ORIGEM =
  "https://muse.ai/podcasts/feed/1406752695863140/65aba0fb-cf29-481d-9479-b404534a5700";
const CAPA =
  "https://raw.githubusercontent.com/tig0ss/TiggoCyberPodcast/main/capa.jpg";
const DESCRICAO =
  "Mini podcast diário de cibersegurança, em português, com as principais " +
  "notícias e destaques nacionais e internacionais para gestores de " +
  "segurança da informação.";

const META_CANAL = [
  "<title>Tiggo Cyber</title>",
  `<link>${ORIGEM}</link>`,
  `<description>${DESCRICAO}</description>`,
  "<language>pt-BR</language>",
  "<itunes:author>Tiggo</itunes:author>",
  `<itunes:summary>${DESCRICAO}</itunes:summary>`,
  "<itunes:explicit>false</itunes:explicit>",
  `<itunes:image href="${CAPA}"/>`,
  `<image><url>${CAPA}</url><title>Tiggo Cyber</title><link>${ORIGEM}</link></image>`,
  '<itunes:category text="Technology"/>',
  "<itunes:owner><itunes:name>Tiggo</itunes:name></itunes:owner>",
  "<podcast:locked>yes</podcast:locked>",
  "<podcast:guid>65aba0fb-cf29-481d-9479-b404534a5700</podcast:guid>",
].join("\n    ");

const META_ITEM =
  `<itunes:image href="${CAPA}"/>` +
  "<itunes:explicit>false</itunes:explicit>" +
  "<itunes:author>Tiggo</itunes:author>";

// Remove tags que vamos reinserir (evita duplicar se a origem um dia as trouxer).
function limpar(xml) {
  return xml
    .replace(/<itunes:(author|summary|explicit|owner|category|image)\b[^>]*(\/>|>[\s\S]*?<\/itunes:\1>)/g, "")
    .replace(/<podcast:(locked|guid)\b[^>]*>[\s\S]*?<\/podcast:\1>/g, "")
    .replace(/<image>[\s\S]*?<\/image>/g, "");
}

export function corrigirFeed(xml) {
  if (!xml.includes("<channel>") || !xml.includes("<item>")) {
    throw new Error("feed de origem sem channel/item");
  }
  let saida = limpar(xml);

  // Garante os namespaces no <rss ...>
  saida = saida.replace(/<rss\b([^>]*)>/, (m, attrs) => {
    let a = attrs;
    if (!a.includes("xmlns:itunes"))
      a += ' xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"';
    if (!a.includes("xmlns:podcast"))
      a += ' xmlns:podcast="https://podcastindex.org/namespace/1.0"';
    if (!a.includes("xmlns:atom"))
      a += ' xmlns:atom="http://www.w3.org/2005/Atom"';
    return `<rss${a}>`;
  });

  // Metadados do canal: remove title/link/description/language do canal
  // (só os que vêm antes do primeiro <item>) e insere o bloco corrigido.
  const corte = saida.indexOf("<item>");
  let cabeca = saida.slice(0, corte);
  let corpo = saida.slice(corte);
  cabeca = cabeca.replace(
    /<(title|link|description|language)>[\s\S]*?<\/\1>/g,
    ""
  );
  cabeca = cabeca.replace(
    /(<channel>)/,
    `$1\n    ${META_CANAL}\n    `
  );

  // Metadados por episódio, sem tocar em título/descrição/GUID/enclosure.
  corpo = corpo.replace(/<\/item>/g, `${META_ITEM}</item>`);

  return cabeca + corpo;
}

export default {
  async fetch() {
    const resp = await fetch(ORIGEM, {
      headers: { "User-Agent": "TiggoCyberFeed/1.0" },
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (!resp.ok) {
      return new Response("feed de origem indisponível", { status: 502 });
    }
    const xml = corrigirFeed(await resp.text());
    return new Response(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=60",
      },
    });
  },
};
