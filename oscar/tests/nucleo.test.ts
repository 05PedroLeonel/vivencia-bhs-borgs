// Testes do núcleo (sem rede): rode com `npm test` (Node 22.18+ executa TypeScript direto).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  abrirAlgumCofre,
  abrirAlgumCofreGeral,
  abrirCofreCelula,
  abrirToken,
  chaveDaCelula,
  cofresCelulaDe,
  cofresDe,
  cofresGeraisDe,
  criarGenese,
  normalizarSenha,
  tokenDoEndereco,
} from "../src/lib/celula.ts";
import * as C from "../src/lib/crypto.ts";
import { agora, atrasado, mesclar, type Doc } from "../src/lib/doc.ts";
import { abrirEnvelope, verificarEnvelope } from "../src/lib/envelope.ts";
import { configuracaoDe, senhaDeLider } from "../src/lib/lideres.ts";
import {
  AJUSTES_PADRAO,
  ajustes,
  apurar,
  categorias,
  contar,
  contInicial,
  estadoDe,
  ESTADO_INICIAL,
  classificacao,
  idImagemCategoria,
  lugarDe,
  guardarMaisVotados,
  quemVotou,
  maisVotados,
  maxEscolhas,
  votacaoUnica,
  pendentes,
  percentuais,
  pessoasExtras,
  proximaCategoria,
  quantosPodemVotar,
  resultados,
  rodadaAberta,
  semVotos,
  votantesDe,
  type Categoria,
  type Resultado,
} from "../src/lib/oscar.ts";
import { etapaRevelacao, momentoDoPasso, REVELACAO, roteiroRevelacao } from "../src/lib/revelacao.ts";
import { abrirSala, chaveDaSala, identidadeNormalizada, selarSala } from "../src/lib/sala.ts";
import { PADRAO, SUGESTOES } from "../src/lib/sugestoes.ts";
import { classificar, topicos } from "../src/lib/topicos.ts";
import { fotoValida, membroDe } from "../src/lib/visao.ts";

/** Monta um documento com todas as entradas no mesmo momento. */
const doc = (valores: Record<string, unknown>, t = 1000, por = "x"): Doc => {
  const d: Doc = {};
  for (const [k, v] of Object.entries(valores)) d[k] = [t, por, v];
  return d;
};

test("documentos convergem em qualquer ordem", () => {
  const a: Doc = { x: [1, "a", 1], y: [5, "a", "velho"] };
  const b: Doc = { y: [7, "b", "novo"], z: [2, "b", true] };
  const ab = mesclar(a, b).doc;
  const ba = mesclar(b, a).doc;
  assert.deepEqual(ab, ba);
  assert.equal(ab.y[2], "novo");
  assert.equal(atrasado(b, ab), true);
  assert.equal(mesclar(ab, b).mudou, false);
  assert.ok(agora() < agora());
});

test("tópicos da sala", () => {
  const t = topicos("ns/abc");
  assert.deepEqual(classificar("ns/abc", t.vivo("cerimonia")), { tipo: "vivo", id: "cerimonia" });
  assert.deepEqual(classificar("ns/abc", t.gab("oscar")), { tipo: "gab", id: "oscar" });
  assert.deepEqual(classificar("ns/abc", t.img("x-abc123")), { tipo: "img", id: "x-abc123" });
  assert.deepEqual(classificar("ns/abc", t.img("cat-cAb12")), { tipo: "img", id: "cat-cAb12" });
  assert.deepEqual(classificar("ns/abc", t.priv("p1")), { tipo: "priv", pid: "p1" });
  assert.equal(classificar("ns/abc", "ns/abc/vivo/a/b"), null);
  assert.equal(classificar("ns/abc", "ns/abc/perfil/../x"), null);
});

test("categorias prontas de trabalho, sem repetir, dentro dos limites; as 8 padrão existem", () => {
  assert.ok(SUGESTOES.length >= 40);
  const titulos = SUGESTOES.map((s) => s.titulo.toLowerCase());
  assert.equal(new Set(titulos).size, SUGESTOES.length, "títulos repetidos");
  for (const s of SUGESTOES) {
    assert.ok(s.titulo.length > 2 && s.titulo.length <= 60, s.titulo);
    assert.ok(s.descricao.length > 10 && s.descricao.length <= 160, s.titulo);
    assert.ok(!/^o mais |^a mais /i.test(s.titulo), `sem "o mais": ${s.titulo}`);
  }
  assert.equal(PADRAO.length, 8);
  for (const t of PADRAO)
    assert.ok(
      SUGESTOES.some((s) => s.titulo === t),
      t,
    );
  const cats = categorias(doc(contInicial()));
  assert.equal(cats.length, 8);
  assert.deepEqual(
    cats.map((c) => c.titulo),
    PADRAO,
    "na ordem padrão",
  );
  assert.ok(cats.every((c) => c.modo === "pessoal"));
  assert.deepEqual(ajustes(doc(contInicial())), AJUSTES_PADRAO);
});

test("categorias e pessoas inválidas não aparecem; ajustes fora do limite são corrigidos", () => {
  const cont = doc({
    "cat:a": { id: "a", titulo: "Chef do Lanche", descricao: "", ordem: 20, modo: "pessoal" },
    "cat:b": { id: "b", titulo: "Look do Ano", descricao: "x", ordem: 10, modo: "todos" },
    "cat:c": { id: "c", titulo: "", descricao: "", ordem: 5, modo: "pessoal" },
    "cat:d": { id: "d", titulo: "Ok", descricao: "", ordem: 1, modo: "outro" },
    "cat:e": { id: "e", titulo: "Com imagem", descricao: "", ordem: 30, modo: "lider", img: 123 },
    "cat:f": { id: "f", titulo: "Imagem errada", descricao: "", ordem: 40, modo: "lider", img: "x" },
    "pessoa:x-1": { id: "x-1", nome: "Vó Maria", cor: "#fff", criadoEm: 1 },
    "pessoa:p-2": { id: "p-2", nome: "Sem prefixo", cor: "#fff", criadoEm: 1 },
    ajustes: { segVotacao: 2, segIndicacao: 9999, indicados: 9, votoProprio: "sim", escolhas: 7 },
  });
  assert.deepEqual(
    categorias(cont).map((c) => c.id),
    ["b", "a", "e"],
  );
  assert.equal(categorias(cont).find((c) => c.id === "e")?.img, 123);
  assert.equal(idImagemCategoria("e"), "cat-e");
  assert.deepEqual(
    pessoasExtras(cont).map((p) => p.id),
    ["x-1"],
  );
  const a = ajustes(cont);
  assert.equal(a.segVotacao, 10);
  assert.equal(a.segIndicacao, 600);
  assert.equal(a.indicados, 5);
  assert.equal(a.votoProprio, false);
  assert.equal(a.escolhas, 3, "no máximo 3 pessoas por voto");
  assert.equal(AJUSTES_PADRAO.escolhas, 1, "o padrão é votar em 1 pessoa");
  assert.equal(ajustes(doc({ ajustes: { escolhas: 0 } })).escolhas, 1);
});

test("estado ao vivo: valores estranhos voltam ao tapete; número de votantes só da rodada aberta", () => {
  assert.deepEqual(estadoDe(undefined), ESTADO_INICIAL);
  assert.deepEqual(estadoDe(doc({ estado: { fase: "hackear" } })), ESTADO_INICIAL);
  const e = estadoDe(
    doc({ estado: { fase: "votacao", cat: "a", indicados: ["p1", 3, "p2"], rodada: "v1", fim: 50, seg: 30, t: 9 } }),
  );
  assert.deepEqual(e.indicados, ["p1", "p2"]);
  assert.equal(rodadaAberta(e), true);
  assert.equal(e.escolhas, null);
  assert.equal(maxEscolhas(e), 1);
  assert.equal(maxEscolhas({ ...e, fase: "indicacao" }), 3, "rodada aberta pela versão antiga");
  const nova = estadoDe(doc({ estado: { fase: "indicacao", cat: "a", indicados: [], rodada: "i1", escolhas: 1, t: 9 } }));
  assert.equal(maxEscolhas(nova), 1, "a rodada diz em quantas pessoas cada um vota");
  assert.equal(maxEscolhas({ ...nova, escolhas: 2 }), 2);
  assert.equal(estadoDe(doc({ estado: { fase: "indicacao", escolhas: 9 } })).escolhas, null, "valor estranho não vale");
  assert.equal(rodadaAberta({ ...e, fase: "apuracao" }), false);
  const vivo = doc({ votantes: { r: "v1", n: 7 } });
  assert.equal(votantesDe(vivo, "v1"), 7);
  assert.equal(votantesDe(vivo, "v2"), 0, "número de outra rodada não vale");
});

const voto = (rodada: string, ids: unknown) => doc({ [`v:${rodada}`]: { ids } });

test("contagem: cada um vale uma vez, sem nomes repetidos, fora da lista ou acima do limite; sem voto em si mesmo", () => {
  const validos = new Set(["ana", "bia", "caio", "duda"]);
  const privs: Array<[string, Doc | undefined]> = [
    ["ana", voto("i1", ["bia", "bia", "caio", "duda", "eva"])], // repetido e acima do limite
    ["bia", voto("i1", ["bia", "ana"])], // voto em si mesma não conta
    ["caio", voto("i1", ["zzz"])], // ninguém válido: não conta como votante
    ["duda", voto("i2", ["ana"])], // outra rodada
    ["eva", undefined],
  ];
  const c = contar("i1", privs, validos, { max: 3, votoProprio: false });
  assert.equal(c.votantes, 2);
  assert.deepEqual(Object.fromEntries(c.votos), { bia: 1, caio: 1, duda: 1, ana: 1 });
  const proprio = contar("i1", privs, validos, { max: 3, votoProprio: true });
  assert.equal(proprio.votos.get("bia"), 2, "liberado, o voto em si mesma conta");
  const um = contar("i1", privs, validos, { max: 1, votoProprio: false });
  assert.deepEqual(Object.fromEntries(um.votos), { bia: 1, ana: 1 });
});

test("indicados: os mais indicados, sem desempate: empate no corte entra junto, ninguém empatado fica de fora por ordem", () => {
  const c = (o: Record<string, number>) => ({ votos: new Map(Object.entries(o)), votantes: 9 });
  assert.deepEqual(maisVotados(c({ a: 5, b: 3, c: 3, d: 1 }), 3), ["a", "b", "c"]);
  assert.deepEqual(
    maisVotados(c({ a: 5, b: 3, c: 2, d: 2, e: 2 }), 3),
    ["a", "b", "c", "d", "e"],
    "empate no 3º lugar entra",
  );
  assert.equal(maisVotados(c({ a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1 }), 3).length, 8, "cabem 8");
  const nove = { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1 };
  assert.deepEqual(
    maisVotados(c({ z: 3, ...nove }), 3),
    ["z"],
    "9 empatados no corte não cabem: o grupo inteiro fica de fora (nenhum entra no lugar de outro)",
  );
  assert.equal(maisVotados(c(nove), 3).length, 9, "se não sobrar ninguém, entram todos os empatados");
  assert.deepEqual(maisVotados(c({ a: 2, b: 0 }), 3), ["a"], "quem não teve voto não é indicado");
  assert.deepEqual(maisVotados(c({}), 3), []);
});

test("votação só com todo mundo: 'Todo mundo concorre' ou 1 indicado nos Ajustes", () => {
  const cat = (modo: "pessoal" | "lider" | "todos") => ({ id: "a", titulo: "A", descricao: "", ordem: 1, modo });
  const um = { ...AJUSTES_PADRAO, indicados: 1 };
  const tres = { ...AJUSTES_PADRAO, indicados: 3 };
  assert.equal(votacaoUnica(cat("pessoal"), um), true, "1 indicado: sem indicação e sem votação final");
  assert.equal(votacaoUnica(cat("pessoal"), tres), false);
  assert.equal(votacaoUnica(cat("todos"), tres), true);
  assert.equal(votacaoUnica(cat("lider"), um), false);
  assert.equal(votacaoUnica(undefined, um), false);
});

test("resultado com muita gente: vencedores sempre; empatados entram ou ficam de fora juntos", () => {
  const c = (o: Record<string, number>) => ({ votos: new Map(Object.entries(o)), votantes: 9 });
  const votos = { a: 5, b: 3, c: 3, d: 2, e: 2, f: 2, g: 1, h: 1, i: 1, j: 1 };
  assert.deepEqual(guardarMaisVotados(c(votos), ["a"]), ["a", "b", "c", "d", "e", "f"], "o grupo de 1 voto (4) não cabe");
  assert.deepEqual(guardarMaisVotados(c({ a: 2, b: 2, c: 1 }), ["a", "b"]), ["a", "b", "c"]);
  const dez = Object.fromEntries("abcdefghij".split("").map((x) => [x, 1]));
  assert.equal(guardarMaisVotados(c(dez), Object.keys(dez)).length, 10, "todos empatados em 1º: todos ficam");
});

test("quem votou: só quem tem voto válido na rodada (para o aviso de recebido)", () => {
  const voto = (rodada: string, ids: unknown) => ({ [`v:${rodada}`]: [1, "x", { ids }] }) as never;
  const privs: Array<[string, never]> = [
    ["ana", voto("r1", ["bia"])],
    ["bia", voto("r1", [])],
    ["caio", voto("r0", ["ana"])],
    ["davi", voto("r1", ["davi"])],
    ["eva", voto("r1", ["ze"])],
  ];
  const validos = new Set(["ana", "bia", "caio", "davi"]);
  assert.deepEqual(quemVotou("r1", privs, validos, false), ["ana"], "vazio, outra rodada, em si mesmo e fora da lista não contam");
  assert.deepEqual(quemVotou("r1", privs, validos, true), ["ana", "davi"], "com voto em si mesmo liberado");
});

test("apuração: vencedor, empate e ninguém votou", () => {
  const c = (o: Record<string, number>) => ({ votos: new Map(Object.entries(o)), votantes: 9 });
  assert.deepEqual(apurar(c({ a: 4, b: 2 }), ["a", "b", "c"]), { vencedores: ["a"], empate: false });
  assert.deepEqual(apurar(c({ a: 3, b: 3, c: 1 }), ["a", "b", "c"]), { vencedores: ["a", "b"], empate: true });
  assert.deepEqual(
    apurar(c({ x: 9 }), ["a", "b"]),
    { vencedores: [], empate: false },
    "voto fora dos indicados não vale",
  );
});

test("resultados: porcentagens, revelados x pendentes e próxima categoria", () => {
  const r: Resultado = {
    cat: "a",
    vencedores: ["p1"],
    indicados: ["p1", "p2", "p3"],
    votos: { p1: 5, p2: 3, p3: 0 },
    total: 8,
    nomes: {},
    quando: 1,
  };
  assert.deepEqual(percentuais(r), { p1: 63, p2: 38, p3: 0 });
  assert.deepEqual(percentuais({ ...r, votos: {} }), { p1: 0, p2: 0, p3: 0 });
  assert.deepEqual(percentuais({ ...r, indicados: ["p1"], total: 10 }), { p1: 50 }, "conta sobre todos que votaram");
  assert.equal(resultados(doc({ "r:a": r, "p:b": r, "r:zz": { lixo: true } })).size, 1);
  assert.equal(pendentes(doc({ "r:a": r, "p:b": r })).get("b")?.total, 8);
  const cats = ["a", "b", "c", "d"].map(
    (id, i) => ({ id, titulo: id, descricao: "", ordem: i, modo: "pessoal" }) as Categoria,
  );
  assert.equal(proximaCategoria(cats, new Set(["a"]), null)?.id, "b");
  assert.equal(proximaCategoria(cats, new Set(["a", "c"]), "b")?.id, "d");
  assert.equal(proximaCategoria(cats, new Set(["c", "d"]), "b")?.id, "a", "volta para a que ficou para trás");
  assert.equal(proximaCategoria(cats, new Set(["a", "b", "c", "d"]), "d"), null);
});

test("participantes: foto válida, nome padrão", () => {
  const foto = "data:image/jpeg;base64," + "A".repeat(100);
  assert.equal(fotoValida(foto), foto);
  assert.equal(fotoValida("javascript:alert(1)"), null);
  assert.equal(fotoValida("data:image/jpeg;base64," + "A".repeat(70_000)), null, "grande demais");
  const p = membroDe("p1", doc({ p: { nome: "  ", cor: "#fff", criadoEm: 5 }, foto }));
  assert.equal(p.nome, "Participante");
  assert.equal(p.foto, foto);
  assert.equal(p.extra, false);
});

test("gênese: senhas pessoais abrem o painel; a geral só cria salas; começa com as 8 categorias", async () => {
  const g = await criarGenese("Equipe Teste", ["Pedro Teste 1", "Maria-Teste-2"], { gerais: ["Geral Teste 9"] });
  const cel = await abrirToken(g.celula.token);
  assert.equal(tokenDoEndereco(`#c=${g.celula.token}&telao=1`), g.celula.token, "link do telão");
  const t = topicos(cel.base);
  const cfg = g.docs.get(t.cfg);
  assert.equal(cofresDe(cfg).length, 2);
  assert.equal(cofresGeraisDe(cfg).length, 1);
  assert.ok(await abrirAlgumCofre(cel, cofresDe(cfg), "pedroteste1", g.publicas), "sem espaço e maiúscula");
  assert.equal(await abrirAlgumCofre(cel, cofresDe(cfg), "Geral Teste 9", g.publicas), null, "geral não abre o painel");
  assert.equal(await abrirAlgumCofreGeral(cel, cofresGeraisDe(cfg), "geralteste9"), true);
  assert.equal(normalizarSenha(" Ção  Ã "), "caoa");
  assert.deepEqual(Object.keys(g.envelopes).sort(), ["cfg", "cont"]);
  const ver = await C.importarAssinaturaPub(g.publicas.sig);
  assert.ok(await verificarEnvelope(t.cont, g.envelopes.cont, ver));
  const cont = await abrirEnvelope(t.cont, g.envelopes.cont, await chaveDaCelula(cel));
  assert.equal(categorias(cont ?? undefined).length, 8);
  for (const env of Object.values(g.envelopes)) assert.ok(JSON.stringify(env).length < 90_000);
  const conf = await configuracaoDe(cel, [g.envelopes.cfg]);
  assert.equal((await senhaDeLider(cel, conf, "MARIA-teste-2")).status, "ok");
  assert.equal((await senhaDeLider(cel, conf, "GERAL TESTE 9")).status, "geral");
  assert.equal((await senhaDeLider(cel, conf, "nada-a-ver-123")).status, "senha");
});

test("cofre da célula: qualquer senha pessoal da célula abre a sala criada", async () => {
  const mae = await criarGenese("Equipe Teste", ["Pedro Teste 1", "Ana Teste 2"], { gerais: ["Geral Teste 9"] });
  const celMae = await abrirToken(mae.celula.token);
  const cfgMae = await configuracaoDe(celMae, [mae.envelopes.cfg]);
  const pedro = await senhaDeLider(celMae, cfgMae, "Pedro Teste 1");
  assert.equal(pedro.status, "ok");
  if (pedro.status !== "ok") return;
  const sala = await criarGenese("Sala da célula", ["lider-da-sala-1"], {
    maes: [{ celula: celMae, segredos: pedro.segredos }],
  });
  const celSala = await abrirToken(sala.celula.token);
  const cfgSala = sala.docs.get(topicos(celSala.base).cfg);
  const ana = await senhaDeLider(celMae, cfgMae, "anateste2");
  assert.equal(ana.status, "ok");
  if (ana.status !== "ok") return;
  const s = await abrirCofreCelula(
    celSala,
    cofresCelulaDe(cfgSala)[0],
    { celula: celMae, segredos: ana.segredos },
    sala.publicas,
  );
  assert.deepEqual(s, sala.segredos);
});

test("sala fechada guarda a validade das salas temporárias", async () => {
  const id = { celula: "Suporte", setor: "Dois", unidade: "Matriz" };
  assert.equal(identidadeNormalizada(id), "suporte|dois|matriz");
  const { topico, chave } = await chaveDaSala(id, "senha-sala");
  assert.ok(topico.startsWith("oscar-bhs-borgs/v1/sala/"), "não se mistura com as salas dos outros sites");
  const token = "a".repeat(43) + "." + "b".repeat(22);
  const env = await selarSala(chave, topico, { ...id, token, criadoEm: 1, expiraEm: 5000 });
  assert.equal((await abrirSala(chave, topico, env))?.expiraEm, 5000);
});

/** Resultado de teste a partir dos votos de cada indicado. */
const resultadoCom = (votos: Record<string, number>, extra: Partial<Resultado> = {}): Resultado => {
  const indicados = Object.keys(votos);
  const max = Math.max(0, ...Object.values(votos));
  return {
    cat: "c",
    vencedores: max > 0 ? indicados.filter((id) => votos[id] === max) : [],
    indicados,
    votos,
    total: Object.values(votos).reduce((a, b) => a + b, 0),
    nomes: {},
    quando: 1,
    ...extra,
  };
};

test("classificação: 1º, 2º, 3º...; empate divide o lugar; sem voto fica sem lugar", () => {
  const r = resultadoCom({ a: 2, b: 5, c: 2, d: 0, e: 1 });
  assert.deepEqual(
    classificacao(r).map((l) => [l.lugar, l.ids, l.votos]),
    [
      [1, ["b"], 5],
      [2, ["a", "c"], 2],
      [3, ["e"], 1],
    ],
  );
  assert.deepEqual(semVotos(r), ["d"]);
  assert.equal(lugarDe(r, "c"), 2);
  assert.equal(lugarDe(r, "e"), 3, "depois de um empate o próximo lugar vem logo em seguida");
  assert.equal(lugarDe(r, "d"), null);
  assert.deepEqual(classificacao(resultadoCom({ a: 0, b: 0 })), [], "ninguém votou: ninguém tem lugar");
  const empate = resultadoCom({ a: 3, b: 3, c: 1 });
  assert.deepEqual(empate.vencedores, ["a", "b"]);
  assert.deepEqual(
    classificacao(empate).map((l) => [l.lugar, l.ids]),
    [
      [1, ["a", "b"]],
      [2, ["c"]],
    ],
    "empate em 1º: os dois ficam com o 1º lugar",
  );
});

test("revelação: do último lugar até o 2º, depois o envelope do 1º e o pódio", () => {
  const r = resultadoCom({ a: 6, b: 5, c: 4, d: 3, e: 2, f: 1, g: 0 });
  const rot = roteiroRevelacao(r);
  assert.deepEqual(
    rot.passos.map((p) => p.lugar),
    [5, 4, 3, 2],
    "um por um, do 5º ao 2º (o 6º e quem não teve voto aparecem só no pódio)",
  );
  assert.equal(rot.passos[0].inicio, REVELACAO.luzes);
  assert.equal(rot.passos[0].fim - rot.passos[0].inicio, REVELACAO.lugarCurto);
  assert.equal(rot.passos[3].fim - rot.passos[3].inicio, REVELACAO.lugar);
  assert.equal(rot.envelope, rot.passos[3].fim);
  assert.equal(rot.vencedor, rot.envelope + REVELACAO.envelope + REVELACAO.abre);
  assert.equal(rot.podio, rot.vencedor + REVELACAO.vencedor);

  assert.equal(etapaRevelacao(rot, 0).etapa, "luzes");
  const quinto = etapaRevelacao(rot, REVELACAO.luzes + 10);
  assert.deepEqual([quinto.etapa, quinto.passo?.lugar, quinto.aceso], ["lugar", 5, false], "caminhando no escuro");
  assert.equal(etapaRevelacao(rot, momentoDoPasso(rot.passos[0])).aceso, true, "o holofote acendeu");
  assert.equal(etapaRevelacao(rot, rot.passos[3].inicio).passo?.lugar, 2);
  assert.equal(etapaRevelacao(rot, rot.envelope).etapa, "envelope");
  assert.equal(etapaRevelacao(rot, rot.abre).etapa, "abre");
  assert.equal(etapaRevelacao(rot, rot.vencedor).etapa, "vencedor");
  assert.equal(etapaRevelacao(rot, Number.POSITIVE_INFINITY).etapa, "podio", "quem abriu depois vê o pódio");
  assert.equal(etapaRevelacao(null, 99_999).etapa, "luzes", "sem resultado, espera no escuro");

  const empate = roteiroRevelacao(resultadoCom({ a: 3, b: 1, c: 1 }));
  assert.deepEqual(
    empate.passos.map((p) => [p.lugar, p.ids]),
    [[2, ["b", "c"]]],
    "quem empatou aparece junto",
  );
  const sozinho = roteiroRevelacao(resultadoCom({ a: 2 }));
  assert.deepEqual([sozinho.passos.length, sozinho.envelope, sozinho.podio], [0, REVELACAO.luzes, null]);
  const comSemVoto = roteiroRevelacao(resultadoCom({ a: 2, b: 0 }));
  assert.equal(comSemVoto.passos.length, 0, "quem não teve voto não é apresentado no tapete");
  assert.notEqual(comSemVoto.podio, null, "mas aparece no pódio final");
  assert.deepEqual(roteiroRevelacao(resultadoCom({ a: 0, b: 0 })).lugares, []);
});

test("indicados: dá para levar só 1 para a votação; quem é a única opção não entra na conta de quem vota", () => {
  assert.equal(ajustes(doc({ ajustes: { indicados: 1 } })).indicados, 1);
  assert.equal(ajustes(doc({ ajustes: { indicados: 0 } })).indicados, 1, "abaixo de 1 vira 1");
  const c = (o: Record<string, number>) => ({ votos: new Map(Object.entries(o)), votantes: 9 });
  assert.deepEqual(maisVotados(c({ a: 5, b: 3, c: 1 }), 1), ["a"]);
  assert.deepEqual(maisVotados(c({ a: 4, b: 4, c: 1 }), 1), ["a", "b"], "empate no topo: vão os dois");
  assert.equal(quantosPodemVotar(["a", "b", "c"], ["a"], false), 2, "o único indicado não vota em si mesmo");
  assert.equal(quantosPodemVotar(["a", "b", "c"], ["a"], true), 3, "a não ser que os líderes deixem");
  assert.equal(quantosPodemVotar(["a", "b", "c"], ["a", "b"], false), 3);
  assert.equal(quantosPodemVotar(["a", "b"], ["x-1"], false), 2, "indicado sem celular: todos votam");
  assert.equal(quantosPodemVotar(["a"], [], false), 0);
});
