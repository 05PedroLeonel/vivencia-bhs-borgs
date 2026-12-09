// Participantes vistos de qualquer aparelho: membros (perfil público) e pessoas sem celular.
import { valor, type Doc } from "./doc.ts";
import type { PessoaExtra } from "./oscar.ts";

export interface PerfilPublico {
  nome: string;
  cor: string;
  criadoEm: number;
}

export interface Participante {
  id: string;
  nome: string;
  cor: string;
  foto: string | null;
  /** adicionado pelos organizadores (não tem celular na sala: concorre, mas não vota) */
  extra: boolean;
  criadoEm: number;
  visto?: number;
}

export function fotoValida(x: unknown): string | null {
  return typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 60_000
    ? x
    : null;
}

export function membroDe(pid: string, perfil: Doc | undefined): Participante {
  const p = valor<PerfilPublico>(perfil, "p");
  return {
    id: pid,
    nome: typeof p?.nome === "string" && p.nome.trim() ? p.nome : "Participante",
    cor: typeof p?.cor === "string" ? p.cor : "#1CE766",
    foto: fotoValida(valor(perfil, "foto")),
    extra: false,
    criadoEm: typeof p?.criadoEm === "number" ? p.criadoEm : 0,
    visto: valor<number>(perfil, "visto"),
  };
}

export function extraDe(p: PessoaExtra, foto: string | null): Participante {
  return { id: p.id, nome: p.nome, cor: p.cor, foto: fotoValida(foto), extra: true, criadoEm: p.criadoEm };
}

export const porNome = (a: Participante, b: Participante) => a.nome.localeCompare(b.nome, "pt-BR");
