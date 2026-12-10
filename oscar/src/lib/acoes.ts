// Ações (escrevem nos documentos). Regras puras ficam em oscar.ts.
import { idAleatorio } from "./crypto.ts";
import { comPrefixo, valor, type Doc } from "./doc.ts";
import type { Motor } from "./motor.ts";
import {
  ajustes as lerAjustes,
  apurar,
  categorias,
  contar,
  estadoDe,
  ESTADO_INICIAL,
  ID_GAB,
  ID_VIVO,
  idImagemCategoria,
  guardarMaisVotados,
  LIMITES,
  maisVotados,
  maxEscolhas,
  quemVotou,
  pendentes,
  pessoasExtras,
  proximaCategoria,
  quantosPodemVotar,
  resultados,
  rodadaAberta,
  votacaoUnica,
  type Ajustes,
  type Categoria,
  type Estado,
  type Resultado,
} from "./oscar.ts";
import type { Sugestao } from "./sugestoes.ts";

function meuPid(m: Motor): string {
  if (!m.eu) throw new Error("Sem membro neste aparelho");
  return m.eu.pid;
}

// ---------------------------------------------------------------------------
// Membro: perfil

/** Último acesso (no máximo uma escrita a cada 30 minutos). */
export function registrarVisita(m: Motor): void {
  if (!m.eu || m.papel !== "jogador") return;
  const perfil = m.doc(m.t.perfil(m.eu.pid));
  if (!perfil?.p) return;
  const ultimo = perfil.visto?.[0] ?? 0;
  if (Date.now() - ultimo > 30 * 60_000) m.escrever(m.t.perfil(m.eu.pid), { visto: Date.now() });
}

export function atualizarPerfil(m: Motor, nome: string, cor: string): void {
  if (!m.eu) return;
  const p = valor<Record<string, unknown>>(m.doc(m.t.perfil(m.eu.pid)), "p");
  if (!p) return;
  m.escrever(m.t.perfil(m.eu.pid), { p: { ...p, nome, cor } });
}

/** Foto do participante (já reduzida) ou null para tirar. */
export function definirFoto(m: Motor, foto: string | null): void {
  if (!m.eu) return;
  m.escrever(m.t.perfil(m.eu.pid), { foto });
}

// ---------------------------------------------------------------------------
// Organizador: sala

export function renomearCelula(m: Motor, nome: string): void {
  m.escrever(m.t.cfg, { nome: nome.trim().slice(0, 60) });
}

// ---------------------------------------------------------------------------
// Participantes

/** Quem pode ser indicado: membros da sala e pessoas adicionadas pelos organizadores. */
export function idsParticipantes(m: Motor): Set<string> {
  const ids = new Set(m.perfis().map((p) => p.pid));
  for (const p of pessoasExtras(m.doc(m.t.cont))) ids.add(p.id);
  return ids;
}

export function nomesParticipantes(m: Motor): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of m.perfis()) out[p.pid] = p.perfil.nome;
  for (const p of pessoasExtras(m.doc(m.t.cont))) out[p.id] = p.nome;
  return out;
}

/** Pessoa sem celular (ou que não vai se inscrever): concorre, mas não vota. */
export function adicionarPessoa(m: Motor, nome: string, cor: string, foto: string | null): string {
  const id = `x-${idAleatorio(6)}`;
  m.escrever(m.t.cont, {
    [`pessoa:${id}`]: { id, nome: nome.trim().slice(0, LIMITES.nome), cor, criadoEm: Date.now() },
  });
  if (foto) m.escrever(m.t.img(id), { d: foto });
  return id;
}

export function editarPessoa(m: Motor, id: string, nome: string, cor: string, foto?: string | null): void {
  const atual = pessoasExtras(m.doc(m.t.cont)).find((p) => p.id === id);
  if (!atual) return;
  m.escrever(m.t.cont, { [`pessoa:${id}`]: { ...atual, nome: nome.trim().slice(0, LIMITES.nome), cor } });
  if (foto !== undefined) m.escrever(m.t.img(id), { d: foto });
}

export function removerPessoa(m: Motor, id: string): void {
  m.escrever(m.t.cont, { [`pessoa:${id}`]: null });
  m.escrever(m.t.img(id), { d: null });
}

// ---------------------------------------------------------------------------
// Categorias e ajustes

export function salvarCategoria(m: Motor, c: Categoria): void {
  m.escrever(m.t.cont, {
    [`cat:${c.id}`]: {
      ...c,
      titulo: c.titulo.trim().slice(0, LIMITES.titulo),
      descricao: c.descricao.trim().slice(0, LIMITES.descricao),
    },
  });
}

export function novaCategoria(m: Motor, titulo: string, descricao: string): Categoria {
  const lista = categorias(m.doc(m.t.cont));
  const c: Categoria = {
    id: `c${idAleatorio(5)}`,
    titulo,
    descricao,
    ordem: (lista.at(-1)?.ordem ?? 0) + 10,
    modo: "pessoal",
  };
  salvarCategoria(m, c);
  return c;
}

export function adicionarSugestoes(m: Motor, lista: Sugestao[]): void {
  let ordem = categorias(m.doc(m.t.cont)).at(-1)?.ordem ?? 0;
  const valores: Record<string, unknown> = {};
  for (const s of lista) {
    ordem += 10;
    const c: Categoria = { id: `c${idAleatorio(5)}`, titulo: s.titulo, descricao: s.descricao, ordem, modo: "pessoal" };
    valores[`cat:${c.id}`] = c;
  }
  if (Object.keys(valores).length) m.escrever(m.t.cont, valores);
}

export function removerCategoria(m: Motor, id: string): void {
  const c = categorias(m.doc(m.t.cont)).find((x) => x.id === id);
  m.escrever(m.t.cont, { [`cat:${id}`]: null });
  if (c?.img) m.escrever(m.t.img(idImagemCategoria(id)), { d: null });
}

/** Imagem da categoria (aparece no telão e nos celulares). null tira a imagem. */
export function definirImagemCategoria(m: Motor, catId: string, dataUrl: string | null): void {
  const c = categorias(m.doc(m.t.cont)).find((x) => x.id === catId);
  if (!c) return;
  if (!dataUrl && !c.img) return;
  m.escrever(m.t.img(idImagemCategoria(catId)), { d: dataUrl });
  const { img: _antiga, ...resto } = c;
  void _antiga;
  m.escrever(m.t.cont, { [`cat:${catId}`]: dataUrl ? { ...resto, img: Date.now() } : resto });
}

export function ordenarCategorias(m: Motor, ids: string[]): void {
  const atuais = new Map(categorias(m.doc(m.t.cont)).map((c) => [c.id, c]));
  const valores: Record<string, unknown> = {};
  ids.forEach((id, i) => {
    const c = atuais.get(id);
    if (c && c.ordem !== (i + 1) * 10) valores[`cat:${id}`] = { ...c, ordem: (i + 1) * 10 };
  });
  if (Object.keys(valores).length) m.escrever(m.t.cont, valores);
}

/** Mesmo jeito de escolher os indicados em todas as categorias. */
export function modoEmTodas(m: Motor, modo: Categoria["modo"]): void {
  const valores: Record<string, unknown> = {};
  for (const c of categorias(m.doc(m.t.cont))) if (c.modo !== modo) valores[`cat:${c.id}`] = { ...c, modo };
  if (Object.keys(valores).length) m.escrever(m.t.cont, valores);
}

export function salvarAjustes(m: Motor, a: Ajustes): void {
  m.escrever(m.t.cont, { ajustes: a });
}

// ---------------------------------------------------------------------------
// Ao vivo (organizador)

const topicoVivo = (m: Motor) => m.t.vivo(ID_VIVO);
const topicoGab = (m: Motor) => m.t.gab(ID_GAB);

export const estadoAtual = (m: Motor): Estado => estadoDe(m.doc(topicoVivo(m)));

function definirEstado(m: Motor, e: Omit<Estado, "t">): void {
  m.escrever(topicoVivo(m), { estado: { ...e, t: Date.now() }, votantes: null });
}

const parado = (fase: Estado["fase"], cat: string | null, indicados: string[] = []): Omit<Estado, "t"> => ({
  ...ESTADO_INICIAL,
  fase,
  cat,
  indicados,
});

export function tapete(m: Motor): void {
  definirEstado(m, parado("tapete", null));
}

export function mural(m: Motor): void {
  definirEstado(m, parado("mural", null));
}

export function irParaCategoria(m: Motor, catId: string): void {
  definirEstado(m, parado("categoria", catId));
}

function novaRodada(
  m: Motor,
  fase: "indicacao" | "votacao",
  cat: string,
  indicados: string[],
  segundos: number,
  escolhas: number,
) {
  definirEstado(m, {
    fase,
    cat,
    indicados,
    rodada: `${fase === "indicacao" ? "i" : "v"}${idAleatorio(8)}`,
    fim: Date.now() + segundos * 1000,
    seg: segundos,
    por: m.dispositivo,
    escolhas,
  });
}

export function abrirIndicacao(m: Motor): void {
  const e = estadoAtual(m);
  if (!e.cat) return;
  const a = lerAjustes(m.doc(m.t.cont));
  const cat = categorias(m.doc(m.t.cont)).find((c) => c.id === e.cat);
  // Com 1 indicado não tem indicação: a votação com todo mundo já decide (sem rodada extra entre empatados).
  if (votacaoUnica(cat, a)) return abrirVotacao(m);
  novaRodada(m, "indicacao", e.cat, [], a.segIndicacao, a.escolhas);
}

/** Votos de todos os membros na rodada (só no aparelho de organizador, que lê as respostas). */
function contagem(m: Motor, rodada: string, validos: Set<string>, max: number) {
  const privs: Array<[string, Doc | undefined]> = m.perfis().map((p) => [p.pid, m.docsDoMembro(p.pid).priv]);
  return contar(rodada, privs, validos, { max, votoProprio: lerAjustes(m.doc(m.t.cont)).votoProprio });
}

/** Quantas pessoas já votaram na rodada aberta (vai para o telão: só o número). */
export function votantesAgora(m: Motor): number {
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.rodada) return 0;
  const validos = e.fase === "votacao" ? new Set(e.indicados) : idsParticipantes(m);
  return contagem(m, e.rodada, validos, maxEscolhas(e)).votantes;
}

/**
 * O aparelho que conduz a rodada avisa a cada pessoa que o voto dela chegou: escreve "ok:<rodada>" no canal
 * só dela com os organizadores. O celular mostra "Voto recebido" quando esse aviso chega.
 */
export function confirmarRecebidos(m: Motor): number {
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.rodada || e.por !== m.dispositivo) return 0;
  const chave = `ok:${e.rodada}`;
  let n = 0;
  for (const pid of quemJaVotou(m)) {
    if (valor(m.docsDoMembro(pid).lider, chave) === true) continue;
    m.escrever(m.t.lider(pid), { [chave]: true });
    n++;
  }
  return n;
}

/** Quem já tem voto válido na rodada aberta (só no aparelho de organizador, que lê os votos). */
export function quemJaVotou(m: Motor): string[] {
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.rodada) return [];
  const validos = e.fase === "votacao" ? new Set(e.indicados) : idsParticipantes(m);
  const privs: Array<[string, Doc | undefined]> = m.perfis().map((p) => [p.pid, m.docsDoMembro(p.pid).priv]);
  return quemVotou(e.rodada, privs, validos, lerAjustes(m.doc(m.t.cont)).votoProprio);
}

export function publicarVotantes(m: Motor): void {
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.rodada) return;
  const n = votantesAgora(m);
  const atual = valor<{ r?: string; n?: number }>(m.doc(topicoVivo(m)), "votantes");
  if (atual?.r !== e.rodada || atual?.n !== n) m.escrever(topicoVivo(m), { votantes: { r: e.rodada, n } });
}

/** Fecha a indicação: os mais indicados vão para a tela. */
export function encerrarIndicacao(m: Motor): string[] {
  const e = estadoAtual(m);
  if (e.fase !== "indicacao" || !e.rodada || !e.cat) return e.indicados;
  const c = contagem(m, e.rodada, idsParticipantes(m), maxEscolhas(e));
  const indicados = maisVotados(c, lerAjustes(m.doc(m.t.cont)).indicados, LIMITES.indicados);
  definirEstado(m, parado("indicados", e.cat, indicados));
  return indicados;
}

/** Fecha a rodada "rodada" se ela ainda for a aberta (timers antigos não fecham uma rodada nova). */
export function encerrarRodada(m: Motor, rodada: string): void {
  const e = estadoAtual(m);
  if (e.rodada !== rodada) return;
  if (e.fase === "indicacao") encerrarIndicacao(m);
  else if (e.fase === "votacao") encerrarVotacao(m);
}

/** Os organizadores escolhem (ou ajustam) os indicados. */
export function definirIndicados(m: Motor, ids: string[]): void {
  const e = estadoAtual(m);
  if (!e.cat) return;
  definirEstado(m, parado("indicados", e.cat, [...new Set(ids)].slice(0, LIMITES.indicados)));
}

export function abrirVotacao(m: Motor): void {
  const e = estadoAtual(m);
  if (!e.cat) return;
  const cat = categorias(m.doc(m.t.cont)).find((c) => c.id === e.cat);
  const a = lerAjustes(m.doc(m.t.cont));
  // Votação final entre os indicados: 1 voto. Votação só, com todo mundo: o que os Ajustes mandarem.
  const unica = !e.indicados.length && votacaoUnica(cat, a);
  const indicados = e.indicados.length ? e.indicados : unica ? [...idsParticipantes(m)] : [];
  if (!indicados.length) return;
  novaRodada(m, "votacao", e.cat, indicados, a.segVotacao, unica ? a.escolhas : 1);
}

/** Fecha a votação e guarda o resultado só para os organizadores (o telão mostra quando revelar). */
export function encerrarVotacao(m: Motor): Resultado | null {
  const e = estadoAtual(m);
  if (e.fase !== "votacao" || !e.rodada || !e.cat) return null;
  const c = contagem(m, e.rodada, new Set(e.indicados), maxEscolhas(e));
  const { vencedores } = apurar(c, e.indicados);
  const nomes = nomesParticipantes(m);
  // Votação com todo mundo: guarda só os mais votados (o telão mostra no máximo 8 barras), sem desempate:
  // grupos de empatados entram inteiros ou ficam de fora inteiros.
  const guardados =
    e.indicados.length > LIMITES.indicados ? guardarMaisVotados(c, vencedores, LIMITES.indicados) : e.indicados;
  const r: Resultado = {
    cat: e.cat,
    vencedores,
    indicados: guardados,
    votos: Object.fromEntries(guardados.map((id) => [id, c.votos.get(id) ?? 0])),
    total: c.votantes,
    nomes: Object.fromEntries(guardados.filter((id) => nomes[id]).map((id) => [id, nomes[id]])),
    quando: Date.now(),
  };
  m.escrever(topicoGab(m), { [`p:${e.cat}`]: r });
  definirEstado(m, parado("apuracao", e.cat, e.indicados));
  return r;
}

/** Resultado apurado (e ainda não revelado) da categoria atual. Só organizadores. */
export function resultadoPendente(m: Motor, catId: string | null): Resultado | null {
  if (!catId) return null;
  return pendentes(m.doc(topicoGab(m))).get(catId) ?? null;
}

/** Mostra o vencedor no telão (com empate, todos os empatados ganham). */
export function revelar(m: Motor): void {
  const e = estadoAtual(m);
  const r = resultadoPendente(m, e.cat);
  if (!e.cat || !r) return;
  m.escrever(m.t.placar, { [`r:${e.cat}`]: { ...r, quando: Date.now() } });
  m.escrever(topicoGab(m), { [`p:${e.cat}`]: null });
  definirEstado(m, parado("revelacao", e.cat, r.indicados));
}

/** Mostra de novo no telão o resultado já revelado de uma categoria. */
export function mostrarResultado(m: Motor, catId: string): void {
  const r = resultados(m.doc(m.t.placar)).get(catId);
  if (!r) return;
  definirEstado(m, parado("revelacao", catId, r.indicados));
}

/** Mais tempo na rodada aberta. */
export function estenderTempo(m: Motor, segundos: number): void {
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.fim) return;
  const fim = Math.max(e.fim, Date.now()) + segundos * 1000;
  const seg = (e.seg ?? 0) + Math.round((fim - e.fim) / 1000);
  m.escrever(topicoVivo(m), { estado: { ...e, fim, seg, t: Date.now() } });
}

/** Desiste da rodada aberta (os votos dela não contam) e volta para a categoria. */
export function cancelarRodada(m: Motor): void {
  const e = estadoAtual(m);
  if (!e.cat) return;
  definirEstado(m, parado("categoria", e.cat));
}

/** Quantas pessoas podem votar (participantes com celular na sala). */
export function totalVotantes(m: Motor): number {
  const e = estadoAtual(m);
  const membros = m.perfis().map((p) => p.pid);
  if (!rodadaAberta(e)) return membros.length;
  const opcoes = e.fase === "votacao" ? e.indicados : [...idsParticipantes(m)];
  return quantosPodemVotar(membros, opcoes, lerAjustes(m.doc(m.t.cont)).votoProprio);
}

export function discurso(m: Motor): void {
  const e = estadoAtual(m);
  if (!e.cat) return;
  const seg = lerAjustes(m.doc(m.t.cont)).segDiscurso;
  definirEstado(m, {
    ...parado("discurso", e.cat, e.indicados),
    fim: Date.now() + seg * 1000,
    seg,
    por: m.dispositivo,
  });
}

/** Vai para a próxima categoria sem resultado (ou para o mural, se acabou). */
export function proxima(m: Motor): void {
  const e = estadoAtual(m);
  const reveladas = new Set(resultados(m.doc(m.t.placar)).keys());
  const prox = proximaCategoria(categorias(m.doc(m.t.cont)), reveladas, e.cat);
  if (prox) irParaCategoria(m, prox.id);
  else mural(m);
}

/** Apaga o resultado de uma categoria (para votar de novo). */
export function refazerCategoria(m: Motor, catId: string): void {
  m.escrever(m.t.placar, { [`r:${catId}`]: null });
  m.escrever(topicoGab(m), { [`p:${catId}`]: null });
}

/** Começar de novo: apaga todos os resultados e volta para o tapete vermelho. */
export function zerarResultados(m: Motor): void {
  const placar: Record<string, null> = {};
  for (const i of comPrefixo(m.doc(m.t.placar), "r:")) placar[`r:${i.id}`] = null;
  if (Object.keys(placar).length) m.escrever(m.t.placar, placar);
  const gab: Record<string, null> = {};
  for (const i of comPrefixo(m.doc(topicoGab(m)), "p:")) gab[`p:${i.id}`] = null;
  if (Object.keys(gab).length) m.escrever(topicoGab(m), gab);
  tapete(m);
}

// ---------------------------------------------------------------------------
// Membro: votar

/** Quem eu posso escolher na rodada aberta. */
export function opcoesDeVoto(m: Motor): string[] {
  const e = estadoAtual(m);
  if (!rodadaAberta(e)) return [];
  const todos = e.fase === "votacao" ? e.indicados : [...idsParticipantes(m)];
  const proprio = lerAjustes(m.doc(m.t.cont)).votoProprio;
  return todos.filter((id) => proprio || id !== m.eu?.pid);
}

/** Meu voto na rodada aberta. */
export function meuVoto(m: Motor): string[] {
  const e = estadoAtual(m);
  if (!m.eu || !e.rodada) return [];
  const v = valor<{ ids?: unknown }>(m.doc(m.t.priv(m.eu.pid)), `v:${e.rodada}`);
  return Array.isArray(v?.ids) ? v.ids.filter((x): x is string => typeof x === "string") : [];
}

/**
 * Envia a indicação ou o voto (a tela só chama depois que a pessoa confirma). Não confere o relógio deste
 * celular: quem decide o fim é o aparelho do organizador, que conta os votos ao fechar.
 */
export function votar(m: Motor, ids: string[]): boolean {
  const pid = meuPid(m);
  const e = estadoAtual(m);
  if (!rodadaAberta(e) || !e.rodada) return false;
  const validos = new Set(opcoesDeVoto(m));
  const limpos = [...new Set(ids)].filter((id) => validos.has(id)).slice(0, maxEscolhas(e));
  m.escrever(m.t.priv(pid), { [`v:${e.rodada}`]: { ids: limpos } });
  return true;
}

/** O organizador já avisou que recebeu o meu voto desta rodada? */
export function votoRecebido(m: Motor): boolean {
  const e = estadoAtual(m);
  if (!m.eu || !e.rodada) return false;
  return valor(m.docsDoMembro(m.eu.pid).lider, `ok:${e.rodada}`) === true;
}

/** Manda de novo o voto já enviado (quando o aviso de recebido demora). */
export function reenviarVoto(m: Motor): void {
  const ids = meuVoto(m);
  if (ids.length) votar(m, ids);
}

/** Meu último voto (de qualquer rodada): para mostrar "você votou em…" depois que a rodada fecha. */
export function ultimoVoto(m: Motor): { rodada: string; ids: string[]; t: number } | null {
  if (!m.eu) return null;
  let melhor: { rodada: string; ids: string[]; t: number } | null = null;
  for (const i of comPrefixo<{ ids?: unknown }>(m.doc(m.t.priv(m.eu.pid)), "v:")) {
    const ids = Array.isArray(i.valor?.ids) ? i.valor.ids.filter((x): x is string => typeof x === "string") : [];
    if (!melhor || i.t > melhor.t) melhor = { rodada: i.id, ids, t: i.t };
  }
  return melhor;
}
