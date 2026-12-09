// Tópicos MQTT da equipe. Todos ficam sob um prefixo derivado (hash) da chave do link,
// então não contêm nomes nem nada legível.

export type Tipo =
  | "cfg" // configuração: chaves dos organizadores, cofres das senhas, nome da equipe
  | "cont" // ajustes gerais da equipe
  | "aprov" // membros removidos
  | "sem" // seminário das sextas: pessoas, temas, datas e o sorteio
  | "amigo" // amigo oculto / amigolate: regras, inscrições abertas, sorteio feito, revelação
  | "voto" // votação da confraternização: pergunta, opções, estado e resultado
  | "roleta" // roleta do almoço: lugares e o último sorteado
  | "palco" // o que o telão está mostrando agora
  | "reuniao" // uma reunião interativa: título e perguntas (sem as respostas certas do quiz)
  | "vivo" // reunião ao vivo: pergunta da vez, resultados mostrados, ranking
  | "gab" // só organizadores: respostas certas do quiz de uma reunião
  | "pres" // presença online (não fica retido)
  | "perfil" // perfil público do membro: nome, cor, foto, amigo oculto (participa e lista de desejos)
  | "priv" // respostas e votos do membro (só ele e os organizadores leem)
  | "lider"; // dos organizadores para um membro: quem ele tirou no amigo oculto (só ele e os organizadores leem)

export interface Classificado {
  tipo: Tipo;
  pid?: string;
  /** id da reunião ou do gabarito */
  id?: string;
}

const SEGMENTO = /^[A-Za-z0-9_-]{1,40}$/;

export function topicos(base: string) {
  return {
    base,
    cfg: `${base}/cfg`,
    cont: `${base}/cont`,
    aprov: `${base}/aprov`,
    sem: `${base}/sem`,
    amigo: `${base}/amigo`,
    voto: `${base}/voto`,
    roleta: `${base}/roleta`,
    palco: `${base}/palco`,
    pres: `${base}/pres`,
    reuniao: (id: string) => `${base}/reuniao/${id}`,
    vivo: (id: string) => `${base}/vivo/${id}`,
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
    case "sem":
    case "amigo":
    case "voto":
    case "roleta":
    case "palco":
    case "pres":
      return p.length === 1 ? { tipo: p[0] } : null;
    case "reuniao":
    case "vivo":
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
  "sem",
  "amigo",
  "voto",
  "roleta",
  "palco",
  "reuniao",
  "vivo",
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
  "sem",
  "amigo",
  "voto",
  "roleta",
  "palco",
  "reuniao",
  "vivo",
  "perfil",
  "pres",
]);
