// Tiggo Cyber — feed ao vivo v2 (Cloudflare Worker + R2)
// - GET / ou /feed.xml: busca o feed original do Muse, corrige metadados e,
//   quando o episódio tem MP3 mixado no R2 (manifest.json), troca o enclosure
//   pelo áudio com vinhetas servido por este Worker. GUID não muda.
// - GET/HEAD /audio/<arquivo>.mp3: entrega o objeto do bucket privado AUDIO,
//   com suporte a Range (avançar/voltar nos apps de podcast).
// - PUT /upload/audio/<arquivo>.mp3 e PUT/GET /upload/manifest.json: rota de
//   upload da rotina diária, protegida pelo segredo UPLOAD_SECRET do Worker
//   (Authorization: Bearer). Sem o segredo configurado, a rota responde 503.
// Sem token no código. O bucket é privado; só este Worker lê/escreve via binding.

const ORIGEM =
  "https://muse.ai/podcasts/feed/1406752695863140/65aba0fb-cf29-481d-9479-b404534a5700";
const CAPA =
  "https://raw.githubusercontent.com/tig0ss/TiggoCyberPodcast/main/capa.jpg";
const DESCRICAO =
  "Podcast diário de cibersegurança em português, com Cyber News, Cyber Flash " +
  "e, às quintas, Cyber Drops: notícias, novidades e conhecimento prático " +
  "para profissionais de segurança da informação e executivos.";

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

function limpar(xml) {
  return xml
    .replace(/<itunes:(author|summary|explicit|owner|category|image)\b[^>]*(\/>|>[\s\S]*?<\/itunes:\1>)/g, "")
    .replace(/<podcast:(locked|guid)\b[^>]*>[\s\S]*?<\/podcast:\1>/g, "")
    .replace(/<image>[\s\S]*?<\/image>/g, "");
}

function textoTag(item, tag) {
  const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

// manifest: { episodes: { "<guid>": { key, size, durationSecs } } }
export function corrigirFeed(xml, manifest = {}, baseUrl = "") {
  if (!xml.includes("<channel>") || !xml.includes("<item>")) {
    throw new Error("feed de origem sem channel/item");
  }
  let saida = limpar(xml);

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

  const corte = saida.indexOf("<item>");
  let cabeca = saida.slice(0, corte);
  let corpo = saida.slice(corte);
  cabeca = cabeca.replace(/<(title|link|description|language)>[\s\S]*?<\/\1>/g, "");
  cabeca = cabeca.replace(/(<channel>)/, `$1\n    ${META_CANAL}\n    `);

  const episodios = (manifest && manifest.episodes) || {};
  corpo = corpo.replace(/<item>[\s\S]*?<\/item>/g, (item) => {
    let novo = item;
    const guid = textoTag(item, "guid");
    const mix = guid ? episodios[guid] : null;
    if (mix && mix.key && baseUrl) {
      const url = `${baseUrl}/audio/${mix.key.replace(/^audio\//, "")}`;
      const enclosure = `<enclosure url="${url}" length="${mix.size}" type="audio/mpeg"/>`;
      if (/<enclosure\b[^>]*\/>/.test(novo)) {
        novo = novo.replace(/<enclosure\b[^>]*\/>/, enclosure);
      } else if (/<enclosure\b[^>]*>[\s\S]*?<\/enclosure>/.test(novo)) {
        novo = novo.replace(/<enclosure\b[^>]*>[\s\S]*?<\/enclosure>/, enclosure);
      } else {
        novo = novo.replace(/<\/item>/, `${enclosure}</item>`);
      }
      if (mix.durationSecs) {
        const dur = `<itunes:duration>${Math.round(mix.durationSecs)}</itunes:duration>`;
        if (/<itunes:duration>[\s\S]*?<\/itunes:duration>/.test(novo)) {
          novo = novo.replace(/<itunes:duration>[\s\S]*?<\/itunes:duration>/, dur);
        } else {
          novo = novo.replace(/<\/item>/, `${dur}</item>`);
        }
      }
    }
    return novo.replace(/<\/item>/, `${META_ITEM}</item>`);
  });

  return cabeca + corpo;
}

async function lerManifest(env) {
  try {
    if (!env || !env.AUDIO) return {};
    const obj = await env.AUDIO.get("manifest.json");
    if (!obj) return {};
    return JSON.parse(await obj.text());
  } catch {
    return {}; // sem manifest, o feed sai como hoje (áudio só de voz)
  }
}

const CHAVE_AUDIO = /^audio\/[A-Za-z0-9][A-Za-z0-9._-]*\.mp3$/;

async function servirAudio(request, env, nome) {
  const key = `audio/${nome}`;
  if (!CHAVE_AUDIO.test(key) || !env || !env.AUDIO) {
    return new Response("não encontrado", { status: 404 });
  }
  if (request.method === "HEAD") {
    const head = await env.AUDIO.head(key);
    if (!head) return new Response("não encontrado", { status: 404 });
    const headers = new Headers();
    head.writeHttpMetadata(headers);
    headers.set("Content-Type", "audio/mpeg");
    headers.set("Content-Length", String(head.size));
    headers.set("Accept-Ranges", "bytes");
    headers.set("ETag", head.httpEtag);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return new Response(null, { headers });
  }
  let object;
  try {
    object = await env.AUDIO.get(key, { range: request.headers });
  } catch (e) {
    if (String(e && e.message).endsWith("(10039)")) {
      const head = await env.AUDIO.head(key);
      const size = head ? head.size : 0;
      return new Response("intervalo inválido", {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }
    throw e;
  }
  if (!object) return new Response("não encontrado", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Content-Type", "audio/mpeg");
  headers.set("Accept-Ranges", "bytes");
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  const range = object.range;
  if (
    request.headers.has("Range") &&
    range &&
    "offset" in range &&
    range.length > 0 &&
    range.length < object.size
  ) {
    const end = range.offset + range.length - 1;
    headers.set("Content-Range", `bytes ${range.offset}-${end}/${object.size}`);
    headers.set("Content-Length", String(range.length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  return new Response(object.body, { headers });
}

function segredoConfere(request, env) {
  if (!env || !env.UPLOAD_SECRET) return false;
  const auth = request.headers.get("Authorization") || "";
  const esperado = `Bearer ${env.UPLOAD_SECRET}`;
  const a = new TextEncoder().encode(auth);
  const b = new TextEncoder().encode(esperado);
  if (a.length !== b.length) return false;
  if (crypto.subtle && crypto.subtle.timingSafeEqual) {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function tratarUpload(request, env, caminho) {
  if (!env || !env.AUDIO || !env.UPLOAD_SECRET) {
    return new Response("upload não configurado", { status: 503 });
  }
  if (!segredoConfere(request, env)) {
    return new Response("não autorizado", { status: 401 });
  }
  const key = caminho.slice("/upload/".length);
  const chaveValida = key === "manifest.json" || CHAVE_AUDIO.test(key);
  if (!chaveValida) {
    return new Response("chave não permitida", { status: 400 });
  }
  if (request.method === "GET" && key === "manifest.json") {
    const obj = await env.AUDIO.get(key);
    if (!obj) return new Response("não encontrado", { status: 404 });
    return new Response(obj.body, {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "PUT") {
    return new Response("método não permitido", { status: 405 });
  }
  // Trava de tamanho: episódio tem ~20 MB e o manifesto, poucos KB.
  // Limita o estrago se o segredo de upload um dia vazar.
  const limite = key === "manifest.json" ? 1024 * 1024 : 40 * 1024 * 1024;
  const declarado = Number(request.headers.get("Content-Length") || 0);
  if (declarado > limite) {
    return new Response("arquivo grande demais", { status: 413 });
  }
  const corpo = await request.arrayBuffer();
  if (corpo.byteLength > limite) {
    return new Response("arquivo grande demais", { status: 413 });
  }
  // Teto do bucket: o R2 não tem limite rígido de tamanho, então a rota
  // de upload, única porta de escrita, recusa gravar se o total passar
  // de 9,8 GB, abaixo da franquia gratuita de 10 GB. Sobrescrever uma
  // chave existente não conta duas vezes.
  const tetoBucket = 9.8 * 1024 * 1024 * 1024;
  let totalAtual = 0;
  let cursor;
  do {
    const pagina = await env.AUDIO.list({ cursor });
    for (const objeto of pagina.objects) {
      if (objeto.key !== key) totalAtual += objeto.size;
    }
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  if (totalAtual + corpo.byteLength > tetoBucket) {
    return new Response("teto do bucket atingido", { status: 507 });
  }
  const contentType =
    key === "manifest.json" ? "application/json" : "audio/mpeg";
  const gravado = await env.AUDIO.put(key, corpo, {
    httpMetadata: { contentType },
  });
  return Response.json(
    { key, size: gravado ? gravado.size : null, etag: gravado ? gravado.etag : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/upload/")) {
      return tratarUpload(request, env, decodeURIComponent(url.pathname));
    }
    if (url.pathname.startsWith("/audio/")) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("método não permitido", { status: 405 });
      }
      return servirAudio(request, env, decodeURIComponent(url.pathname.slice(7)));
    }
    if (url.pathname !== "/" && url.pathname !== "/feed.xml") {
      return new Response("não encontrado", { status: 404 });
    }
    const [resp, manifest] = await Promise.all([
      fetch(ORIGEM, {
        headers: { "User-Agent": "TiggoCyberFeed/2.0" },
        cf: { cacheTtl: 60, cacheEverything: true },
      }),
      lerManifest(env),
    ]);
    if (!resp.ok) {
      return new Response("feed de origem indisponível", { status: 502 });
    }
    const xml = corrigirFeed(await resp.text(), manifest, url.origin);
    return new Response(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=60",
      },
    });
  },
};
