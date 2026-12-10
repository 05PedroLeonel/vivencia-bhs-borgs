// O que cada botão grava. Organizadores escrevem nos documentos da equipe; o membro só no
// próprio perfil (nome, foto, amigo oculto) e nas próprias respostas (votos e reuniões).
import { idAleatorio } from "./crypto.ts";
import type { Motor } from "./motor.ts";
import {
  aleatorioSeguro,
  chaveResposta,
  contarVotos,
  limpar,
  LIMITES,
  montarAmigo,
  montarRoleta,
  montarSeminario,
  montarVotacao,
  sortearAmigos,
  sortearSeminario,
  votoDe,
  type Aleatorio,
  type ModoTema,
  type Modulo,
  type OpcaoVoto,
  type Pergunta,
  type Resultado,
  type TipoAmigo,
  type Vivo,
} from "./vivencia.ts";

// ---------------------------------------------------------------------------
// Telão

export function mostrarNoTelao(m: Motor, modulo: Modulo, ref: string | null = null): void {
  m.escrever(m.t.palco, { agora: { m: modulo, ref } });
}

// ---------------------------------------------------------------------------
// Seminário das sextas

export function salvarSeminario(
  m: Motor,
  campos: Partial<{ pessoas: string[]; temas: string[]; datas: string[]; modo: ModoTema }>,
): void {
  const v: Record<string, unknown> = {};
  if (campos.pessoas) v.pessoas = [...new Set(campos.pessoas.map((p) => limpar(p, 40)).filter(Boolean))].slice(0, 80);
  if (campos.temas) v.temas = [...new Set(campos.temas.map((p) => limpar(p, 80)).filter(Boolean))].slice(0, 80);
  if (campos.datas) v.datas = [...new Set(campos.datas.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 60);
  if (campos.modo) v.modo = campos.modo;
  if (Object.keys(v).length) m.escrever(m.t.sem, v);
}

/** Sorteia quem apresenta em cada data (e o tema, no modo "sortear"). Devolve quantas datas ficaram com alguém. */
export function sortearSem(m: Motor, rnd: Aleatorio = aleatorioSeguro): number {
  const s = montarSeminario(m.doc(m.t.sem));
  const itens = sortearSeminario(s.pessoas, s.datas, s.temas, s.modo, rnd);
  if (!itens.length) return 0;
  m.escrever(m.t.sem, { sorteio: { id: idAleatorio(6), itens } });
  return itens.length;
}

/** Troca o tema de uma data (no modo "escolher", quem apresenta conta o tema e o organizador anota). */
export function definirTemaSem(m: Motor, data: string, tema: string): void {
  const s = montarSeminario(m.doc(m.t.sem));
  if (!s.sorteio) return;
  const itens = s.sorteio.itens.map((i) => (i.d === data ? { ...i, t: limpar(tema, 80) || undefined } : i));
  m.escrever(m.t.sem, { sorteio: { id: s.sorteio.id, itens } });
}

export function apagarSorteioSem(m: Motor): void {
  m.escrever(m.t.sem, { sorteio: null });
}

// ---------------------------------------------------------------------------
// Amigo oculto / amigolate

export function novoAmigo(m: Motor, campos: { tipo: TipoAmigo; valor: string; data: string; obs: string }): void {
  m.escrever(m.t.amigo, {
    evento: idAleatorio(6),
    tipo: campos.tipo,
    valor: limpar(campos.valor, 40),
    data: limpar(campos.data, 40),
    obs: limpar(campos.obs, 200),
    aberto: true,
    sorteio: null,
    revelar: null,
  });
}

export function salvarAmigo(m: Motor, campos: Partial<{ tipo: TipoAmigo; valor: string; data: string; obs: string; aberto: boolean }>): void {
  const v: Record<string, unknown> = {};
  if (campos.tipo) v.tipo = campos.tipo;
  if (campos.valor !== undefined) v.valor = limpar(campos.valor, 40);
  if (campos.data !== undefined) v.data = limpar(campos.data, 40);
  if (campos.obs !== undefined) v.obs = limpar(campos.obs, 200);
  if (campos.aberto !== undefined) v.aberto = campos.aberto;
  if (Object.keys(v).length) m.escrever(m.t.amigo, v);
}

/** Membro entra (ou sai) do amigo oculto atual e escreve a lista de desejos. */
export function participarAmigo(m: Motor, participa: boolean, desejos: string[]): void {
  const a = montarAmigo(m.doc(m.t.amigo));
  if (!a.evento || !m.eu) return;
  m.escrever(m.t.perfil(m.eu.pid), {
    amigo: { ev: a.evento, participa, desejos: desejos.map((d) => limpar(d, 80)).filter(Boolean).slice(0, 3) },
  });
}

/**
 * Faz o sorteio: cada participante recebe, num documento que só ele (e os organizadores) leem,
 * quem tirou. Devolve o número de participantes.
 */
export function sortearAmigo(m: Motor, participantes: string[], rnd: Aleatorio = aleatorioSeguro): number {
  const pares = sortearAmigos(participantes, rnd);
  if (pares.size < 3) throw new Error("Precisa de pelo menos 3 pessoas para o sorteio");
  const rodada = idAleatorio(6);
  for (const [quem, tirou] of pares) m.escrever(m.t.lider(quem), { amigo: { rodada, pid: tirou } });
  m.escrever(m.t.amigo, { sorteio: { rodada, n: pares.size }, aberto: false, revelar: null });
  return pares.size;
}

/** Telão: começa a revelar quem tirou quem, um por vez, na ordem dada. */
export function comecarRevelacao(m: Motor, ordem: string[]): void {
  const a = montarAmigo(m.doc(m.t.amigo));
  if (!a.sorteio) return;
  m.escrever(m.t.amigo, { revelar: { rodada: a.sorteio.rodada, ordem, i: 0 } });
}

export function passoRevelacao(m: Motor, i: number): void {
  const a = montarAmigo(m.doc(m.t.amigo));
  if (!a.revelar) return;
  m.escrever(m.t.amigo, { revelar: { ...a.revelar, i: Math.max(0, Math.min(i, a.revelar.ordem.length)) } });
}

// ---------------------------------------------------------------------------
// Votação da confraternização

export function salvarVotacao(m: Motor, pergunta: string, opcoes: Array<{ id?: string; nome: string; det?: string }>): void {
  const lista: OpcaoVoto[] = opcoes
    .map((o) => ({ id: o.id ?? idAleatorio(5), nome: limpar(o.nome, 60), det: limpar(o.det, 120) }))
    .filter((o) => o.nome)
    .slice(0, 12);
  m.escrever(m.t.voto, { pergunta: limpar(pergunta, 120), opcoes: lista });
}

/** Abre a votação. Vinda de uma votação encerrada (ou de nenhuma), começa uma rodada nova: votos zerados. */
export function abrirVotacao(m: Motor, novaRodada: boolean): void {
  const v = montarVotacao(m.doc(m.t.voto));
  m.escrever(m.t.voto, {
    estado: "aberta",
    ...(novaRodada || !v.rodada ? { rodada: idAleatorio(6), resultado: null } : {}),
  });
}

/** Encerra e publica o resultado (contado no aparelho do organizador, que lê os votos). */
export function encerrarVotacao(m: Motor): void {
  const v = montarVotacao(m.doc(m.t.voto));
  if (!v.rodada) return;
  const votos = m.perfis().map((p) => votoDe(m.doc(m.t.priv(p.pid)), v.rodada));
  const { contagem, total } = contarVotos(votos, v.opcoes);
  m.escrever(m.t.voto, { estado: "fechada", resultado: { rodada: v.rodada, contagem, total } });
}

export function votar(m: Motor, rodada: string, opcao: string): void {
  if (!m.eu) return;
  m.escrever(m.t.priv(m.eu.pid), { voto: { rodada, o: opcao } });
}

// ---------------------------------------------------------------------------
// Roleta do almoço

export function salvarLugares(m: Motor, lugares: string[]): void {
  m.escrever(m.t.roleta, { lugares: [...new Set(lugares.map((l) => limpar(l, 40)).filter(Boolean))].slice(0, 16) });
}

export function girarRoleta(m: Motor, rnd: Aleatorio = aleatorioSeguro): string | null {
  const r = montarRoleta(m.doc(m.t.roleta));
  if (r.lugares.length < 2) return null;
  const nome = r.lugares[Math.floor(rnd() * r.lugares.length)];
  m.escrever(m.t.roleta, { giro: { id: idAleatorio(6), nome } });
  return nome;
}

// ---------------------------------------------------------------------------
// Reunião interativa

export function novaPerguntaId(): string {
  return idAleatorio(5);
}

/** Guarda a reunião (perguntas para todos; respostas certas do quiz só para organizadores). */
export function salvarReuniao(m: Motor, id: string, titulo: string, perguntas: Pergunta[], certas: Record<string, number>): void {
  const lista = perguntas.slice(0, LIMITES.perguntas).map((p) => ({
    id: p.id,
    tipo: p.tipo,
    texto: limpar(p.texto, LIMITES.texto),
    ...(p.tipo === "escolha" || p.tipo === "varias" || p.tipo === "quiz"
      ? { opcoes: p.opcoes.map((o) => limpar(o, LIMITES.opcao)).filter(Boolean).slice(0, LIMITES.opcoes) }
      : {}),
    ...(p.tipo === "quiz" ? { tempo: p.tempo, pontos: p.pontos } : {}),
  }));
  const atual = m.doc(m.t.reuniao(id));
  m.escrever(m.t.reuniao(id), {
    titulo: limpar(titulo, 80) || "Reunião",
    perguntas: lista,
    apagada: null,
    ...(atual?.criada ? {} : { criada: Date.now() }),
  });
  const certa: Record<string, number> = {};
  for (const p of lista) if (p.tipo === "quiz" && typeof certas[p.id] === "number") certa[p.id] = certas[p.id];
  m.escrever(m.t.gab(id), { certa });
}

export function apagarReuniao(m: Motor, id: string): void {
  m.escrever(m.t.reuniao(id), { apagada: true });
}

/** Abre a sala de espera de uma reunião (sessão nova: respostas anteriores não contam mais). */
export function comecarReuniao(m: Motor, id: string): void {
  m.escrever(m.t.vivo(id), { sessao: idAleatorio(6), estado: "espera", atual: null, fase: "responder", ranking: [] });
}

export function abrirPergunta(m: Motor, id: string, vivo: Vivo, perguntaId: string): void {
  if (!vivo.sessao) return;
  // Voltar a uma pergunta já feita nesta sessão: mostra de novo o resultado dela, sem reabrir
  // (no quiz, reabrir daria outro tempo para quem já viu a resposta certa).
  const jaMostrada = vivo.mostrados.has(perguntaId);
  m.escrever(m.t.vivo(id), {
    estado: "aovivo",
    atual: perguntaId,
    fase: jaMostrada ? "resultado" : "responder",
    ...(vivo.aberturas.has(perguntaId) ? {} : { [`ab:${perguntaId}`]: { sessao: vivo.sessao } }),
  });
}

/** Mostra o resultado da pergunta para todo mundo (e o ranking, se houver quiz). */
export function mostrarResultado(
  m: Motor,
  id: string,
  vivo: Vivo,
  perguntaId: string,
  resultado: Resultado,
  ranking: Vivo["ranking"] | null,
): void {
  if (!vivo.sessao) return;
  m.escrever(m.t.vivo(id), {
    fase: "resultado",
    [`rev:${perguntaId}`]: { ...resultado, sessao: vivo.sessao },
    ...(ranking ? { ranking } : {}),
  });
}

export function encerrarReuniao(m: Motor, id: string, ranking: Vivo["ranking"]): void {
  m.escrever(m.t.vivo(id), { estado: "fim", atual: null, ranking });
}

export function responder(m: Motor, sessao: string, perguntaId: string, r: { o?: number; os?: number[]; t?: string; n?: number }): void {
  if (!m.eu) return;
  const v: Record<string, unknown> = {};
  if (r.o !== undefined) v.o = r.o;
  if (r.os) v.os = r.os;
  if (r.t !== undefined) v.t = limpar(r.t, LIMITES.resposta);
  if (r.n !== undefined) v.n = r.n;
  m.escrever(m.t.priv(m.eu.pid), { [chaveResposta(sessao, perguntaId)]: v });
}

// ---------------------------------------------------------------------------
// Zerar (organizador): cada página zera o que é dela; "zerar tudo" faz todas e volta o telão para o início.
// As pessoas da equipe e o que foi montado (listas, opções, lugares, perguntas) continuam.

/** Seminário: apaga o sorteio (pessoas, temas e datas continuam). */
export function zerarSeminario(m: Motor): void {
  m.escrever(m.t.sem, { sorteio: null });
}

/** Amigo oculto: apaga o evento atual, com as inscrições, as listas de desejos e o sorteio. */
export function zerarAmigo(m: Motor): void {
  m.escrever(m.t.amigo, { evento: null, aberto: false, sorteio: null, revelar: null });
}

/** Confraternização: apaga os votos e o resultado (a pergunta e as opções continuam). */
export function zerarVotacao(m: Motor): void {
  m.escrever(m.t.voto, { estado: null, rodada: null, resultado: null });
}

/** Roleta: apaga o último giro (os lugares continuam). */
export function zerarRoleta(m: Motor): void {
  m.escrever(m.t.roleta, { giro: null });
}

/** Reuniões: encerra o que estiver ao vivo e apaga respostas e ranking de todas (as perguntas continuam). */
export function zerarReunioes(m: Motor): void {
  for (const id of m.docsDo("vivo").keys()) {
    m.escrever(m.t.vivo(id), { sessao: null, estado: null, atual: null, fase: null, ranking: [] });
  }
}

export function zerarTudo(m: Motor): void {
  zerarSeminario(m);
  zerarAmigo(m);
  zerarVotacao(m);
  zerarRoleta(m);
  zerarReunioes(m);
  m.escrever(m.t.palco, { agora: null });
}
