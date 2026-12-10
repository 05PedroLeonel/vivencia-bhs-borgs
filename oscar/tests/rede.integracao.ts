// Teste de ponta a ponta pelos relays (públicos de verdade ou locais), sem navegador.
// Simula o líder, três participantes, o telão e uma cerimônia inteira numa sala descartável,
// e apaga tudo dos relays no fim.
// Rode com: node tests/rede.integracao.ts
// (com brokers locais: RELAYS=ws://127.0.0.1:18831/mqtt,ws://127.0.0.1:18832/mqtt node tests/rede.integracao.ts)
import assert from "node:assert/strict";
import mqtt from "mqtt";
import * as Acoes from "../src/lib/acoes.ts";
import { criarGenese } from "../src/lib/celula.ts";
import { Motor } from "../src/lib/motor.ts";
import {
  ajustes,
  categorias,
  classificacao,
  estadoDe,
  ID_GAB,
  ID_VIVO,
  idImagemCategoria,
  maxEscolhas,
  pendentes,
  resultados,
  semVotos,
  votantesDe,
} from "../src/lib/oscar.ts";
import { RELAYS_PADRAO } from "../src/lib/relay.ts";

const inicio = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - inicio) / 1000).toFixed(1)}s]`, ...a);

async function esperar(desc: string, cond: () => boolean, ms = 25_000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error(`Tempo esgotado esperando: ${desc}`);
    await new Promise((r) => setTimeout(r, 200));
  }
  log("ok:", desc, `(${Date.now() - t0} ms)`);
}

const URLS = process.env.RELAYS ? process.env.RELAYS.split(",").filter(Boolean) : RELAYS_PADRAO;
const estado = (m: Motor) => estadoDe(m.doc(m.t.vivo(ID_VIVO)));

const g = await criarGenese("Célula de teste", ["Lider Um Teste", "LiderDoisTeste"], { gerais: ["Geral De Teste 1"] });
log("sala", g.celula.id);
const motores: Motor[] = [];
try {
  const lider = await Motor.abrir(g.celula, URLS);
  motores.push(lider);
  await lider.assumirLideranca(g.segredos, g.docs);
  lider.conectar();
  await esperar("líder conectado", () => lider.conexao.conectados > 0);

  // Três participantes em aparelhos novos e o telão (só assiste).
  const [ana, bia, caio, telao] = await Promise.all([
    Motor.abrir(g.celula, URLS),
    Motor.abrir(g.celula, URLS),
    Motor.abrir(g.celula, URLS),
    Motor.abrir(g.celula, URLS, { espectador: true }),
  ]);
  motores.push(ana, bia, caio, telao);
  for (const m of [ana, bia, caio, telao]) m.conectar();
  await esperar("todos recebem a configuração", () => [ana, bia, caio, telao].every((m) => m.temConfiguracao()));
  await ana.criarJogador("Ana Teste", "#FFFFFF", "data:image/jpeg;base64,QUFB");
  await bia.criarJogador("Bia Teste", "#9CC0FF");
  await caio.criarJogador("Caio Teste", "#5B8DEF");
  const extra = Acoes.adicionarPessoa(lider, "Vó Maria", "#B9C7E2", null);
  await esperar("líder vê os três participantes", () => lider.perfis().length === 3);
  await esperar(
    "telão vê as fotos e a pessoa sem celular",
    () => telao.perfis().length === 3 && Acoes.idsParticipantes(telao).has(extra),
  );
  const A = ana.eu!.pid;
  const B = bia.eu!.pid;
  const Cc = caio.eu!.pid;

  // Categoria 1: o pessoal indica, depois vota. Antes, os líderes colocam uma imagem nela.
  const cats = categorias(lider.doc(lider.t.cont));
  const c1 = cats[0];
  const IMG = "data:image/jpeg;base64,SU1BR0VNIERBIENBVEVHT1JJQQ==";
  Acoes.definirImagemCategoria(lider, c1.id, IMG);
  await esperar("telão e celulares recebem a imagem da categoria", () =>
    [telao, ana].every(
      (m) =>
        m.imagem(idImagemCategoria(c1.id)) === IMG &&
        typeof categorias(m.doc(m.t.cont)).find((c) => c.id === c1.id)?.img === "number",
    ),
  );
  Acoes.definirImagemCategoria(lider, c1.id, null);
  await esperar("imagem tirada some do telão", () => telao.imagem(idImagemCategoria(c1.id)) === null);
  Acoes.definirImagemCategoria(lider, c1.id, IMG);
  // O padrão é cada um votar em 1 pessoa; aqui os organizadores deixam indicar até 3.
  assert.equal(ajustes(lider.doc(lider.t.cont)).escolhas, 1, "padrão: 1 pessoa");
  Acoes.salvarAjustes(lider, { ...ajustes(lider.doc(lider.t.cont)), escolhas: 3 });
  Acoes.irParaCategoria(lider, c1.id);
  Acoes.abrirIndicacao(lider);
  await esperar("participantes veem a indicação aberta", () =>
    [ana, bia, caio].every((m) => estado(m).fase === "indicacao"),
  );
  assert.equal(maxEscolhas(estado(ana)), 3, "a rodada diz quantas pessoas cada um indica");
  assert.equal(Acoes.opcoesDeVoto(ana).includes(A), false, "ninguém indica a si mesmo");
  assert.ok(Acoes.votar(ana, [B, Cc, extra]));
  assert.ok(Acoes.votar(bia, [Cc, extra, A, B])); // o quarto nome e o próprio nome são ignorados
  assert.ok(Acoes.votar(caio, [B]));
  await esperar("líder recebe as três indicações", () => Acoes.votantesAgora(lider) === 3);
  // Aviso de recebido: o aparelho que conduz a rodada responde a cada um, no canal só dele.
  assert.equal(Acoes.votoRecebido(ana), false, "antes do aviso do organizador");
  assert.equal(Acoes.confirmarRecebidos(lider), 3, "o organizador avisa os três");
  await esperar("os três celulares veem 'voto recebido'", () => [ana, bia, caio].every((m) => Acoes.votoRecebido(m)));
  assert.equal(Acoes.confirmarRecebidos(lider), 0, "não avisa de novo");
  assert.equal(Acoes.confirmarRecebidos(ana), 0, "participante não avisa ninguém");
  Acoes.publicarVotantes(lider);
  await esperar(
    "telão mostra 3 votantes (só o número)",
    () => votantesDe(telao.doc(telao.t.vivo(ID_VIVO)), estado(telao).rodada) === 3,
  );
  assert.equal(telao.doc(telao.t.priv(A)), undefined, "telão não lê votos");
  const indicados = Acoes.encerrarIndicacao(lider);
  assert.deepEqual(new Set(indicados), new Set([B, Cc, extra]), "mais indicados (empate no corte entra)");
  await esperar("todos veem os indicados", () => [ana, telao].every((m) => estado(m).fase === "indicados"));

  Acoes.abrirVotacao(lider);
  await esperar("votação aberta nos celulares", () => [ana, bia, caio].every((m) => estado(m).fase === "votacao"));
  Acoes.votar(ana, [Cc]);
  Acoes.votar(bia, [Cc]);
  Acoes.votar(caio, [B]);
  Acoes.votar(caio, [extra]); // trocou o voto
  await esperar("líder recebe os votos finais", () => Acoes.votantesAgora(lider) === 3);
  const r1 = Acoes.encerrarVotacao(lider);
  assert.deepEqual(r1?.vencedores, [Cc]);
  assert.equal(r1?.votos[extra], 1, "vale o último voto");
  await esperar("apuração chega a todos", () => estado(ana).fase === "apuracao");
  assert.equal(pendentes(ana.doc(ana.t.gab(ID_GAB))).size, 0, "participante não vê o resultado antes");
  assert.equal(resultados(telao.doc(telao.t.placar)).size, 0, "telão também não");
  Acoes.revelar(lider);
  await esperar("telão e celulares recebem o vencedor", () =>
    [ana, telao].every(
      (m) => resultados(m.doc(m.t.placar)).get(c1.id)?.vencedores[0] === Cc && estado(m).fase === "revelacao",
    ),
  );

  // Categoria 2: líderes escolhem os indicados e dá empate: os empatados dividem o 1º lugar.
  const c2 = cats[1];
  Acoes.irParaCategoria(lider, c2.id);
  Acoes.definirIndicados(lider, [A, B, extra]);
  Acoes.abrirVotacao(lider);
  await esperar("votação da categoria 2", () =>
    [ana, bia, caio].every((m) => estado(m).fase === "votacao" && estado(m).cat === c2.id),
  );
  Acoes.votar(ana, [B]);
  Acoes.votar(bia, [A]);
  await esperar("líder recebe 2 votos", () => Acoes.votantesAgora(lider) === 2);
  const r2 = Acoes.encerrarVotacao(lider);
  assert.deepEqual(new Set(r2?.vencedores), new Set([A, B]), "empate");
  Acoes.revelar(lider);
  await esperar("empate revelado no telão", () => resultados(telao.doc(telao.t.placar)).has(c2.id));
  const rTelao = resultados(telao.doc(telao.t.placar)).get(c2.id)!;
  assert.deepEqual(
    classificacao(rTelao).map((l) => [l.lugar, new Set(l.ids)]),
    [[1, new Set([A, B])]],
    "os empatados ficam juntos no 1º lugar",
  );
  assert.deepEqual(semVotos(rTelao), [extra], "quem não teve voto fica sem lugar");

  // Líder também concorre e vota pelo painel.
  await lider.criarJogador("Líder Teste", "#FFFFFF", null, true);
  assert.equal(lider.papel, "lider", "continua no painel");
  const c3 = cats[2];
  Acoes.irParaCategoria(lider, c3.id);
  Acoes.abrirVotacao(lider); // modo pessoal sem indicação: sem indicados, não abre
  assert.equal(estado(lider).fase, "categoria");
  Acoes.salvarCategoria(lider, { ...c3, modo: "todos" });
  Acoes.abrirVotacao(lider);
  assert.equal(estado(lider).fase, "votacao");
  assert.ok(Acoes.votar(lider, [A]), "líder vota pelo painel");
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(ana.doc(ana.t.priv(lider.eu!.pid)), undefined, "voto do líder também é secreto");
  Acoes.votar(bia, [A]);
  await esperar("dois votos na categoria aberta", () => Acoes.votantesAgora(lider) === 2);
  assert.deepEqual(Acoes.encerrarVotacao(lider)?.vencedores, [A]);
  Acoes.revelar(lider);
  await esperar("mural com três prêmios no telão", () => resultados(telao.doc(telao.t.placar)).size === 3);

  // 1 indicado por categoria: uma votação só, com todo mundo e 1 pessoa cada; sem indicação e sem rodada de desempate.
  Acoes.salvarAjustes(lider, { ...ajustes(lider.doc(lider.t.cont)), indicados: 1, escolhas: 1 });
  const c4 = cats[3];
  assert.equal(c4.modo, "pessoal");
  Acoes.irParaCategoria(lider, c4.id);
  Acoes.abrirIndicacao(lider);
  assert.equal(estado(lider).fase, "votacao", "com 1 indicado a votação já abre");
  assert.equal(maxEscolhas(estado(lider)), 1);
  await esperar("votação única nos celulares", () =>
    [ana, bia, caio].every((m) => estado(m).fase === "votacao" && estado(m).cat === c4.id),
  );
  assert.equal(maxEscolhas(estado(ana)), 1, "o celular sabe que é 1 pessoa");
  assert.ok(Acoes.opcoesDeVoto(ana).includes(Cc), "todo mundo concorre");
  assert.ok(Acoes.votar(ana, [B, Cc])); // só a primeira escolha fica
  assert.deepEqual(Acoes.meuVoto(ana), [B]);
  Acoes.votar(bia, [A]);
  await esperar("líder recebe 2 votos na votação única", () => Acoes.votantesAgora(lider) === 2);
  const r4 = Acoes.encerrarVotacao(lider);
  assert.deepEqual(new Set(r4?.vencedores), new Set([A, B]), "empate: os dois ganham, sem desempate");
  assert.equal(estado(lider).fase, "apuracao", "sem segunda votação");
  Acoes.revelar(lider);
  await esperar("mural com quatro prêmios no telão", () => resultados(telao.doc(telao.t.placar)).size === 4);

  // Refazer e começar de novo.
  Acoes.refazerCategoria(lider, c3.id);
  await esperar("categoria refeita some do mural", () => resultados(ana.doc(ana.t.placar)).size === 3);
  Acoes.zerarResultados(lider);
  await esperar(
    "tudo zerado e telão no tapete",
    () => resultados(telao.doc(telao.t.placar)).size === 0 && estado(telao).fase === "tapete",
  );
  log("TUDO CERTO ✔");
} finally {
  const topicos = new Set<string>();
  for (const m of motores) {
    for (const t of m.docs.keys()) topicos.add(t);
    m.fechar();
  }
  await apagarRetidos([...topicos]);
  log(`limpeza: ${topicos.size} tópicos apagados`);
  setTimeout(() => process.exit(process.exitCode ?? 0), 300);
}

/** Apaga mensagens retidas nos relays (publica carga vazia com retain). */
async function apagarRetidos(topicos: string[]) {
  await Promise.all(
    URLS.map(
      (url) =>
        new Promise<void>((res) => {
          const c = mqtt.connect(url, { connectTimeout: 15_000, reconnectPeriod: 0 });
          const fim = setTimeout(() => {
            c.end(true);
            res();
          }, 20_000);
          c.on("connect", () => {
            let n = topicos.length;
            if (!n) return res();
            for (const t of topicos)
              c.publish(t, "", { qos: 1, retain: true }, () => {
                if (--n === 0) {
                  clearTimeout(fim);
                  c.end();
                  res();
                }
              });
          });
        }),
    ),
  );
}
