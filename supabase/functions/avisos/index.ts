// Manda para os celulares os avisos que já estão na hora. Quem chama é o banco, de minuto em minuto, e só quando há o que mandar.
// O que chega aqui de fora não escolhe nada: sem a senha do banco (x-avisos), claim_pushes recusa.
import { assina, cifra, type Vapid } from "./push.ts";
type Aviso = { title: string; body: string; go: string; kind: string; endpoint: string; p256dh: string; auth: string };
type Env = { url: string; chave: string; vapid: Vapid; manda?: typeof fetch };

export async function responde(req: Request, env: Env): Promise<Response> {
  const senha = req.headers.get("x-avisos") || "";
  if (req.method !== "POST" || !senha) return new Response(null, { status: 403 });
  const rpc = (nome: string, body: unknown) => fetch(`${env.url}/rest/v1/rpc/${nome}`, { method: "POST", headers: { apikey: env.chave, ...(env.chave.startsWith("sb_") ? {} : { authorization: "Bearer " + env.chave }), "content-type": "application/json" }, body: JSON.stringify(body) });
  const r = await rpc("claim_pushes", { p_token: senha });
  if (!r.ok) { console.error("pegar avisos", r.status); return new Response(null, { status: r.status === 403 || r.status === 401 ? 403 : 502 }); }
  const avisos: Aviso[] = await r.json(), mortos: string[] = [], manda = env.manda || fetch; let foram = 0;
  const um = async (a: Aviso) => {
    // O formato com web_push 8030 aparece no iPhone sem depender do app; nos outros celulares quem lê é o grupos/sw.js.
    const body = await cifra(JSON.stringify({ web_push: 8030, notification: { title: a.title, body: a.body, lang: "pt-BR", navigate: `${env.vapid.site}#ir/${a.go}`, tag: a.go || a.kind } }), a.p256dh, a.auth);
    const headers = { authorization: await assina(a.endpoint, env.vapid), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: a.kind === "voltar" ? "21600" : "86400", urgency: a.kind === "voltar" ? "low" : "normal" };
    for (let vez = 0; vez < 2; vez++) {
      const p = await manda(a.endpoint, { method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(10000) }).catch(() => null);
      if (p?.ok) { foram++; return; }
      if (p?.status === 404 || p?.status === 410) { mortos.push(a.endpoint); return; }
      if (p && p.status < 500 && p.status !== 429) { console.error("recusado", new URL(a.endpoint).host, p.status); return; }
      if (!vez) await new Promise((ok) => setTimeout(ok, 1500));
    }
    console.error("sem resposta", new URL(a.endpoint).host);
  };
  for (let i = 0; i < avisos.length; i += 20) await Promise.all(avisos.slice(i, i + 20).map((a) => um(a).catch((e) => console.error("aviso", e.message))));
  if (mortos.length) await rpc("forget_pushes", { p_endpoints: [...new Set(mortos)] });
  return Response.json({ foram, mortos: mortos.length });
}

const D = (globalThis as any).Deno;
if (D) {
  const novas = JSON.parse(D.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const env = { url: D.env.get("SUPABASE_URL"), chave: novas.default || D.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    vapid: { publica: D.env.get("VAPID_PUBLICA"), privada: D.env.get("VAPID_PRIVADA"), site: "https://aliceborgesneves-wq.github.io/listinha/grupos/" } };
  D.serve((q: Request) => responde(q, env).catch((e: Error) => { console.error(e.message); return new Response(null, { status: 500 }); }));
}
