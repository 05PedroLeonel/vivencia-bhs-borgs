// Bytes, base64url e UTF-8. Sem dependências: roda no navegador e no Node (testes/scripts).

export type Bytes = Uint8Array<ArrayBuffer>;

export function b64u(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function deB64u(s: string): Bytes {
  if (typeof s !== "string" || !/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("base64url inválido");
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

export const utf8 = (s: string): Bytes => codificador.encode(s) as Bytes;
export const deUtf8 = (b: Uint8Array): string => decodificador.decode(b);
export const hex = (b: Uint8Array): string =>
  Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");

export function juntar(...partes: Uint8Array[]): Bytes {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of partes) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Comparação em tempo constante. */
export function iguais(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
