// Teste de ponta a ponta pelos servidores ao vivo (públicos de verdade ou locais).
// Um organizador e três celulares numa equipe descartável: amigo oculto, votação, reunião com quiz e roleta.
// Rode com: node tests/rede.integracao.ts
// (com brokers locais: RELAYS=ws://127.0.0.1:18831/mqtt,ws://127.0.0.1:18832/mqtt node tests/rede.integracao.ts)
import assert from "node:assert/strict";
import * as Acoes from "../src/lib/acoes.ts";
import { criarGenese } from "../src/lib/celula.ts";
import { Motor } from "../src/lib/motor.ts";
import { RELAYS_PADRAO } from "../src/lib/relay.ts";
import {
  montarAmigo,
  montarPalco,
  montarGabarito,
  montarMembro,
  montarReuniao,
  montarRoleta,
  montarVivo,
  montarVotacao,
  pontosQuiz,
  quemTirou,
  respostaDe,
  resultadoDe,
  type Reuniao,
} from "../src/lib/vivencia.ts";

const SENHA = "Organizador De Teste 1";
const inicio = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - inicio) / 1000).toFixed(1)}s]`, ...a);

async function esperar(desc: string, cond: () => boolean, ms = 25_000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error(`Tempo esgotado esperando: ${desc}`);
    await new Promise((r) => setTimeout(r, 150));
  }
  log("ok:", desc, `(${Date.now() - t0} ms)`);
}

const URLS = process.env.RELAYS ? process.env.RELAYS.split(",").filter(Boolean) : RELAYS_PADRAO;
const REUNIAO = "demo01";
const g = await criarGenese("Equipe de teste", [SENHA], {
  docs: [
    {
      rel: `reuniao/${REUNIAO}`,
      valores: {
        titulo: "Reunião de teste",
        criada: Date.now(),
        perguntas: [
          { id: "q1", tipo: "quiz", texto: "2 + 2?", opcoes: ["3", "4", "5"], tempo: 20, pontos: 100 },
          { id: "n1", tipo: "nuvem", texto: "Uma palavra" },
        ],
      },
    },
    { rel: `gab/${REUNIAO}`, valores: { certa: { q1: 1 } } },
    { rel: "roleta", valores: { lugares: ["Pizza", "Marmita", "Japonês"] } },
    { rel: "voto", valores: { pergunta: "Onde?", opcoes: [{ id: "sitio", nome: "Sítio" }, { id: "bar", nome: "Bar" }] } },
  ],
});
log("equipe", g.celula.id);

const reuniaoDe = (m: Motor): Reuniao | null => montarReuniao(REUNIAO, m.doc(m.t.reuniao(REUNIAO)));
const motores: Motor[] = [];
try {
  const org = await Motor.abrir(g.celula, URLS);
  motores.push(org);
  await org.assumirLideranca(g.segredos, g.docs);
  org.conectar();
  await esperar("organizador conectado", () => org.conexao.conectados > 0);

  // Três celulares novos recebem a equipe e a reunião pelos servidores (mensagens retidas).
  const [ana, bia, caio] = await Promise.all([1, 2, 3].map(() => Motor.abrir(g.celula, URLS)));
  motores.push(ana, bia, caio);
  for (const m of [ana, bia, caio]) m.conectar();
  await esperar("celulares receberam a equipe e a reunião", () => [ana, bia, caio].every((m) => m.temConfiguracao() && !!reuniaoDe(m)));
  await ana.criarJogador("Ana Teste", "#1CE766");
  await bia.criarJogador("Bia Teste", "#5057E6");
  await caio.criarJogador("Caio Teste", "#F6F6F6");
  const [pa, pb, pc] = [ana, bia, caio].map((m) => m.eu!.pid);
  assert.equal(Object.keys(montarGabarito(ana.doc(ana.t.gab(REUNIAO)))).length, 0, "celular não recebe o gabarito");
  await esperar("organizador vê os três perfis", () => org.perfis().length === 3);

  // Amigo oculto: inscrição com desejos, sorteio, cada um vê só o seu.
  Acoes.novoAmigo(org, { tipo: "oculto", valor: "R$ 50", data: "19/12", obs: "" });
  await esperar("celulares veem o amigo oculto aberto", () => [ana, bia, caio].every((m) => montarAmigo(m.doc(m.t.amigo)).aberto));
  Acoes.participarAmigo(ana, true, ["livro"]);
  Acoes.participarAmigo(bia, true, ["caneca", "café"]);
  Acoes.participarAmigo(caio, true, []);
  const ev = () => montarAmigo(org.doc(org.t.amigo)).evento;
  await esperar("organizador vê os três inscritos", () =>
    [pa, pb, pc].every((p) => montarMembro(p, org.doc(org.t.perfil(p)), ev())?.amigo.participa),
  );
  assert.deepEqual(montarMembro(pb, ana.doc(ana.t.perfil(pb)), ev())?.amigo.desejos ?? ["caneca", "café"], ["caneca", "café"]);
  assert.equal(Acoes.sortearAmigo(org, [pa, pb, pc]), 3);
  const rodada = montarAmigo(org.doc(org.t.amigo)).sorteio!.rodada;
  await esperar("cada celular recebe quem tirou", () =>
    [ana, bia, caio].every((m) => {
      const tirou = quemTirou(m.doc(m.t.lider(m.eu!.pid)), rodada);
      return !!tirou && tirou !== m.eu!.pid;
    }),
  );
  assert.equal(ana.doc(ana.t.lider(pb)), undefined, "Ana não recebe o sorteio da Bia");
  const tirados = [ana, bia, caio].map((m) => quemTirou(m.doc(m.t.lider(m.eu!.pid)), rodada));
  assert.equal(new Set(tirados).size, 3, "cada um foi tirado por alguém");

  // Votação: voto secreto, o organizador conta e publica.
  Acoes.abrirVotacao(org, true);
  await esperar("celulares veem a votação aberta", () => [ana, bia, caio].every((m) => montarVotacao(m.doc(m.t.voto)).estado === "aberta"));
  const rodadaVoto = montarVotacao(ana.doc(ana.t.voto)).rodada!;
  Acoes.votar(ana, rodadaVoto, "sitio");
  Acoes.votar(bia, rodadaVoto, "bar");
  Acoes.votar(caio, rodadaVoto, "sitio");
  assert.equal(bia.doc(bia.t.priv(pa)), undefined, "ninguém vê o voto dos outros");
  await esperar("organizador recebe os votos", () =>
    [pa, pb, pc].every((p) => !!org.doc(org.t.priv(p))?.voto),
  );
  Acoes.encerrarVotacao(org);
  await esperar("celulares veem o resultado: Sítio 2 × Bar 1", () =>
    [ana, bia, caio].every((m) => {
      const v = montarVotacao(m.doc(m.t.voto));
      return v.estado === "fechada" && v.resultado?.contagem.sitio === 2 && v.resultado.contagem.bar === 1;
    }),
  );

  // Reunião: sala de espera, quiz, resultado e ranking.
  Acoes.comecarReuniao(org, REUNIAO);
  let vivo = montarVivo(org.doc(org.t.vivo(REUNIAO)));
  Acoes.abrirPergunta(org, REUNIAO, vivo, "q1");
  await esperar("celulares veem o quiz aberto", () =>
    [ana, bia, caio].every((m) => montarVivo(m.doc(m.t.vivo(REUNIAO))).atual === "q1"),
  );
  const sessao = montarVivo(ana.doc(ana.t.vivo(REUNIAO))).sessao!;
  Acoes.responder(ana, sessao, "q1", { o: 1 });
  Acoes.responder(bia, sessao, "q1", { o: 0 });
  await new Promise((r) => setTimeout(r, 400));
  Acoes.responder(caio, sessao, "q1", { o: 1 });
  await esperar("organizador recebe as três respostas", () =>
    [pa, pb, pc].every((p) => !!respostaDe(org.doc(org.t.priv(p)), sessao, "q1")),
  );
  vivo = montarVivo(org.doc(org.t.vivo(REUNIAO)));
  const reuniao = reuniaoDe(org)!;
  const q1 = reuniao.perguntas[0];
  const gab = montarGabarito(org.doc(org.t.gab(REUNIAO)));
  const respostas = [pa, pb, pc].map((p) => respostaDe(org.doc(org.t.priv(p)), sessao, "q1"));
  const resultado = resultadoDe(q1, respostas, gab.q1);
  assert.deepEqual(resultado.contagem, [1, 2, 0]);
  const pontos = [pa, pb, pc].map((p, i) => ({ pid: p, nome: p, pts: pontosQuiz(q1, respostas[i], gab.q1, vivo.inicio) }));
  assert.ok(pontos[0].pts >= 90 && pontos[1].pts === 0 && pontos[2].pts > 0, JSON.stringify(pontos));
  assert.ok(pontos[0].pts >= pontos[2].pts, "quem respondeu antes ganha mais (ou igual)");
  const ranking = pontos.filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts);
  Acoes.mostrarResultado(org, REUNIAO, vivo, "q1", resultado, ranking);
  await esperar("celulares veem o resultado com a certa e o ranking", () =>
    [ana, bia, caio].every((m) => {
      const v = montarVivo(m.doc(m.t.vivo(REUNIAO)));
      return v.fase === "resultado" && v.mostrados.get("q1")?.certa === 1 && v.ranking.length === 2;
    }),
  );
  // Voltar ao quiz depois do resultado não reabre o tempo.
  const ab = vivo.aberturas.get("q1");
  Acoes.abrirPergunta(org, REUNIAO, montarVivo(org.doc(org.t.vivo(REUNIAO))), "q1");
  assert.equal(montarVivo(org.doc(org.t.vivo(REUNIAO))).aberturas.get("q1"), ab);
  assert.equal(montarVivo(org.doc(org.t.vivo(REUNIAO))).fase, "resultado");
  Acoes.encerrarReuniao(org, REUNIAO, ranking);
  await esperar("celulares veem o fim", () => [ana, bia, caio].every((m) => montarVivo(m.doc(m.t.vivo(REUNIAO))).estado === "fim"));

  // Roleta: todo mundo recebe o mesmo giro.
  const nome = Acoes.girarRoleta(org);
  await esperar("celulares recebem o giro da roleta", () => [ana, bia, caio].every((m) => montarRoleta(m.doc(m.t.roleta)).giro?.nome === nome));

  // Outro aparelho do organizador entra com a senha e lê os votos.
  const org2 = await Motor.abrir(g.celula, URLS);
  motores.push(org2);
  org2.conectar();
  await esperar("aparelho novo recebe a configuração", () => org2.temConfiguracao());
  assert.equal(await org2.entrarComoLider("senha errada 123"), "senha");
  assert.equal(await org2.entrarComoLider("organizadordeteste1"), "ok");
  await esperar("organizador 2 lê o voto da Ana", () => !!org2.doc(org2.t.priv(pa))?.voto);
  await esperar("organizador 2 tem o gabarito", () => montarGabarito(org2.doc(org2.t.gab(REUNIAO))).q1 === 1);

  // Zerar uma página só mexe nela; "zerar tudo" zera todas e volta o telão para o início.
  Acoes.zerarRoleta(org);
  await esperar("roleta zerada nos celulares", () => [ana, bia, caio].every((m) => montarRoleta(m.doc(m.t.roleta)).giro === null));
  assert.ok(montarRoleta(ana.doc(ana.t.roleta)).lugares.length >= 2, "os lugares continuam");
  assert.equal(montarVotacao(ana.doc(ana.t.voto)).estado, "fechada", "zerar a roleta não mexe na votação");
  Acoes.zerarVotacao(org);
  await esperar("votação zerada nos celulares", () =>
    [ana, bia, caio].every((m) => {
      const v = montarVotacao(m.doc(m.t.voto));
      return v.estado === "rascunho" && !v.rodada && !v.resultado && v.opcoes.length > 0;
    }),
  );
  Acoes.mostrarNoTelao(org, "roleta");
  Acoes.zerarTudo(org);
  await esperar("tudo zerado nos celulares", () =>
    [ana, bia, caio].every(
      (m) =>
        !montarAmigo(m.doc(m.t.amigo)).evento &&
        !montarVivo(m.doc(m.t.vivo(REUNIAO))).sessao &&
        montarPalco(m.doc(m.t.palco)).m === "inicio",
    ),
  );
  assert.ok(montarVivo(ana.doc(ana.t.vivo(REUNIAO))).estado === "espera", "reunião sem sessão: nada ao vivo");

  log("TUDO CERTO");
} finally {
  for (const m of motores) m.fechar();
}
process.exit(0);
