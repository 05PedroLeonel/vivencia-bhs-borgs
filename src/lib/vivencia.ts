// Leitura dos documentos da equipe e as contas que não dependem da tela: sorteios, votos,
// respostas das reuniões, pontos do quiz. Tudo puro (sem rede), para dar para testar.
import { valor, type Doc } from "./doc.ts";

// ---------------------------------------------------------------------------
// Utilidades

/** Gerador aleatório trocável (nos testes dá para fixar). */
export type Aleatorio = () => number;

export function aleatorioSeguro(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

export function embaralhar<T>(lista: readonly T[], rnd: Aleatorio = aleatorioSeguro): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const limpar = (s: unknown, max: number): string =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "";

const lista = (v: unknown, maxItens: number, maxTexto: number): string[] =>
  Array.isArray(v) ? v.map((x) => limpar(x, maxTexto)).filter(Boolean).slice(0, maxItens) : [];

export const idValido = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);

/** Entrada de um documento com o momento em que foi escrita. */
export function entrada<T>(doc: Doc | undefined, chave: string): { v: T; t: number } | null {
  const e = doc?.[chave];
  if (!e || e[2] === null || e[2] === undefined) return null;
  return { v: e[2] as T, t: e[0] };
}

// ---------------------------------------------------------------------------
// Membros

export interface Membro {
  pid: string;
  nome: string;
  cor: string;
  foto: string | null;
  criadoEm: number;
  /** amigo oculto do evento atual */
  amigo: { participa: boolean; desejos: string[] };
}

export function montarMembro(pid: string, perfil: Doc | undefined, eventoAmigo: string | null): Membro | null {
  const p = valor<{ nome?: unknown; cor?: unknown; criadoEm?: unknown }>(perfil, "p");
  if (!p) return null;
  const foto = valor<unknown>(perfil, "foto");
  const a = valor<{ ev?: unknown; participa?: unknown; desejos?: unknown }>(perfil, "amigo");
  const vale = !!a && !!eventoAmigo && a.ev === eventoAmigo;
  return {
    pid,
    nome: limpar(p.nome, 40) || "Sem nome",
    cor: typeof p.cor === "string" && /^#[0-9a-fA-F]{6}$/.test(p.cor) ? p.cor : "#1CE766",
    foto: typeof foto === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(foto) ? foto : null,
    criadoEm: typeof p.criadoEm === "number" ? p.criadoEm : 0,
    amigo: { participa: vale && a?.participa === true, desejos: vale ? lista(a?.desejos, 3, 80) : [] },
  };
}

// ---------------------------------------------------------------------------
// Seminário das sextas

export type ModoTema = "sortear" | "escolher";

export interface ItemSeminario {
  /** data ISO (aaaa-mm-dd) */
  d: string;
  /** quem apresenta */
  p: string;
  /** tema (sorteado junto, ou escolhido depois pela pessoa) */
  t?: string;
}

export interface Seminario {
  pessoas: string[];
  temas: string[];
  datas: string[];
  modo: ModoTema;
  sorteio: { id: string; itens: ItemSeminario[]; t: number } | null;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export function montarSeminario(doc: Doc | undefined): Seminario {
  const s = entrada<{ id?: unknown; itens?: unknown }>(doc, "sorteio");
  let sorteio: Seminario["sorteio"] = null;
  if (s && idValido(s.v.id) && Array.isArray(s.v.itens)) {
    const itens: ItemSeminario[] = [];
    for (const x of s.v.itens.slice(0, 60) as Array<{ d?: unknown; p?: unknown; t?: unknown }>) {
      if (typeof x?.d !== "string" || !DATA.test(x.d)) continue;
      const p = limpar(x.p, 40);
      if (!p) continue;
      const t = limpar(x.t, 80);
      itens.push(t ? { d: x.d, p, t } : { d: x.d, p });
    }
    sorteio = { id: s.v.id, itens, t: s.t };
  }
  return {
    pessoas: lista(valor(doc, "pessoas"), 80, 40),
    temas: lista(valor(doc, "temas"), 80, 80),
    datas: (Array.isArray(valor(doc, "datas")) ? (valor<unknown[]>(doc, "datas") ?? []) : [])
      .filter((d): d is string => typeof d === "string" && DATA.test(d))
      .slice(0, 60),
    modo: valor(doc, "modo") === "escolher" ? "escolher" : "sortear",
    sorteio,
  };
}

/** Próximas n sextas-feiras a partir de uma data (inclusive, se ela já for sexta). */
export function proximasSextas(inicio: Date, n: number): string[] {
  const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    d.setDate(d.getDate() + 7);
  }
  return out;
}

/**
 * Sorteia quem apresenta em cada data. Cada pessoa apresenta uma vez antes de alguém repetir;
 * se houver mais datas que pessoas, recomeça a roda (sem a mesma pessoa em duas datas seguidas).
 * No modo "sortear", os temas também são sorteados (sem repetir enquanto houver tema).
 */
export function sortearSeminario(
  pessoas: readonly string[],
  datas: readonly string[],
  temas: readonly string[],
  modo: ModoTema,
  rnd: Aleatorio = aleatorioSeguro,
): ItemSeminario[] {
  const gente = [...new Set(pessoas.map((p) => limpar(p, 40)).filter(Boolean))];
  if (!gente.length || !datas.length) return [];
  const ordem: string[] = [];
  while (ordem.length < datas.length) {
    const roda = embaralhar(gente, rnd);
    if (ordem.length && roda.length > 1 && roda[0] === ordem[ordem.length - 1]) [roda[0], roda[1]] = [roda[1], roda[0]];
    ordem.push(...roda);
  }
  const listaTemas = [...new Set(temas.map((t) => limpar(t, 80)).filter(Boolean))];
  let sacola: string[] = [];
  return [...datas].sort().map((d, i) => {
    const item: ItemSeminario = { d, p: ordem[i] };
    if (modo === "sortear" && listaTemas.length) {
      if (!sacola.length) sacola = embaralhar(listaTemas, rnd);
      item.t = sacola.pop();
    }
    return item;
  });
}

// ---------------------------------------------------------------------------
// Amigo oculto / amigolate

export type TipoAmigo = "oculto" | "amigolate";

export interface Amigo {
  /** evento atual (muda quando o organizador começa outro): a inscrição do membro vale só para ele */
  evento: string | null;
  tipo: TipoAmigo;
  valor: string;
  data: string;
  obs: string;
  aberto: boolean;
  sorteio: { rodada: string; n: number; t: number } | null;
  /** telão: quantas duplas já foram reveladas e em que ordem */
  revelar: { rodada: string; ordem: string[]; i: number } | null;
}

export function montarAmigo(doc: Doc | undefined): Amigo {
  const ev = valor<unknown>(doc, "evento");
  const s = entrada<{ rodada?: unknown; n?: unknown }>(doc, "sorteio");
  const r = valor<{ rodada?: unknown; ordem?: unknown; i?: unknown }>(doc, "revelar");
  return {
    evento: idValido(ev) ? ev : null,
    tipo: valor(doc, "tipo") === "amigolate" ? "amigolate" : "oculto",
    valor: limpar(valor(doc, "valor"), 40),
    data: limpar(valor(doc, "data"), 40),
    obs: limpar(valor(doc, "obs"), 200),
    aberto: valor(doc, "aberto") === true,
    sorteio:
      s && idValido(s.v.rodada) && typeof s.v.n === "number" ? { rodada: s.v.rodada, n: s.v.n, t: s.t } : null,
    revelar:
      r && idValido(r.rodada) && Array.isArray(r.ordem) && typeof r.i === "number"
        ? { rodada: r.rodada, ordem: r.ordem.filter(idValido).slice(0, 200), i: Math.max(0, Math.floor(r.i)) }
        : null,
  };
}

/**
 * Sorteio do amigo oculto: uma roda só (A tira B, B tira C… e o último tira A), então ninguém
 * tira a si mesmo e não sobram "pares fechados". Algoritmo de Sattolo.
 */
export function sortearAmigos(pids: readonly string[], rnd: Aleatorio = aleatorioSeguro): Map<string, string> {
  const a = [...new Set(pids)];
  if (a.length < 2) return new Map();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out = new Map<string, string>();
  a.forEach((p, i) => out.set(p, a[(i + 1) % a.length]));
  return out;
}

/** Quem este membro tirou, se o sorteio dele é o da rodada atual. */
export function quemTirou(lider: Doc | undefined, rodada: string | null | undefined): string | null {
  const a = valor<{ rodada?: unknown; pid?: unknown }>(lider, "amigo");
  return a && rodada && a.rodada === rodada && idValido(a.pid) ? a.pid : null;
}

// ---------------------------------------------------------------------------
// Votação da confraternização

export interface OpcaoVoto {
  id: string;
  nome: string;
  det: string;
}

export interface Votacao {
  rodada: string | null;
  pergunta: string;
  opcoes: OpcaoVoto[];
  estado: "rascunho" | "aberta" | "fechada";
  resultado: { rodada: string; contagem: Record<string, number>; total: number } | null;
}

export function montarVotacao(doc: Doc | undefined): Votacao {
  const rodada = valor<unknown>(doc, "rodada");
  const opcoes: OpcaoVoto[] = [];
  const bruto = valor<unknown>(doc, "opcoes");
  if (Array.isArray(bruto))
    for (const o of bruto.slice(0, 12) as Array<{ id?: unknown; nome?: unknown; det?: unknown }>) {
      const nome = limpar(o?.nome, 60);
      if (idValido(o?.id) && nome) opcoes.push({ id: o.id, nome, det: limpar(o?.det, 120) });
    }
  const est = valor<unknown>(doc, "estado");
  const r = valor<{ rodada?: unknown; contagem?: unknown; total?: unknown }>(doc, "resultado");
  const contagem: Record<string, number> = {};
  if (r && r.contagem && typeof r.contagem === "object")
    for (const [k, v] of Object.entries(r.contagem as Record<string, unknown>)) if (typeof v === "number") contagem[k] = v;
  return {
    rodada: idValido(rodada) ? rodada : null,
    pergunta: limpar(valor(doc, "pergunta"), 120) || "Onde vai ser a confraternização?",
    opcoes,
    estado: est === "aberta" || est === "fechada" ? est : "rascunho",
    resultado:
      r && idValido(r.rodada) && typeof r.total === "number" ? { rodada: r.rodada, contagem, total: r.total } : null,
  };
}

/** Voto de um membro na rodada atual. */
export function votoDe(priv: Doc | undefined, rodada: string | null): string | null {
  const v = valor<{ rodada?: unknown; o?: unknown }>(priv, "voto");
  return v && rodada && v.rodada === rodada && idValido(v.o) ? v.o : null;
}

export function contarVotos(votos: Iterable<string | null>, opcoes: readonly OpcaoVoto[]): { contagem: Record<string, number>; total: number } {
  const contagem: Record<string, number> = Object.fromEntries(opcoes.map((o) => [o.id, 0]));
  let total = 0;
  for (const v of votos) if (v && v in contagem) {
    contagem[v]++;
    total++;
  }
  return { contagem, total };
}

export function vencedores(contagem: Record<string, number>): string[] {
  const max = Math.max(0, ...Object.values(contagem));
  return max > 0 ? Object.entries(contagem).filter(([, n]) => n === max).map(([id]) => id) : [];
}

// ---------------------------------------------------------------------------
// Roleta do almoço

export interface Roleta {
  lugares: string[];
  giro: { id: string; nome: string; t: number } | null;
}

export function montarRoleta(doc: Doc | undefined): Roleta {
  const g = entrada<{ id?: unknown; nome?: unknown }>(doc, "giro");
  return {
    lugares: lista(valor(doc, "lugares"), 16, 40),
    giro: g && idValido(g.v.id) && limpar(g.v.nome, 40) ? { id: g.v.id, nome: limpar(g.v.nome, 40), t: g.t } : null,
  };
}

// ---------------------------------------------------------------------------
// Telão

export type Modulo = "inicio" | "sem" | "amigo" | "voto" | "reuniao" | "roleta";
const MODULOS: Modulo[] = ["inicio", "sem", "amigo", "voto", "reuniao", "roleta"];

export interface Palco {
  m: Modulo;
  ref: string | null;
  t: number;
}

export function montarPalco(doc: Doc | undefined): Palco {
  const e = entrada<{ m?: unknown; ref?: unknown }>(doc, "agora");
  if (!e || !MODULOS.includes(e.v.m as Modulo)) return { m: "inicio", ref: null, t: 0 };
  return { m: e.v.m as Modulo, ref: idValido(e.v.ref) ? e.v.ref : null, t: e.t };
}

// ---------------------------------------------------------------------------
// Reunião interativa

export type TipoPergunta = "escolha" | "varias" | "texto" | "nuvem" | "nota" | "quiz";

export const TIPOS: Record<TipoPergunta, { nome: string; dica: string }> = {
  escolha: { nome: "Escolha uma", dica: "Cada pessoa marca uma opção" },
  varias: { nome: "Várias opções", dica: "Cada pessoa marca quantas quiser" },
  texto: { nome: "Resposta escrita", dica: "Cada pessoa escreve o que pensa" },
  nuvem: { nome: "Nuvem de palavras", dica: "Até 3 palavras; as repetidas crescem" },
  nota: { nome: "Nota de 1 a 5", dica: "Mostra a média e quantos deram cada nota" },
  quiz: { nome: "Quiz", dica: "Tem resposta certa, tempo e pontos" },
};

export interface Pergunta {
  id: string;
  tipo: TipoPergunta;
  texto: string;
  opcoes: string[];
  /** quiz: segundos para responder */
  tempo: number;
  /** quiz: pontos de quem acerta na hora */
  pontos: number;
}

export interface Reuniao {
  id: string;
  titulo: string;
  perguntas: Pergunta[];
  criada: number;
}

export const LIMITES = { perguntas: 30, opcoes: 6, texto: 200, opcao: 80, resposta: 280 } as const;

export function montarPergunta(x: unknown): Pergunta | null {
  const p = x as { id?: unknown; tipo?: unknown; texto?: unknown; opcoes?: unknown; tempo?: unknown; pontos?: unknown };
  if (!p || !idValido(p.id) || !(typeof p.tipo === "string" && p.tipo in TIPOS)) return null;
  const tipo = p.tipo as TipoPergunta;
  const texto = limpar(p.texto, LIMITES.texto);
  const opcoes = tipo === "escolha" || tipo === "varias" || tipo === "quiz" ? lista(p.opcoes, LIMITES.opcoes, LIMITES.opcao) : [];
  if (!texto) return null;
  if ((tipo === "escolha" || tipo === "varias" || tipo === "quiz") && opcoes.length < 2) return null;
  const tempo = typeof p.tempo === "number" && p.tempo >= 5 && p.tempo <= 120 ? Math.round(p.tempo) : 20;
  const pontos = typeof p.pontos === "number" && p.pontos >= 0 && p.pontos <= 1000 ? Math.round(p.pontos) : 100;
  return { id: p.id, tipo, texto, opcoes, tempo, pontos };
}

export function montarReuniao(id: string, doc: Doc | undefined): Reuniao | null {
  if (!doc || valor(doc, "apagada") === true) return null;
  const titulo = limpar(valor(doc, "titulo"), 80);
  if (!titulo) return null;
  const bruto = valor<unknown>(doc, "perguntas");
  const perguntas = Array.isArray(bruto)
    ? bruto.slice(0, LIMITES.perguntas).map(montarPergunta).filter((p): p is Pergunta => !!p)
    : [];
  const c = valor<unknown>(doc, "criada");
  return { id, titulo, perguntas, criada: typeof c === "number" ? c : 0 };
}

/** Respostas certas do quiz (só organizadores leem). */
export function montarGabarito(doc: Doc | undefined): Record<string, number> {
  const c = valor<unknown>(doc, "certa");
  const out: Record<string, number> = {};
  if (c && typeof c === "object")
    for (const [k, v] of Object.entries(c as Record<string, unknown>)) if (typeof v === "number" && v >= 0 && v < 6) out[k] = v;
  return out;
}

export interface Resultado {
  total: number;
  /** escolha, várias, quiz: quantos marcaram cada opção */
  contagem?: number[];
  /** texto: respostas (sem nome) */
  textos?: string[];
  /** nuvem: palavra e quantas vezes */
  palavras?: Array<[string, number]>;
  /** nota: média e quantos deram 1..5 */
  media?: number;
  notas?: number[];
  /** quiz: a opção certa */
  certa?: number;
}

export interface Vivo {
  sessao: string | null;
  estado: "espera" | "aovivo" | "fim";
  atual: string | null;
  fase: "responder" | "resultado";
  /** quando cada pergunta abriu nesta sessão (relógio dos documentos) */
  aberturas: Map<string, number>;
  /** quando a pergunta da vez abriu */
  inicio: number;
  /** resultados já mostrados para todos, por pergunta */
  mostrados: Map<string, Resultado>;
  ranking: Array<{ pid: string; nome: string; pts: number }>;
}

export function montarVivo(doc: Doc | undefined): Vivo {
  const sessao = valor<unknown>(doc, "sessao");
  const est = valor<unknown>(doc, "estado");
  const atual = entrada<unknown>(doc, "atual");
  const mostrados = new Map<string, Resultado>();
  const aberturas = new Map<string, number>();
  for (const k of Object.keys(doc ?? {})) {
    if (k.startsWith("rev:")) {
      const e = entrada<Resultado & { sessao?: unknown }>(doc, k);
      if (e && e.v.sessao === sessao && typeof e.v.total === "number") mostrados.set(k.slice(4), e.v);
    } else if (k.startsWith("ab:")) {
      const e = entrada<{ sessao?: unknown }>(doc, k);
      if (e && e.v.sessao === sessao) aberturas.set(k.slice(3), e.t);
    }
  }
  const rk = valor<unknown>(doc, "ranking");
  const ranking: Vivo["ranking"] = [];
  if (Array.isArray(rk))
    for (const r of rk.slice(0, 50) as Array<{ pid?: unknown; nome?: unknown; pts?: unknown }>)
      if (idValido(r?.pid) && typeof r?.pts === "number") ranking.push({ pid: r.pid, nome: limpar(r.nome, 40), pts: r.pts });
  const atualId = atual && idValido(atual.v) ? atual.v : null;
  return {
    sessao: idValido(sessao) ? sessao : null,
    estado: est === "aovivo" || est === "fim" ? est : "espera",
    atual: atualId,
    fase: valor(doc, "fase") === "resultado" ? "resultado" : "responder",
    aberturas,
    inicio: atualId ? (aberturas.get(atualId) ?? 0) : 0,
    mostrados,
    ranking,
  };
}

export interface Resposta {
  o?: number;
  os?: number[];
  t?: string;
  n?: number;
  /** quando a pessoa respondeu (relógio dos documentos) */
  quando: number;
}

export const chaveResposta = (sessao: string, perguntaId: string) => `r:${sessao}:${perguntaId}`;

export function respostaDe(priv: Doc | undefined, sessao: string | null, perguntaId: string): Resposta | null {
  if (!sessao) return null;
  const e = entrada<{ o?: unknown; os?: unknown; t?: unknown; n?: unknown }>(priv, chaveResposta(sessao, perguntaId));
  if (!e) return null;
  const r: Resposta = { quando: e.t };
  if (typeof e.v.o === "number" && e.v.o >= 0 && e.v.o < LIMITES.opcoes) r.o = e.v.o;
  if (Array.isArray(e.v.os)) r.os = [...new Set(e.v.os.filter((x): x is number => typeof x === "number" && x >= 0 && x < LIMITES.opcoes))];
  if (typeof e.v.t === "string" && e.v.t.trim()) r.t = e.v.t.trim().slice(0, LIMITES.resposta);
  if (typeof e.v.n === "number" && e.v.n >= 1 && e.v.n <= 5) r.n = Math.round(e.v.n);
  return r.o === undefined && !r.os?.length && r.t === undefined && r.n === undefined ? null : r;
}

const PARADAS = new Set(
  "a o e de da do das dos em no na nos nas um uma uns umas que com por para pra pro é ao aos à às se mais muito".split(" "),
);

/** Palavras de uma resposta da nuvem (até 3, sem acento de diferença, sem palavras vazias). */
export function palavrasDe(t: string): string[] {
  return [
    ...new Set(
      t
        .toLocaleLowerCase("pt-BR")
        .split(/[\s,;/|]+/)
        .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
        .filter((w) => w.length >= 2 && !PARADAS.has(w)),
    ),
  ].slice(0, 3);
}

/** Junta as respostas de todo mundo numa pergunta. */
export function resultadoDe(p: Pergunta, respostas: Array<Resposta | null>, certa?: number): Resultado {
  const validas = respostas.filter((r): r is Resposta => !!r);
  const out: Resultado = { total: validas.length };
  if (p.tipo === "escolha" || p.tipo === "quiz") {
    out.contagem = p.opcoes.map((_, i) => validas.filter((r) => r.o === i).length);
    if (p.tipo === "quiz" && certa !== undefined) out.certa = certa;
  } else if (p.tipo === "varias") {
    out.contagem = p.opcoes.map((_, i) => validas.filter((r) => r.os?.includes(i)).length);
  } else if (p.tipo === "texto") {
    out.textos = validas.filter((r) => r.t).map((r) => r.t as string).slice(0, 200);
  } else if (p.tipo === "nuvem") {
    const conta = new Map<string, number>();
    for (const r of validas) for (const w of palavrasDe(r.t ?? "")) conta.set(w, (conta.get(w) ?? 0) + 1);
    out.palavras = [...conta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR")).slice(0, 60);
  } else if (p.tipo === "nota") {
    const notas = [0, 0, 0, 0, 0];
    let soma = 0;
    let n = 0;
    for (const r of validas)
      if (r.n && r.n >= 1 && r.n <= 5) {
        notas[r.n - 1]++;
        soma += r.n;
        n++;
      }
    out.notas = notas;
    out.media = n ? Math.round((soma / n) * 10) / 10 : 0;
  }
  return out;
}

/**
 * Pontos de uma resposta do quiz: quem acerta ganha de 50% a 100% dos pontos, conforme a rapidez.
 * Resposta depois do tempo (com 1,5 s de folga pela rede) não vale.
 */
export function pontosQuiz(p: Pergunta, r: Resposta | null, certa: number | undefined, inicio: number): number {
  if (!r || r.o === undefined || certa === undefined || r.o !== certa) return 0;
  const dt = r.quando - inicio;
  const limite = p.tempo * 1000;
  if (dt > limite + 1500) return 0;
  const fracao = Math.min(1, Math.max(0, dt) / limite);
  return Math.round(p.pontos * (1 - 0.5 * fracao));
}
