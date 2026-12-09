// Tópicos MQTT da equipe. Todos ficam sob um prefixo derivado (hash) da chave do link,
// então não contêm nomes nem nada legível.

export type Tipo =
  | "cfg" // configuração: chaves dos organizadores, cofres das senhas, sala, zeramento, validade (salas temporárias)
  | "cont" // programação: ordem dos temas, regras de inscrição, placar visível
  | "aprov" // aprovações das inscrições (por tema e sessão) e membros removidos
  | "grupos" // grupos (opcionais) e em que grupo cada membro está
  | "placar" // pontos calculados pelos organizadores (público na equipe)
  | "tema" // um tema: capa, palestrante, horário, vagas e passos (sem as respostas certas)
  | "vivo" // sessão ao vivo de um tema: estado, passo atual, respostas reveladas
  | "img" // imagem enviada pelos organizadores (capa de tema ou de passo)
  | "pres" // presença online (não fica retido)
  | "gab" // só organizadores: respostas certas e preparadas de um tema, senha da sala
  | "perfil" // perfil público do membro: nome, cor, foto e inscrições
  | "priv" // respostas do membro (só ele e os organizadores leem)
  | "lider"; // dos organizadores para um membro: acertos marcados e pontos extras (só ele e os organizadores leem)

export interface Classificado {
  tipo: Tipo;
  pid?: string;
  /** id do tema, da imagem ou do gabarito */
  id?: string;
}

const SEGMENTO = /^[A-Za-z0-9_-]{1,40}$/;

export function topicos(base: string) {
  return {
    base,
    cfg: `${base}/cfg`,
    cont: `${base}/cont`,
    aprov: `${base}/aprov`,
    grupos: `${base}/grupos`,
    placar: `${base}/placar`,
    pres: `${base}/pres`,
    tema: (id: string) => `${base}/tema/${id}`,
    vivo: (id: string) => `${base}/vivo/${id}`,
    img: (id: string) => `${base}/img/${id}`,
    gab: (id: string) => `${base}/gab/${id}`,
    perfil: (pid: string) => `${base}/perfil/${pid}`,
    priv: (pid: string) => `${base}/priv/${pid}`,
    lider: (pid: string) => `${base}/lider/${pid}`,
  };
}
export type Topicos = ReturnType<typeof topicos>;

export function classificar(base: string, topico: string): Classificado | null {
  if (!topico.startsWith(base + "/")) return null;
  const p = topico.slice(base.length + 1).split("/");
  if (!p.every((s) => SEGMENTO.test(s))) return null;
  switch (p[0]) {
    case "cfg":
    case "cont":
    case "aprov":
    case "grupos":
    case "placar":
    case "pres":
      return p.length === 1 ? { tipo: p[0] } : null;
    case "tema":
    case "vivo":
    case "img":
    case "gab":
      return p.length === 2 ? { tipo: p[0], id: p[1] } : null;
    case "perfil":
    case "priv":
    case "lider":
      return p.length === 2 ? { tipo: p[0], pid: p[1] } : null;
  }
  return null;
}

/** Tipos escritos e assinados pelos organizadores. */
export const TIPOS_LIDER: ReadonlySet<Tipo> = new Set([
  "cfg",
  "cont",
  "aprov",
  "grupos",
  "placar",
  "tema",
  "vivo",
  "img",
  "gab",
  "lider",
]);
/** Tipos escritos e assinados pelo próprio membro. */
export const TIPOS_JOGADOR: ReadonlySet<Tipo> = new Set(["perfil", "priv"]);
/** Tipos cifrados com a chave da equipe (todo mundo da equipe lê). */
export const TIPOS_PUBLICOS: ReadonlySet<Tipo> = new Set([
  "cfg",
  "cont",
  "aprov",
  "grupos",
  "placar",
  "tema",
  "vivo",
  "img",
  "perfil",
  "pres",
]);
