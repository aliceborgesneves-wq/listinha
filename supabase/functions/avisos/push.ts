// Web Push sem biblioteca: cifra o aviso para um aparelho (RFC 8291, aes128gcm) e assina o pedido (VAPID, RFC 8292).
const T = new TextEncoder();
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cola = (...ps: Uint8Array[]) => { const r = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of ps) { r.set(p, i); i += p.length; } return r; };
const S = crypto.subtle, EC = { name: "ECDH", namedCurve: "P-256" };
async function hkdf(sal: Uint8Array, chave: Uint8Array, info: Uint8Array, n: number) {
  const k = await S.importKey("raw", chave, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal, info }, k, n * 8));
}
// par e sal só vêm de fora no teste com o exemplo da norma.
export async function cifra(texto: string, p256dh: string, auth: string, par?: CryptoKeyPair, sal = crypto.getRandomValues(new Uint8Array(16))) {
  const dele = deB64(p256dh); par ??= await S.generateKey(EC, true, ["deriveBits"]) as CryptoKeyPair;
  const meu = new Uint8Array(await S.exportKey("raw", par.publicKey));
  const junto = new Uint8Array(await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", dele, EC, false, []) }, par.privateKey, 256));
  const ikm = await hkdf(deB64(auth), junto, cola(T.encode("WebPush: info\0"), dele, meu), 32);
  const chave = await S.importKey("raw", await hkdf(sal, ikm, T.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const nonce = await hkdf(sal, ikm, T.encode("Content-Encoding: nonce\0"), 12);
  const corpo = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv: nonce }, chave, cola(T.encode(texto), new Uint8Array([2]))));
  return cola(sal, new Uint8Array([0, 0, 16, 0, meu.length]), meu, corpo);
}
export type Vapid = { publica: string; privada: string; site: string };
export async function novasChaves() {
  const k = await S.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return { publica: b64(await S.exportKey("raw", k.publicKey)), privada: (await S.exportKey("jwk", k.privateKey)).d! };
}
export async function assina(endpoint: string, v: Vapid) {
  const p = deB64(v.publica), chave = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: b64(p.slice(1, 33)), y: b64(p.slice(33)), d: v.privada }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const parte = (o: unknown) => b64(T.encode(JSON.stringify(o)));
  const t = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: v.site });
  return `vapid t=${t}.${b64(await S.sign({ name: "ECDSA", hash: "SHA-256" }, chave, T.encode(t)))}, k=${v.publica}`;
}
