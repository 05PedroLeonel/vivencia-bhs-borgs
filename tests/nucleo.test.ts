// Testes do núcleo (sem rede): rode com `npm test` (Node 22.18+ executa TypeScript direto).
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirAlgumCofre, abrirToken, cofresDe, criarGenese, tokenDoEndereco } from "../src/lib/celula.ts";
import { hojeIso, isoDe } from "../src/lib/datas.ts";
import { agora, mesclar, type Doc } from "../src/lib/doc.ts";
import { classificar, TIPOS_JOGADOR, TIPOS_LIDER, TIPOS_PUBLICOS, topicos } from "../src/lib/topicos.ts";
import {
  chaveResposta,
  contarVotos,
  montarAmigo,
  montarMembro,
  montarPergunta,
  montarReuniao,
  montarSeminario,
  montarVivo,
  montarVotacao,
  palavrasDe,
  pontosQuiz,
  proximasSextas,
  quemTirou,
  respostaDe,
  resultadoDe,
  sortearAmigos,
  sortearSeminario,
  vencedores,
  type Pergunta,
} from "../src/lib/vivencia.ts";

/** Documento com todas as entradas no mesmo momento. */
const doc = (valores: Record<string, unknown>, t = 1000, por = "x"): Doc => {
  const d: Doc = {};
  for (const [k, v] of Object.entries(valores)) d[k] = [t, por, v];
  return d;
};

/** Aleatório previsível (para os testes de sorteio). */
function semente(n: number) {
  let s = n >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test("documentos convergem em qualquer ordem e o relógio só anda para frente", () => {
  const a: Doc = { x: [1, "a", 1], y: [5, "a", "velho"] };
  const b: Doc = { y: [7, "b", "novo"], z: [2, "b", true] };
  assert.deepEqual(mesclar(a, b).doc, mesclar(b, a).doc);
  assert.equal(mesclar(a, b).doc.y[2], "novo");
  assert.ok(agora() < agora());
});

test("tópicos: quem escreve o quê", () => {
  const t = topicos("base");
  assert.deepEqual(classificar("base", t.reuniao("abc")), { tipo: "reuniao", id: "abc" });
  assert.deepEqual(classificar("base", t.priv("p1")), { tipo: "priv", pid: "p1" });
  assert.equal(classificar("base", "base/reuniao"), null);
  assert.equal(classificar("base", "base/inventado"), null);
  for (const tipo of ["sem", "amigo", "voto", "roleta", "palco", "reuniao", "vivo", "gab", "lider"] as const) assert.ok(TIPOS_LIDER.has(tipo), tipo);
  assert.ok(TIPOS_JOGADOR.has("perfil") && TIPOS_JOGADOR.has("priv"));
  // Gabarito, respostas e o resultado do amigo oculto nunca vão com a chave pública da equipe.
  for (const tipo of ["gab", "priv", "lider"] as const) assert.ok(!TIPOS_PUBLICOS.has(tipo), tipo);
});

test("gênese: a senha de organizador abre as chaves; os documentos iniciais vão junto", async () => {
  const g = await criarGenese("Equipe Teste", ["Senha Do Teste 1"], {
    docs: [
      { rel: "reuniao/r1", valores: { titulo: "Demo", perguntas: [{ id: "a", tipo: "nota", texto: "Nota?" }] } },
      { rel: "gab/r1", valores: { certa: {} } },
      { rel: "roleta", valores: { lugares: ["A", "B"] } },
    ],
  });
  const c = await abrirToken(g.celula.token);
  assert.equal(c.id, g.celula.id);
  assert.equal(tokenDoEndereco(`#c=${g.celula.token}&telao=1`), g.celula.token);
  const cfg = g.docs.get(topicos(c.base).cfg);
  assert.ok(await abrirAlgumCofre(c, cofresDe(cfg), "senhadoteste1", g.publicas), "a senha vale sem espaços e maiúsculas");
  assert.equal(await abrirAlgumCofre(c, cofresDe(cfg), "outra senha 1", g.publicas), null);
  assert.ok(g.envelopes["reuniao/r1"] && g.envelopes["gab/r1"] && g.envelopes.roleta);
  await assert.rejects(criarGenese("X", ["Senha Do Teste 1"], { docs: [{ rel: "priv/abc", valores: {} }] }));
});

test("membro: nome, cor e foto validados; inscrição do amigo oculto vale só no evento atual", () => {
  const perfil = doc({
    p: { nome: "  Ana   Paula ", cor: "#123456", criadoEm: 5 },
    foto: "javascript:alert(1)",
    amigo: { ev: "ev1", participa: true, desejos: ["livro", "", "caneca", "x", "y"] },
  });
  const m = montarMembro("p1", perfil, "ev1");
  assert.equal(m?.nome, "Ana Paula");
  assert.equal(m?.foto, null);
  assert.deepEqual(m?.amigo, { participa: true, desejos: ["livro", "caneca", "x"] });
  assert.equal(montarMembro("p1", perfil, "ev2")?.amigo.participa, false);
  assert.equal(montarMembro("p1", doc({ p: { nome: "B", cor: "vermelho" } }), null)?.cor, "#1CE766");
  assert.equal(montarMembro("p1", undefined, null), null);
});

test("seminário: próximas sextas, cada pessoa antes de alguém repetir, sem a mesma pessoa em datas seguidas", () => {
  const sextas = proximasSextas(new Date(2026, 11, 9), 5); // quarta, 9/12/2026
  assert.deepEqual(sextas, ["2026-12-11", "2026-12-18", "2026-12-25", "2027-01-01", "2027-01-08"]);
  assert.equal(proximasSextas(new Date(2026, 11, 11), 1)[0], "2026-12-11", "sexta conta");
  const pessoas = ["Ana", "Bruno", "Carla", "Davi"];
  for (let s = 1; s < 60; s++) {
    const datas = proximasSextas(new Date(2026, 0, 1), 11);
    const itens = sortearSeminario(pessoas, datas, ["T1", "T2", "T3"], "sortear", semente(s));
    assert.equal(itens.length, 11);
    assert.deepEqual(new Set(itens.slice(0, 4).map((i) => i.p)), new Set(pessoas), "primeira roda com todos");
    assert.deepEqual(new Set(itens.slice(4, 8).map((i) => i.p)), new Set(pessoas), "segunda roda com todos");
    for (let k = 1; k < itens.length; k++) assert.notEqual(itens[k].p, itens[k - 1].p, "ninguém em duas datas seguidas");
    assert.deepEqual(new Set(itens.slice(0, 3).map((i) => i.t)), new Set(["T1", "T2", "T3"]), "temas sem repetir enquanto houver");
  }
  const escolher = sortearSeminario(["Ana"], ["2026-12-11"], ["T1"], "escolher", semente(1));
  assert.deepEqual(escolher, [{ d: "2026-12-11", p: "Ana" }]);
  assert.deepEqual(sortearSeminario([], ["2026-12-11"], [], "sortear"), []);
  const s = montarSeminario(doc({ pessoas: ["Ana", "", 3], datas: ["2026-12-11", "ontem"], sorteio: { id: "s1", itens: [{ d: "2026-12-11", p: "Ana" }, { d: "x", p: "B" }] } }));
  assert.deepEqual(s.pessoas, ["Ana"]);
  assert.deepEqual(s.datas, ["2026-12-11"]);
  assert.equal(s.sorteio?.itens.length, 1);
  assert.equal(s.modo, "sortear");
});

test("amigo oculto: ninguém tira a si mesmo, todo mundo é tirado uma vez, numa roda só", () => {
  for (let n = 2; n <= 40; n++) {
    const pids = Array.from({ length: n }, (_, i) => `p${i}`);
    for (let s = 1; s < 25; s++) {
      const pares = sortearAmigos(pids, semente(s * 97 + n));
      assert.equal(pares.size, n);
      assert.equal(new Set(pares.values()).size, n, "cada um é tirado uma vez");
      for (const [a, b] of pares) assert.notEqual(a, b, "ninguém tira a si mesmo");
      // Uma roda só: seguindo quem tirou quem, passa por todo mundo antes de voltar ao começo.
      let p = pids[0];
      const vistos = new Set<string>();
      while (!vistos.has(p)) {
        vistos.add(p);
        p = pares.get(p) as string;
      }
      assert.equal(vistos.size, n);
    }
  }
  assert.equal(sortearAmigos(["só"]).size, 0);
  const lider = doc({ amigo: { rodada: "r2", pid: "p9" } });
  assert.equal(quemTirou(lider, "r2"), "p9");
  assert.equal(quemTirou(lider, "r1"), null, "sorteio antigo não vale");
  const a = montarAmigo(doc({ evento: "e1", tipo: "amigolate", aberto: true, sorteio: { rodada: "r2", n: 5 } }));
  assert.equal(a.tipo, "amigolate");
  assert.equal(a.sorteio?.n, 5);
});

test("votação: conta só votos da rodada e das opções que existem; empate dá dois vencedores", () => {
  const v = montarVotacao(doc({ rodada: "r1", estado: "aberta", opcoes: [{ id: "a", nome: "Sítio" }, { id: "b", nome: "Bar" }, { id: "c", nome: "" }] }));
  assert.equal(v.opcoes.length, 2);
  assert.equal(v.pergunta, "Onde vai ser a confraternização?");
  const r = contarVotos(["a", "b", "a", null, "zzz"], v.opcoes);
  assert.deepEqual(r, { contagem: { a: 2, b: 1 }, total: 3 });
  assert.deepEqual(vencedores(r.contagem), ["a"]);
  assert.deepEqual(vencedores({ a: 2, b: 2 }).sort(), ["a", "b"]);
  assert.deepEqual(vencedores({ a: 0, b: 0 }), []);
});

test("reunião: perguntas validadas, respostas da sessão, nuvem, nota e quiz com pontos por rapidez", () => {
  assert.equal(montarPergunta({ id: "x", tipo: "escolha", texto: "Só uma opção", opcoes: ["A"] }), null);
  assert.equal(montarPergunta({ id: "x", tipo: "inventado", texto: "?" }), null);
  const quiz = montarPergunta({ id: "q", tipo: "quiz", texto: "Capital?", opcoes: ["A", "B", "C"], tempo: 10, pontos: 200 }) as Pergunta;
  assert.equal(quiz.tempo, 10);
  const r = montarReuniao("r1", doc({ titulo: "Sexta", perguntas: [quiz, { id: "bad" }] }));
  assert.equal(r?.perguntas.length, 1);
  assert.equal(montarReuniao("r1", doc({ titulo: "Sexta", apagada: true })), null);

  const priv = (t: number, v: unknown) => doc({ [chaveResposta("s1", "q")]: v }, t);
  assert.equal(respostaDe(priv(5000, { o: 1 }), "s2", "q"), null, "outra sessão não conta");
  const certo = respostaDe(priv(5000, { o: 1 }), "s1", "q");
  assert.equal(certo?.o, 1);
  // Abriu em 1000: quem acerta na hora ganha tudo, no fim do tempo ganha metade; depois do tempo, nada.
  assert.equal(pontosQuiz(quiz, respostaDe(priv(1000, { o: 1 }), "s1", "q"), 1, 1000), 200);
  assert.equal(pontosQuiz(quiz, respostaDe(priv(11_000, { o: 1 }), "s1", "q"), 1, 1000), 100);
  assert.equal(pontosQuiz(quiz, respostaDe(priv(13_000, { o: 1 }), "s1", "q"), 1, 1000), 0);
  assert.equal(pontosQuiz(quiz, respostaDe(priv(2000, { o: 2 }), "s1", "q"), 1, 1000), 0, "errou");
  assert.equal(pontosQuiz(quiz, null, 1, 1000), 0);

  const res = resultadoDe(quiz, [{ o: 1, quando: 1 }, { o: 1, quando: 2 }, { o: 0, quando: 3 }, null], 1);
  assert.deepEqual(res, { total: 3, contagem: [1, 2, 0], certa: 1 });
  const nuvem: Pergunta = { id: "n", tipo: "nuvem", texto: "?", opcoes: [], tempo: 20, pontos: 100 };
  assert.deepEqual(palavrasDe("Café, CAFÉ e   equipe!! de"), ["café", "equipe"]);
  const rn = resultadoDe(nuvem, [{ t: "café equipe", quando: 1 }, { t: "Café", quando: 2 }]);
  assert.deepEqual(rn.palavras, [["café", 2], ["equipe", 1]]);
  const nota: Pergunta = { ...nuvem, tipo: "nota" };
  assert.deepEqual(resultadoDe(nota, [{ n: 5, quando: 1 }, { n: 4, quando: 2 }, { n: 9, quando: 3 }]).notas, [0, 0, 0, 1, 1]);
  assert.equal(resultadoDe(nota, [{ n: 5, quando: 1 }, { n: 4, quando: 2 }]).media, 4.5);
  const varias: Pergunta = { ...quiz, tipo: "varias" };
  assert.deepEqual(resultadoDe(varias, [{ os: [0, 2], quando: 1 }, { os: [2], quando: 2 }]).contagem, [1, 0, 2]);
});

test("ao vivo: aberturas e resultados só da sessão atual", () => {
  const d: Doc = {
    ...doc({ sessao: "s2", estado: "aovivo", atual: "q2", fase: "resultado", ranking: [{ pid: "p1", nome: "Ana", pts: 150 }] }, 5000),
    "ab:q1": [2000, "x", { sessao: "s1" }],
    "ab:q2": [4000, "x", { sessao: "s2" }],
    "rev:q2": [4500, "x", { sessao: "s2", total: 3, contagem: [1, 2] }],
    "rev:q1": [2500, "x", { sessao: "s1", total: 1 }],
  };
  const v = montarVivo(d);
  assert.equal(v.inicio, 4000);
  assert.deepEqual([...v.aberturas.keys()], ["q2"]);
  assert.deepEqual([...v.mostrados.keys()], ["q2"]);
  assert.equal(v.ranking[0].pts, 150);
  assert.equal(montarVivo(undefined).estado, "espera");
});

test("datas no dia local", () => {
  assert.equal(isoDe(new Date(2026, 0, 5)), "2026-01-05");
  assert.match(hojeIso(), /^\d{4}-\d{2}-\d{2}$/);
});
