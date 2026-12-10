// Oscar da equipe: categorias, participantes, estado ao vivo, votos e resultados (funções puras).
//
// Documentos:
// - cont (organizadores; toda a sala lê): "cat:<id>" categoria, "pessoa:<id>" participante sem celular
//   (a foto fica em img/<id>) e "ajustes".
// - vivo/cerimonia (organizadores; toda a sala lê): "estado" (fase, categoria, indicados, rodada, fim) e
//   "votantes" (quantas pessoas já votaram na rodada aberta: só o número, nunca em quem).
// - priv/<pid> (o membro; só ele e os organizadores leem): "v:<rodada>" = { ids } (quantos a rodada deixar).
// - gab/oscar (só organizadores): "p:<categoria>" = resultado apurado que ainda não foi revelado.
// - placar (organizadores; toda a sala lê): "r:<categoria>" = resultado revelado (telão, mural e cards).
import { comPrefixo, valor, type Doc } from "./doc.ts";
import { PADRAO, SUGESTOES } from "./sugestoes.ts";

export const ID_VIVO = "cerimonia";
export const ID_GAB = "oscar";

// ---------------------------------------------------------------------------
// Categorias

/** Como saem os indicados de uma categoria. */
export type Modo = "pessoal" | "lider" | "todos";
export const MODOS: Modo[] = ["pessoal", "lider", "todos"];
export const ROTULOS_MODO: Record<Modo, string> = {
  pessoal: "O pessoal indica",
  lider: "Os organizadores escolhem",
  todos: "Todo mundo concorre",
};
export const DICAS_MODO: Record<Modo, string> = {
  pessoal: "O pessoal escolhe pelo celular. Com mais de 1 indicado nos Ajustes, os mais indicados vão para a votação final.",
  lider: "Os organizadores escolhem os indicados e todo mundo vota.",
  todos: "Sem indicação: todo mundo concorre numa votação só.",
};

export const LIMITES = { titulo: 60, descricao: 160, nome: 32, indicados: 8 };

export interface Categoria {
  id: string;
  titulo: string;
  descricao: string;
  ordem: number;
  modo: Modo;
  /** quando a imagem da categoria foi trocada (sem imagem: ausente) */
  img?: number;
}

/** Onde fica a imagem da categoria (documento img/<id>, escrito pelos organizadores). */
export const idImagemCategoria = (catId: string) => `cat-${catId}`;

const texto = (x: unknown, max: number): x is string => typeof x === "string" && x.trim().length > 0 && x.length <= max;

export function categoriaValida(c: unknown): c is Categoria {
  const x = c as Categoria;
  return (
    !!x &&
    texto(x.id, 40) &&
    texto(x.titulo, LIMITES.titulo) &&
    typeof x.descricao === "string" &&
    x.descricao.length <= LIMITES.descricao &&
    typeof x.ordem === "number" &&
    MODOS.includes(x.modo) &&
    (x.img === undefined || x.img === null || typeof x.img === "number")
  );
}

export function categorias(cont: Doc | undefined): Categoria[] {
  return comPrefixo<Categoria>(cont, "cat:")
    .map((i) => i.valor)
    .filter(categoriaValida)
    .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

// ---------------------------------------------------------------------------
// Participantes sem celular (os organizadores adicionam)

export interface PessoaExtra {
  id: string;
  nome: string;
  cor: string;
  criadoEm: number;
}

export const ehExtra = (id: string) => id.startsWith("x-");

export function pessoasExtras(cont: Doc | undefined): PessoaExtra[] {
  return comPrefixo<PessoaExtra>(cont, "pessoa:")
    .map((i) => i.valor)
    .filter((p) => !!p && texto(p.id, 40) && ehExtra(p.id) && texto(p.nome, LIMITES.nome) && typeof p.cor === "string")
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// ---------------------------------------------------------------------------
// Ajustes

export interface Ajustes {
  /** pode indicar e votar em si mesmo */
  votoProprio: boolean;
  segIndicacao: number;
  segVotacao: number;
  segDiscurso: number;
  /**
   * quantos indicados saem da indicação do pessoal (de 1 a 5). Com 1, não tem indicação nem votação final:
   * uma votação só com todo mundo já decide. Com 2 ou mais, quem empata no corte entra junto.
   */
  indicados: number;
  /** em quantas pessoas cada um vota na indicação ou na votação com todo mundo (de 1 a 3; a final é sempre 1) */
  escolhas: number;
  /** membros veem a lista de categorias antes */
  mostrarCategorias: boolean;
}

export const AJUSTES_PADRAO: Ajustes = {
  votoProprio: false,
  segIndicacao: 45,
  segVotacao: 30,
  segDiscurso: 30,
  indicados: 3,
  escolhas: 1,
  mostrarCategorias: false,
};

const inteiro = (x: unknown, min: number, max: number, padrao: number) =>
  typeof x === "number" && Number.isFinite(x) ? Math.max(min, Math.min(max, Math.round(x))) : padrao;

export function ajustes(cont: Doc | undefined): Ajustes {
  const a = valor<Partial<Ajustes>>(cont, "ajustes") ?? {};
  return {
    votoProprio: typeof a.votoProprio === "boolean" ? a.votoProprio : AJUSTES_PADRAO.votoProprio,
    segIndicacao: inteiro(a.segIndicacao, 10, 600, AJUSTES_PADRAO.segIndicacao),
    segVotacao: inteiro(a.segVotacao, 10, 600, AJUSTES_PADRAO.segVotacao),
    segDiscurso: inteiro(a.segDiscurso, 10, 300, AJUSTES_PADRAO.segDiscurso),
    indicados: inteiro(a.indicados, 1, 5, AJUSTES_PADRAO.indicados),
    escolhas: inteiro(a.escolhas, 1, 3, AJUSTES_PADRAO.escolhas),
    mostrarCategorias:
      typeof a.mostrarCategorias === "boolean" ? a.mostrarCategorias : AJUSTES_PADRAO.mostrarCategorias,
  };
}

// ---------------------------------------------------------------------------
// Estado ao vivo

export type Fase =
  | "tapete" // passarela: telão com as fotos e o QR para entrar
  | "categoria" // telão mostra a categoria
  | "indicacao" // cada um indica (quantos os Ajustes mandarem)
  | "indicados" // telão mostra os indicados
  | "votacao" // cada um vota em um indicado
  | "apuracao" // votação encerrada; organizador vê o resultado e revela quando quiser
  | "revelacao" // telão faz a animação do vencedor
  | "discurso" // cronômetro do discurso
  | "mural"; // todos os vencedores

export const ROTULOS_FASE: Record<Fase, string> = {
  tapete: "Passarela",
  categoria: "Apresentando a categoria",
  indicacao: "Indicação aberta",
  indicados: "Indicados na tela",
  votacao: "Votação aberta",
  apuracao: "Votação encerrada",
  revelacao: "Vencedor revelado",
  discurso: "Tempo de discurso",
  mural: "Mural dos vencedores",
};

const FASES: Fase[] = [
  "tapete",
  "categoria",
  "indicacao",
  "indicados",
  "votacao",
  "apuracao",
  "revelacao",
  "discurso",
  "mural",
];

export interface Estado {
  fase: Fase;
  cat: string | null;
  indicados: string[];
  /** rodada de indicação ou votação aberta (os votos ficam em "v:<rodada>") */
  rodada: string | null;
  /** fim da contagem regressiva (relógio de quem abriu) */
  fim: number | null;
  /** duração total da contagem, em segundos (com o tempo extra) */
  seg: number | null;
  /** aparelho que abriu a rodada: ele encerra sozinho quando o tempo acaba */
  por: string | null;
  /** em quantas pessoas cada um vota na rodada aberta (definido quando ela abre) */
  escolhas: number | null;
  /** quando o estado mudou (para as animações) */
  t: number;
}

export const ESTADO_INICIAL: Estado = {
  fase: "tapete",
  cat: null,
  indicados: [],
  rodada: null,
  fim: null,
  seg: null,
  por: null,
  escolhas: null,
  t: 0,
};

export function estadoDe(vivo: Doc | undefined): Estado {
  const e = valor<Partial<Estado>>(vivo, "estado");
  if (!e || !FASES.includes(e.fase as Fase)) return ESTADO_INICIAL;
  return {
    fase: e.fase as Fase,
    cat: typeof e.cat === "string" ? e.cat : null,
    indicados: Array.isArray(e.indicados)
      ? e.indicados.filter((x): x is string => typeof x === "string").slice(0, 200)
      : [],
    rodada: typeof e.rodada === "string" ? e.rodada : null,
    fim: typeof e.fim === "number" && Number.isFinite(e.fim) ? e.fim : null,
    seg: typeof e.seg === "number" && Number.isFinite(e.seg) && e.seg > 0 ? Math.min(e.seg, 3600) : null,
    por: typeof e.por === "string" ? e.por : null,
    escolhas:
      typeof e.escolhas === "number" && Number.isInteger(e.escolhas) && e.escolhas >= 1 && e.escolhas <= 3
        ? e.escolhas
        : null,
    t: typeof e.t === "number" ? e.t : 0,
  };
}

/** Quantas pessoas já votaram na rodada aberta (o organizador publica só o número). */
export function votantesDe(vivo: Doc | undefined, rodada: string | null): number {
  const v = valor<{ r?: unknown; n?: unknown }>(vivo, "votantes");
  return rodada && v && v.r === rodada && typeof v.n === "number" ? v.n : 0;
}

export const rodadaAberta = (e: Estado) => (e.fase === "indicacao" || e.fase === "votacao") && !!e.rodada;

/**
 * Quantas pessoas têm em quem votar na rodada. Sem voto em si mesmo, quem é a única opção não vota
 * (por exemplo, quando só tem um indicado): assim a rodada fecha sozinha quando os outros votarem.
 */
export function quantosPodemVotar(membros: string[], opcoes: string[], votoProprio: boolean): number {
  const unicas = new Set(opcoes);
  if (!unicas.size) return 0;
  if (votoProprio || unicas.size > 1) return membros.length;
  const [unica] = unicas;
  return membros.filter((pid) => pid !== unica).length;
}

/** Quantos nomes cada um escolhe na rodada aberta (rodada aberta antes desta versão: indicação 3, voto 1). */
export const maxEscolhas = (e: Estado) => e.escolhas ?? (e.fase === "indicacao" ? 3 : 1);

/**
 * A categoria é uma votação só, com todo mundo concorrendo: "Todo mundo concorre", ou "O pessoal indica" com
 * 1 indicado nos Ajustes (aí não tem indicação nem votação final; quem tiver mais votos ganha).
 */
export const votacaoUnica = (cat: Categoria | undefined, a: Ajustes) =>
  cat?.modo === "todos" || (cat?.modo === "pessoal" && a.indicados === 1);

// ---------------------------------------------------------------------------
// Votos

export interface Contagem {
  votos: Map<string, number>;
  votantes: number;
}

/**
 * Conta os votos de uma rodada. Cada pessoa vale uma vez; nomes repetidos, fora da lista ou acima do
 * limite são ignorados; voto em si mesmo só conta se os ajustes deixarem.
 */
export function contar(
  rodada: string,
  privs: Iterable<[string, Doc | undefined]>,
  validos: ReadonlySet<string>,
  opcoes: { max: number; votoProprio: boolean },
): Contagem {
  const votos = new Map<string, number>();
  let votantes = 0;
  for (const [pid, doc] of privs) {
    const v = valor<{ ids?: unknown }>(doc, `v:${rodada}`);
    if (!v || !Array.isArray(v.ids)) continue;
    const ids = [...new Set(v.ids.filter((x): x is string => typeof x === "string"))]
      .filter((id) => validos.has(id) && (opcoes.votoProprio || id !== pid))
      .slice(0, opcoes.max);
    if (!ids.length) continue;
    votantes++;
    for (const id of ids) votos.set(id, (votos.get(id) ?? 0) + 1);
  }
  return { votos, votantes };
}

/** Quem já tem voto válido na rodada (para o organizador avisar a cada um que o voto chegou). */
export function quemVotou(
  rodada: string,
  privs: Iterable<[string, Doc | undefined]>,
  validos: ReadonlySet<string>,
  votoProprio: boolean,
): string[] {
  const out: string[] = [];
  for (const [pid, doc] of privs) {
    const v = valor<{ ids?: unknown }>(doc, `v:${rodada}`);
    if (!v || !Array.isArray(v.ids)) continue;
    if (v.ids.some((id) => typeof id === "string" && validos.has(id) && (votoProprio || id !== pid))) out.push(pid);
  }
  return out;
}

/** Grupos de quem recebeu voto, do mais votado para o menos; quem empatou fica no mesmo grupo. */
function gruposComVoto(c: Contagem): string[][] {
  const ids = [...c.votos.keys()].filter((id) => (c.votos.get(id) ?? 0) > 0).sort();
  return gruposPorVotos(ids, (id) => c.votos.get(id) ?? 0);
}

/**
 * Os mais indicados, sem desempate: quem empata no corte entra junto. Se o grupo empatado no corte passar do
 * "limite", ele fica de fora inteiro (ninguém empatado entra no lugar de outro); se não sobrar ninguém, entram todos.
 */
export function maisVotados(c: Contagem, n: number, limite = 8): string[] {
  const escolhidos: string[][] = [];
  let total = 0;
  for (const g of gruposComVoto(c)) {
    if (total >= n) break;
    escolhidos.push(g);
    total += g.length;
  }
  while (total > limite && escolhidos.length > 1) total -= escolhidos.pop()!.length;
  return escolhidos.flat();
}

/**
 * Quem fica guardado no resultado de uma votação com muita gente (o telão mostra até "limite" barras), sem
 * desempate: os vencedores sempre; depois, grupos inteiros de empatados, enquanto couberem.
 */
export function guardarMaisVotados(c: Contagem, vencedores: string[], limite = 8): string[] {
  const out = [...vencedores];
  const ja = new Set(vencedores);
  for (const g of gruposComVoto(c)) {
    const novos = g.filter((id) => !ja.has(id));
    if (!novos.length) continue;
    if (out.length + novos.length > limite) break;
    out.push(...novos);
    for (const id of novos) ja.add(id);
  }
  return out;
}

export function apurar(c: Contagem, indicados: string[]): { vencedores: string[]; empate: boolean } {
  let max = 0;
  for (const id of indicados) max = Math.max(max, c.votos.get(id) ?? 0);
  if (max === 0) return { vencedores: [], empate: false };
  const vencedores = indicados.filter((id) => (c.votos.get(id) ?? 0) === max);
  return { vencedores, empate: vencedores.length > 1 };
}

// ---------------------------------------------------------------------------
// Resultados

export interface Resultado {
  cat: string;
  vencedores: string[];
  indicados: string[];
  votos: Record<string, number>;
  /** quantas pessoas votaram */
  total: number;
  /** nomes na hora da apuração (se alguém sair da sala, o mural continua certo) */
  nomes: Record<string, string>;
  quando: number;
}

/** Um lugar da classificação: 1º, 2º... (empate divide o mesmo lugar). */
export interface Lugar {
  lugar: number;
  ids: string[];
  votos: number;
}

/** Agrupa por votos (mais votos primeiro); quem empatou fica no mesmo grupo. */
export function gruposPorVotos(ids: string[], votos: (id: string) => number): string[][] {
  const grupos = new Map<number, string[]>();
  for (const id of ids) {
    const v = votos(id);
    const g = grupos.get(v);
    if (g) g.push(id);
    else grupos.set(v, [id]);
  }
  return [...grupos.entries()].sort((a, b) => b[0] - a[0]).map(([, g]) => g);
}

const votosDe = (r: Resultado, id: string) => {
  const v = r.votos[id];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
};

/** Indicados que não receberam nenhum voto (aparecem sem lugar). */
export const semVotos = (r: Resultado): string[] => r.indicados.filter((id) => votosDe(r, id) <= 0);

/**
 * Classificação do resultado: 1º lugar, 2º lugar... Só ganha lugar quem recebeu voto. Quem tem os mesmos
 * votos divide o lugar (no 1º lugar, todos ganham) e o próximo vem logo depois (1º, 2º, 2º, 3º).
 */
export function classificacao(r: Resultado): Lugar[] {
  const comVoto = r.indicados.filter((id) => votosDe(r, id) > 0);
  return gruposPorVotos(comVoto, (id) => votosDe(r, id)).map((ids, i) => ({
    lugar: i + 1,
    ids,
    votos: votosDe(r, ids[0]),
  }));
}

/** Em que lugar a pessoa ficou (null se não concorreu). */
export function lugarDe(r: Resultado, id: string): number | null {
  for (const l of classificacao(r)) if (l.ids.includes(id)) return l.lugar;
  return null;
}

export function resultadoValido(r: unknown): r is Resultado {
  const x = r as Resultado;
  return (
    !!x &&
    typeof x.cat === "string" &&
    Array.isArray(x.vencedores) &&
    Array.isArray(x.indicados) &&
    !!x.votos &&
    typeof x.votos === "object" &&
    typeof x.total === "number"
  );
}

function resultadosCom(doc: Doc | undefined, prefixo: string): Map<string, Resultado> {
  const out = new Map<string, Resultado>();
  for (const i of comPrefixo<Resultado>(doc, prefixo)) if (resultadoValido(i.valor)) out.set(i.id, i.valor);
  return out;
}

/** Resultados já revelados (placar). */
export const resultados = (placar: Doc | undefined) => resultadosCom(placar, "r:");
/** Resultados apurados e ainda não revelados (só organizadores). */
export const pendentes = (gab: Doc | undefined) => resultadosCom(gab, "p:");

/** Porcentagem de cada indicado (cada pessoa vota uma vez na votação final). */
export function percentuais(r: Resultado): Record<string, number> {
  const soma = Math.max(
    r.total,
    r.indicados.reduce((n, id) => n + (r.votos[id] ?? 0), 0),
  );
  const out: Record<string, number> = {};
  for (const id of r.indicados) out[id] = soma ? Math.round(((r.votos[id] ?? 0) / soma) * 100) : 0;
  return out;
}

/** Próxima categoria sem resultado (depois da atual, ou a primeira que faltar). */
export function proximaCategoria(
  cats: Categoria[],
  reveladas: ReadonlySet<string>,
  atual: string | null,
): Categoria | null {
  const i = atual ? cats.findIndex((c) => c.id === atual) : -1;
  return (
    cats.slice(i + 1).find((c) => !reveladas.has(c.id)) ??
    cats.find((c) => !reveladas.has(c.id) && c.id !== atual) ??
    null
  );
}

// ---------------------------------------------------------------------------
// Conteúdo de uma sala nova

export function contInicial(): Record<string, unknown> {
  const out: Record<string, unknown> = { ajustes: AJUSTES_PADRAO };
  PADRAO.forEach((titulo, i) => {
    const s = SUGESTOES.find((x) => x.titulo === titulo);
    if (!s) return;
    const id = `p${i + 1}`;
    const c: Categoria = { id, titulo: s.titulo, descricao: s.descricao, ordem: (i + 1) * 10, modo: "pessoal" };
    out[`cat:${id}`] = c;
  });
  return out;
}
