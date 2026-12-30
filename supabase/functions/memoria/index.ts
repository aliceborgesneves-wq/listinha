// Abre uma memória pelo código do link, para quem não tem conta. Só lê, e só o que o link guardou.
// ?c=CODIGO traz a memória com os endereços das fotos (1 hora); &so=cartao traz o básico, sem fotos; &so=capa traz a imagem da capa.
const CORS = { "access-control-allow-origin": "*", "x-robots-tag": "noindex" };
const diz = (o: unknown, status = 200) => Response.json(o, { status, headers: { ...CORS, "cache-control": "no-store" } });

export async function responde(req: Request, env: { url: string; chave: string }): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS, "access-control-allow-headers": "*" } });
  if (req.method !== "GET") return diz({ erro: "metodo" }, 405);
  const q = new URL(req.url).searchParams, code = q.get("c") || "", so = q.get("so");
  if (!/^[0-9a-f]{24}$/.test(code)) return diz({ erro: "nao_existe" }, 404);
  const pede = (p: string, body?: unknown) => fetch(env.url + p, { method: body ? "POST" : "GET", headers: { apikey: env.chave, ...(env.chave.startsWith("sb_") ? {} : { authorization: "Bearer " + env.chave }), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const r = await pede("/rest/v1/rpc/open_memory_link", { p_code: code });
  if (!r.ok) { console.error("abrir link", r.status); return diz({ erro: "falhou" }, 502); }
  const m = await r.json();
  if (!m || !m.photos.length) return diz({ erro: "nao_existe" }, 404);
  if (so === "capa") {
    const f = await pede(`/storage/v1/object/links/${m.id}.jpg`);
    if (!f.ok) return diz({ erro: "sem_capa" }, 404);
    // Guardada por pouco tempo, para o link desligado não deixar a capa no ar.
    return new Response(f.body, { headers: { ...CORS, "content-type": "image/jpeg", "cache-control": "public, max-age=300" } });
  }
  const basico = { titulo: m.title, data: m.date, lugar: m.place, de: m.by, n: m.photos.length };
  if (so === "cartao") return diz(basico);
  const paths = [...new Set(m.photos.flatMap((f: { path: string; thumb: string | null }) => [f.path, f.thumb]).filter(Boolean))];
  const s = await pede("/storage/v1/object/sign/media", { expiresIn: 3600, paths });
  if (!s.ok) { console.error("assinar fotos", s.status); return diz({ erro: "falhou" }, 502); }
  const url = new Map((await s.json()).filter((x: { signedURL?: string }) => x.signedURL).map((x: { path: string; signedURL: string }) => [x.path, "/storage/v1" + x.signedURL]));
  return diz({ ...basico, fotos: m.photos.filter((f: { path: string }) => url.has(f.path)).map((f: { path: string; thumb: string }) => ({ g: url.get(f.path), p: url.get(f.thumb) || url.get(f.path) })) });
}

const D = (globalThis as any).Deno;
if (D) {
  const novas = JSON.parse(D.env.get("SUPABASE_SECRET_KEYS") || "{}"), env = { url: D.env.get("SUPABASE_URL"), chave: novas.default || D.env.get("SUPABASE_SERVICE_ROLE_KEY") };
  D.serve((q: Request) => responde(q, env).catch((e: Error) => { console.error(e.message); return diz({ erro: "falhou" }, 500); }));
}
