// Envelope que viaja pelos relays: documento cifrado (AES-GCM, tópico como dado associado)
// e assinado (ECDSA) por quem tem o direito de escrever naquele tópico.
import { deUtf8, utf8 } from "./b64.ts";
import * as C from "./crypto.ts";
import { docValido, type Doc } from "./doc.ts";

export interface Envelope {
  v: 1;
  id: string;
  iv: string;
  ct: string;
  sig: string;
}

/** Os relays públicos aceitam ~100 KB por mensagem retida; ficamos abaixo disso. */
export const LIMITE_ENVELOPE = 90_000;

const B64 = /^[A-Za-z0-9_-]+$/;

export function envelopeValido(x: unknown): x is Envelope {
  if (!x || typeof x !== "object") return false;
  const e = x as Record<string, unknown>;
  return (
    e.v === 1 &&
    typeof e.id === "string" &&
    e.id.length <= 40 &&
    typeof e.iv === "string" &&
    e.iv.length === 16 &&
    B64.test(e.iv) &&
    typeof e.ct === "string" &&
    e.ct.length <= 200_000 &&
    B64.test(e.ct) &&
    typeof e.sig === "string" &&
    e.sig.length <= 100 &&
    B64.test(e.sig)
  );
}

const dadosAssinados = (topico: string, iv: string, ct: string) => utf8(`${topico}|${iv}|${ct}`);

export async function selar(topico: string, doc: Doc, chave: CryptoKey, assinante: CryptoKey): Promise<Envelope> {
  const { iv, ct } = await C.cifrar(chave, utf8(JSON.stringify(doc)), topico);
  const sig = await C.assinar(assinante, dadosAssinados(topico, iv, ct));
  return { v: 1, id: C.idAleatorio(), iv, ct, sig };
}

export function verificarEnvelope(topico: string, env: Envelope, verificador: CryptoKey): Promise<boolean> {
  return C.verificar(verificador, env.sig, dadosAssinados(topico, env.iv, env.ct));
}

export async function abrirEnvelope(topico: string, env: Envelope, chave: CryptoKey): Promise<Doc | null> {
  try {
    const doc: unknown = JSON.parse(deUtf8(await C.decifrar(chave, env, topico)));
    return docValido(doc) ? doc : null;
  } catch {
    return null;
  }
}
