// Entrega /m/CODIGO com a capa daquela memória no cartão do WhatsApp. O GitHub Pages não faz uma capa por link.
// Não guarda nada e não tem senha nenhuma: pergunta à função "memoria" e devolve a página de sempre, m/index.html.
const PAGINA = "https://aliceborgesneves-wq.github.io/listinha/m/";
const FUNCAO = "https://mikirffifhgifjmlbubu.supabase.co/functions/v1/memoria";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export default {
  async fetch(req, env = {}) {
    const u = new URL(req.url), m = /^\/m\/([0-9a-f]{24})(\/capa\.jpg)?$/.exec(u.pathname), funcao = env.FUNCAO || FUNCAO, pagina = env.PAGINA || PAGINA;
    if (!m || !["GET", "HEAD"].includes(req.method)) return new Response("Não encontrei esta página.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    if (m[2]) return fetch(`${funcao}?c=${m[1]}&so=capa`);
    const [p, r] = await Promise.all([fetch(pagina), fetch(`${funcao}?c=${m[1]}&so=cartao`).catch(() => null)]);
    if (!p.ok) return new Response("A Listinha não respondeu. Tenta de novo daqui a pouco.", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
    const d = r?.ok ? await r.json() : null, dia = d?.data?.split("-").map(Number);
    const og = d ? `<title>${esc(d.titulo)}</title>` + Object.entries({ title: d.titulo, description: [`${d.n} ${d.n === 1 ? "foto" : "fotos"}`, dia && `${dia[2]} de ${MES[dia[1] - 1]} de ${dia[0]}`].filter(Boolean).join(", "), url: `${u.origin}/m/${m[1]}`, type: "website", site_name: "Listinha", image: `${u.origin}/m/${m[1]}/capa.jpg`, "image:width": 1080, "image:height": 1080 }).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`).join("") : "";
    const html = (await p.text()).replace("<head>", () => `<head><base href="${esc(pagina)}">`).replace(/<!--cartao-->[^]*?<!--fim-->/, x => og || x);
    return new Response(html, { status: r?.status === 404 ? 404 : 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" } });
  },
};
