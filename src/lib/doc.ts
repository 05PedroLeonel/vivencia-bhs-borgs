// Documento replicado "último que escreveu vence" (LWW) por chave.
// Cada entrada guarda [momento, autor, valor]; valor null = apagado.
// Mesclar é comutativo e idempotente: aparelhos convergem não importa a ordem das mensagens.

export type Entrada = [t: number, por: string, v: unknown];
export type Doc = Record<string, Entrada>;

const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);
const UM_DIA = 86_400_000;
let ultimo = 0;

/** Relógio lógico híbrido: nunca anda para trás e acompanha relógios adiantados de outros aparelhos. */
export function agora(): number {
  const t = Math.max(Date.now(), ultimo + 1);
  ultimo = t;
  return t;
}

export function observar(t: number): void {
  if (t > ultimo && t - Date.now() < UM_DIA) ultimo = t;
}

export function maisNova(a: Entrada | undefined, b: Entrada | undefined): boolean {
  if (!a) return false;
  if (!b) return true;
  return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
}

export function mesclar(local: Doc, recebido: Doc): { doc: Doc; mudou: boolean; novas: string[] } {
  const doc: Doc = { ...local };
  const novas: string[] = [];
  for (const k of Object.keys(recebido)) {
    if (maisNova(recebido[k], doc[k])) {
      doc[k] = recebido[k];
      novas.push(k);
      observar(recebido[k][0]);
    }
  }
  return { doc, mudou: novas.length > 0, novas };
}

/** `b` está atrás de `a`? (falta alguma entrada de `a`, ou tem uma versão mais velha) */
export function atrasado(b: Doc, a: Doc): boolean {
  for (const k of Object.keys(a)) if (maisNova(a[k], b[k])) return true;
  return false;
}

export function revisao(doc: Doc | undefined): number {
  let r = 0;
  if (doc) for (const k of Object.keys(doc)) if (doc[k][0] > r) r = doc[k][0];
  return r;
}

export function valor<T>(doc: Doc | undefined, chave: string): T | undefined {
  const e = doc?.[chave];
  return e && e[2] !== null && e[2] !== undefined ? (e[2] as T) : undefined;
}

export function quando(doc: Doc | undefined, chave: string): number | undefined {
  const e = doc?.[chave];
  return e && e[2] !== null ? e[0] : undefined;
}

export interface ItemDoc<T> {
  chave: string;
  id: string;
  valor: T;
  t: number;
}

export function comPrefixo<T>(doc: Doc | undefined, prefixo: string): ItemDoc<T>[] {
  const out: ItemDoc<T>[] = [];
  if (!doc) return out;
  for (const k of Object.keys(doc)) {
    if (!k.startsWith(prefixo)) continue;
    const e = doc[k];
    if (e[2] === null || e[2] === undefined) continue;
    out.push({ chave: k, id: k.slice(prefixo.length), valor: e[2] as T, t: e[0] });
  }
  return out;
}

export function docValido(x: unknown): x is Doc {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const chaves = Object.keys(x);
  if (chaves.length > 5000) return false;
  for (const k of chaves) {
    if (k.length > 160 || PROIBIDAS.has(k)) return false;
    const e = (x as Record<string, unknown>)[k];
    if (
      !Array.isArray(e) ||
      e.length !== 3 ||
      typeof e[0] !== "number" ||
      !Number.isFinite(e[0]) ||
      typeof e[1] !== "string" ||
      e[1].length > 64
    )
      return false;
  }
  return true;
}
