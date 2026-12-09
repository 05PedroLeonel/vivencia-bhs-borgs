// Criptografia com WebCrypto (nativa do navegador e do Node): AES-GCM 256, PBKDF2, HKDF,
// ECDSA P-256 (assinaturas) e ECDH P-256 (canal privado membro <-> líderes).
import { b64u, deB64u, utf8, type Bytes } from "./b64.ts";

const subtle = globalThis.crypto.subtle;
const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;
const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;

export function aleatorio(n: number): Bytes {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

/** Identificador aleatório curto, seguro para tópicos MQTT e chaves de documento. */
export function idAleatorio(bytes = 9): string {
  return b64u(aleatorio(bytes));
}

export async function sha256(dados: Bytes): Promise<Bytes> {
  return new Uint8Array(await subtle.digest("SHA-256", dados));
}

export async function hkdfAes(ikm: Bytes, sal: Bytes, info: string): Promise<CryptoKey> {
  const base = await subtle.importKey("raw", ikm, "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: sal, info: utf8(info) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function pbkdf2Aes(senha: string, sal: Bytes, iteracoes: number): Promise<CryptoKey> {
  const base = await subtle.importKey("raw", utf8(senha.normalize("NFC")), "PBKDF2", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteracoes },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export interface Cifrado {
  iv: string;
  ct: string;
}

export async function cifrar(chave: CryptoKey, dados: Bytes, aad: string): Promise<Cifrado> {
  const iv = aleatorio(12);
  const ct = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8(aad) }, chave, dados);
  return { iv: b64u(iv), ct: b64u(new Uint8Array(ct)) };
}

export async function decifrar(chave: CryptoKey, c: Cifrado, aad: string): Promise<Bytes> {
  const pt = await subtle.decrypt(
    { name: "AES-GCM", iv: deB64u(c.iv), additionalData: utf8(aad) },
    chave,
    deB64u(c.ct),
  );
  return new Uint8Array(pt);
}

export interface ParChaves {
  priv: JsonWebKey;
  pub: JsonWebKey;
}

export const pubCanonica = (k: JsonWebKey): JsonWebKey => ({ kty: "EC", crv: "P-256", x: k.x, y: k.y });
const privCanonica = (k: JsonWebKey): JsonWebKey => ({
  kty: "EC",
  crv: "P-256",
  x: k.x,
  y: k.y,
  d: k.d,
});

async function gerar(alg: typeof ECDSA | typeof ECDH, usos: KeyUsage[]): Promise<ParChaves> {
  const par = (await subtle.generateKey(alg, true, usos)) as CryptoKeyPair;
  const priv = await subtle.exportKey("jwk", par.privateKey);
  const pub = await subtle.exportKey("jwk", par.publicKey);
  return { priv: privCanonica(priv), pub: pubCanonica(pub) };
}

export const gerarParAssinatura = () => gerar(ECDSA, ["sign", "verify"]);
export const gerarParDh = () => gerar(ECDH, ["deriveBits"]);

export const importarAssinaturaPriv = (k: JsonWebKey) =>
  subtle.importKey("jwk", privCanonica(k), ECDSA, false, ["sign"]);
export const importarAssinaturaPub = (k: JsonWebKey) =>
  subtle.importKey("jwk", pubCanonica(k), ECDSA, false, ["verify"]);
export const importarDhPriv = (k: JsonWebKey) =>
  subtle.importKey("jwk", privCanonica(k), ECDH, false, ["deriveBits"]);
export const importarDhPub = (k: JsonWebKey) =>
  subtle.importKey("jwk", pubCanonica(k), ECDH, false, []);

export async function assinar(chave: CryptoKey, dados: Bytes): Promise<string> {
  const sig = await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, chave, dados);
  return b64u(new Uint8Array(sig));
}

export async function verificar(chave: CryptoKey, assinatura: string, dados: Bytes): Promise<boolean> {
  try {
    return await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, chave, deB64u(assinatura), dados);
  } catch {
    return false;
  }
}

/** Chave AES do canal entre dois pares ECDH (igual dos dois lados). */
export async function canalCompartilhado(
  priv: CryptoKey,
  pub: CryptoKey,
  sal: Bytes,
  info: string,
): Promise<CryptoKey> {
  const bits = await subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
  return hkdfAes(new Uint8Array(bits), sal, info);
}

/** Impressão digital estável de uma chave pública P-256 (independe da ordem do JWK). */
export function impressaoDigital(pub: JsonWebKey): Promise<Bytes> {
  return sha256(utf8(`P-256|${pub.x}|${pub.y}`));
}
