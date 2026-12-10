// Reunião interativa: quem organiza monta as perguntas (escolha, várias, escrita, nuvem, nota, quiz)
// e conduz ao vivo; quem participa responde no celular; o telão mostra a pergunta e os resultados.
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Flag,
  ListChecks,
  ListTodo,
  MessageSquareText,
  MonitorPlay,
  Pencil,
  Play,
  Plus,
  Send,
  Star,
  Timer,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import * as Acoes from "../lib/acoes";
import { idAleatorio } from "../lib/crypto";
import {
  LIMITES,
  pontosQuiz,
  respostaDe,
  TIPOS,
  type Pergunta,
  type Reuniao,
  type TipoPergunta,
  type Vivo,
} from "../lib/vivencia";
import { Cabecalho, Confirmar, Personagem, useAvisar, Vazio } from "../ui/comum";
import { ZerarPagina } from "../ui/zerar";
import {
  useEu,
  useGabarito,
  useMembros,
  useMotor,
  useOrganizador,
  usePalco,
  useReunioes,
  useVersaoDocs,
  useVivo,
} from "../ui/contexto";
import { confete, tocar, vibrar } from "../ui/efeitos";
import { calcularRanking, LETRAS, Podio, Ranking, ResultadoView, useRespostas, useResultadoAoVivo } from "./Resultados";

const ICONES: Record<TipoPergunta, ReactNode> = {
  escolha: <ListChecks size={18} />,
  varias: <ListTodo size={18} />,
  texto: <MessageSquareText size={18} />,
  nuvem: <Cloud size={18} />,
  nota: <Star size={18} />,
  quiz: <Trophy size={18} />,
};

type Rota = { tela: "lista" } | { tela: "editar"; id: string } | { tela: "conduzir"; id: string };

export function Reunioes({ voltar }: { voltar: () => void }) {
  const org = useOrganizador();
  const [rota, setRota] = useState<Rota>({ tela: "lista" });
  if (!org) return <ParticiparReuniao voltar={voltar} />;
  if (rota.tela === "editar") return <EditorReuniao id={rota.id} voltar={() => setRota({ tela: "lista" })} />;
  if (rota.tela === "conduzir") return <ConduzirReuniao id={rota.id} voltar={() => setRota({ tela: "lista" })} />;
  return <ListaReunioes voltar={voltar} abrir={setRota} />;
}

// ------------------------------------------------------------------ lista (organizador)

function ListaReunioes({ voltar, abrir }: { voltar: () => void; abrir: (r: Rota) => void }) {
  const m = useMotor();
  useVersaoDocs();
  const reunioes = useReunioes();
  return (
    <div className="pagina">
      <Cabecalho titulo="Reunião interativa" sub="Monte as perguntas e conduza ao vivo" voltar={voltar} />
      <button className="botao primario largo" onClick={() => abrir({ tela: "editar", id: idAleatorio(6) })}>
        <Plus size={18} /> Nova reunião
      </button>
      {!reunioes.length && (
        <Vazio titulo="Nenhuma reunião ainda" texto="Crie uma reunião com enquetes, nuvem de palavras, perguntas escritas ou quiz." />
      )}
      <ul className="lista-cartoes">
        {reunioes.map((r) => {
          const v = estadoVivo(m, r.id);
          return (
            <li key={r.id} className="cartao item-reuniao">
              <div className="item-reuniao-textos">
                <strong>{r.titulo}</strong>
                <span>
                  {r.perguntas.length} {r.perguntas.length === 1 ? "pergunta" : "perguntas"}
                  {r.perguntas.some((p) => p.tipo === "quiz") ? " · com quiz" : ""}
                </span>
                {v !== "fim" && v !== "nada" && (
                  <small className="ativo">
                    <span className="pulso" /> {v === "espera" ? "Sala de espera aberta" : "Ao vivo agora"}
                  </small>
                )}
              </div>
              <div className="linha-botoes">
                <button className="botao fantasma pequeno" onClick={() => abrir({ tela: "editar", id: r.id })}>
                  <Pencil size={16} /> Editar
                </button>
                <button className="botao primario pequeno" disabled={!r.perguntas.length} onClick={() => abrir({ tela: "conduzir", id: r.id })}>
                  <Play size={16} /> Conduzir
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {reunioes.some((r) => estadoVivo(m, r.id) !== "nada") && (
        <ZerarPagina
          rotulo="Zerar as reuniões"
          titulo="Zerar as reuniões?"
          explica="Encerra o que estiver ao vivo e apaga as respostas, os resultados e o ranking de todas as reuniões. As perguntas continuam."
          feito="Reuniões zeradas."
          aoZerar={() => Acoes.zerarReunioes(m)}
        />
      )}
    </div>
  );
}

function estadoVivo(m: ReturnType<typeof useMotor>, id: string): "nada" | Vivo["estado"] {
  const d = m.doc(m.t.vivo(id));
  if (!d) return "nada";
  const e = d.estado?.[2];
  return e === "espera" || e === "aovivo" || e === "fim" ? e : "nada";
}

// ------------------------------------------------------------------ editor

function perguntaNova(tipo: TipoPergunta): Pergunta {
  const comOpcoes = tipo === "escolha" || tipo === "varias" || tipo === "quiz";
  return { id: Acoes.novaPerguntaId(), tipo, texto: "", opcoes: comOpcoes ? ["", ""] : [], tempo: 20, pontos: 100 };
}

function EditorReuniao({ id, voltar }: { id: string; voltar: () => void }) {
  const m = useMotor();
  const avisar = useAvisar();
  const reunioes = useReunioes();
  const gabSalvo = useGabarito(id);
  const existente = reunioes.find((r) => r.id === id);
  const [titulo, setTitulo] = useState(existente?.titulo ?? "");
  const [perguntas, setPerguntas] = useState<Pergunta[]>(existente?.perguntas ?? []);
  const [certas, setCertas] = useState<Record<string, number>>(gabSalvo);
  const [apagar, setApagar] = useState(false);
  const [mudou, setMudou] = useState(false);

  // Quando o gabarito chega depois (outro aparelho), entra no editor se ninguém mexeu ainda.
  useEffect(() => {
    if (!mudou) setCertas(gabSalvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gabSalvo]);

  const mexer = (f: (ps: Pergunta[]) => Pergunta[]) => {
    setPerguntas(f);
    setMudou(true);
  };
  const atualizar = (i: number, p: Partial<Pergunta>) => mexer((ps) => ps.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const problemas = perguntas
    .map((p, i) => {
      if (!p.texto.trim()) return `A pergunta ${i + 1} está sem texto.`;
      const opcoes = p.opcoes.filter((o) => o.trim());
      if ((p.tipo === "escolha" || p.tipo === "varias" || p.tipo === "quiz") && opcoes.length < 2)
        return `A pergunta ${i + 1} precisa de pelo menos 2 opções.`;
      if (p.tipo === "quiz" && (certas[p.id] === undefined || !p.opcoes[certas[p.id]]?.trim()))
        return `Marque a resposta certa do quiz na pergunta ${i + 1}.`;
      return null;
    })
    .filter(Boolean);

  const salvar = () => {
    if (!titulo.trim()) return avisar({ texto: "Dê um título para a reunião.", tipo: "erro" });
    if (problemas.length) return avisar({ texto: problemas[0] as string, tipo: "erro" });
    // Tira opções vazias mantendo a resposta certa do quiz no lugar.
    const novasCertas: Record<string, number> = {};
    const limpas = perguntas.map((p) => {
      if (!p.opcoes.length) return { ...p, texto: p.texto.trim() };
      const indices = p.opcoes.map((o, i) => (o.trim() ? i : -1)).filter((i) => i >= 0);
      if (p.tipo === "quiz" && certas[p.id] !== undefined) novasCertas[p.id] = indices.indexOf(certas[p.id]);
      return { ...p, texto: p.texto.trim(), opcoes: indices.map((i) => p.opcoes[i].trim()) };
    });
    Acoes.salvarReuniao(m, id, titulo, limpas, novasCertas);
    setMudou(false);
    tocar("ok");
    avisar({ texto: "Reunião salva.", tipo: "ok" });
    voltar();
  };

  return (
    <div className="pagina editor">
      <Cabecalho
        titulo={existente ? "Editar reunião" : "Nova reunião"}
        sub={`${perguntas.length} ${perguntas.length === 1 ? "pergunta" : "perguntas"}`}
        voltar={voltar}
      />
      <label className="campo">
        <span>Título</span>
        <input value={titulo} onChange={(e) => (setTitulo(e.target.value), setMudou(true))} maxLength={80} placeholder="Ex.: Reunião de sexta" />
      </label>

      <ol className="editor-perguntas">
        {perguntas.map((p, i) => (
          <li key={p.id} className="cartao editor-pergunta">
            <div className="editor-pergunta-topo">
              <span className="tipo-chip">
                {ICONES[p.tipo]} {TIPOS[p.tipo].nome}
              </span>
              <div className="linha-botoes">
                <button className="botao-icone" aria-label="Subir" disabled={i === 0} onClick={() => mexer((ps) => trocar(ps, i, i - 1))}>
                  <ArrowUp size={18} />
                </button>
                <button
                  className="botao-icone"
                  aria-label="Descer"
                  disabled={i === perguntas.length - 1}
                  onClick={() => mexer((ps) => trocar(ps, i, i + 1))}
                >
                  <ArrowDown size={18} />
                </button>
                <button className="botao-icone" aria-label="Apagar pergunta" onClick={() => mexer((ps) => ps.filter((_, j) => j !== i))}>
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            <label className="campo">
              <span>Pergunta {i + 1}</span>
              <textarea value={p.texto} rows={2} maxLength={LIMITES.texto} onChange={(e) => atualizar(i, { texto: e.target.value })} />
            </label>
            {(p.tipo === "escolha" || p.tipo === "varias" || p.tipo === "quiz") && (
              <div className="editor-opcoes">
                {p.opcoes.map((o, k) => (
                  <div key={k} className={`editor-opcao ${p.tipo === "quiz" && certas[p.id] === k ? "certa" : ""}`}>
                    {p.tipo === "quiz" ? (
                      <button
                        className="marcar-certa"
                        aria-label={`Marcar ${LETRAS[k]} como certa`}
                        aria-pressed={certas[p.id] === k}
                        onClick={() => (setCertas((c) => ({ ...c, [p.id]: k })), setMudou(true))}
                      >
                        {certas[p.id] === k ? <Check size={16} strokeWidth={3} /> : LETRAS[k]}
                      </button>
                    ) : (
                      <span className="letra">{LETRAS[k]}</span>
                    )}
                    <input
                      value={o}
                      maxLength={LIMITES.opcao}
                      placeholder={`Opção ${LETRAS[k]}`}
                      onChange={(e) => atualizar(i, { opcoes: p.opcoes.map((x, j) => (j === k ? e.target.value : x)) })}
                    />
                    {p.opcoes.length > 2 && (
                      <button
                        className="botao-icone"
                        aria-label="Tirar opção"
                        onClick={() => {
                          atualizar(i, { opcoes: p.opcoes.filter((_, j) => j !== k) });
                          if (p.tipo === "quiz" && certas[p.id] !== undefined)
                            setCertas((c) => ({ ...c, [p.id]: c[p.id] === k ? -1 : c[p.id] > k ? c[p.id] - 1 : c[p.id] }));
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
                {p.opcoes.length < LIMITES.opcoes && (
                  <button className="botao fantasma pequeno" onClick={() => atualizar(i, { opcoes: [...p.opcoes, ""] })}>
                    <Plus size={16} /> Opção
                  </button>
                )}
                {p.tipo === "quiz" && <p className="dica pequena">Toque na letra da resposta certa.</p>}
              </div>
            )}
            {p.tipo === "quiz" && (
              <div className="editor-quiz">
                <label className="campo-inline">
                  <Timer size={16} /> Tempo
                  <select value={p.tempo} onChange={(e) => atualizar(i, { tempo: Number(e.target.value) })}>
                    {[10, 15, 20, 30, 45, 60].map((s) => (
                      <option key={s} value={s}>
                        {s} s
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo-inline">
                  <Trophy size={16} /> Pontos
                  <select value={p.pontos} onChange={(e) => atualizar(i, { pontos: Number(e.target.value) })}>
                    {[50, 100, 200, 500].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {p.tipo !== "escolha" && p.tipo !== "varias" && p.tipo !== "quiz" && <p className="dica pequena">{TIPOS[p.tipo].dica}</p>}
          </li>
        ))}
      </ol>

      {perguntas.length < LIMITES.perguntas && (
        <section className="cartao adicionar">
          <strong>Adicionar pergunta</strong>
          <div className="tipos">
            {(Object.keys(TIPOS) as TipoPergunta[]).map((t) => (
              <button key={t} className="tipo-botao" onClick={() => mexer((ps) => [...ps, perguntaNova(t)])}>
                {ICONES[t]}
                <span>
                  <b>{TIPOS[t].nome}</b>
                  <small>{TIPOS[t].dica}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="barra-salvar">
        {existente && (
          <button className="botao fantasma" onClick={() => setApagar(true)}>
            <Trash2 size={18} /> Apagar
          </button>
        )}
        <button className="botao primario" onClick={salvar} disabled={!perguntas.length}>
          <Check size={18} /> Salvar reunião
        </button>
      </div>
      <Confirmar
        aberto={apagar}
        titulo="Apagar esta reunião?"
        texto={<p>As perguntas somem para todo mundo.</p>}
        confirmar="Apagar"
        perigo
        aoConfirmar={() => {
          Acoes.apagarReuniao(m, id);
          setApagar(false);
          voltar();
        }}
        aoCancelar={() => setApagar(false)}
      />
    </div>
  );
}

function trocar<T>(lista: T[], a: number, b: number): T[] {
  const out = [...lista];
  [out[a], out[b]] = [out[b], out[a]];
  return out;
}

// ------------------------------------------------------------------ conduzir (organizador)

function ConduzirReuniao({ id, voltar }: { id: string; voltar: () => void }) {
  const m = useMotor();
  const avisar = useAvisar();
  const reuniao = useReunioes().find((r) => r.id === id);
  const vivo = useVivo(id);
  const gab = useGabarito(id);
  const membros = useMembros();
  const palco = usePalco();
  const [encerrar, setEncerrar] = useState(false);
  const indice = reuniao && vivo.atual ? reuniao.perguntas.findIndex((p) => p.id === vivo.atual) : -1;
  const pergunta = indice >= 0 && reuniao ? reuniao.perguntas[indice] : null;
  const respostas = useRespostas(vivo.sessao, pergunta?.id ?? null);
  const resultado = useResultadoAoVivo(pergunta, vivo.sessao, pergunta ? gab[pergunta.id] : undefined);
  const noTelao = palco.m === "reuniao" && palco.ref === id;
  const temQuiz = !!reuniao?.perguntas.some((p) => p.tipo === "quiz");
  const restante = useRestante(pergunta?.tipo === "quiz" && vivo.fase === "responder" ? vivo.inicio + pergunta.tempo * 1000 : 0);

  if (!reuniao) return <Vazio titulo="Reunião não encontrada" />;
  const ativa = !!vivo.sessao && vivo.estado !== "fim";
  const respondidas = respostas.filter((x) => x.r).length;
  const online = membros.filter((x) => m.estaOnline(x.pid)).length;

  const ir = (p: Pergunta) => {
    Acoes.abrirPergunta(m, id, vivo, p.id);
    tocar("passo");
  };
  const mostrar = () => {
    if (!pergunta || !resultado) return;
    const ranking = temQuiz ? calcularRanking(m, membros, reuniao, vivo, gab) : null;
    Acoes.mostrarResultado(m, id, vivo, pergunta.id, resultado, ranking);
    tocar("conquista");
  };

  return (
    <div className="pagina conduzir">
      <Cabecalho
        titulo={reuniao.titulo}
        sub={!ativa ? "Pronta para começar" : vivo.estado === "espera" ? "Sala de espera" : `Pergunta ${indice + 1} de ${reuniao.perguntas.length}`}
        voltar={voltar}
        direita={
          <button
            className={`botao pequeno ${noTelao ? "contorno" : "primario"}`}
            onClick={() => {
              Acoes.mostrarNoTelao(m, "reuniao", id);
              avisar({ texto: "A reunião está no telão.", tipo: "ok" });
            }}
            disabled={noTelao}
          >
            <MonitorPlay size={16} /> {noTelao ? "No telão" : "Telão"}
          </button>
        }
      />

      {!ativa ? (
        <section className="cartao centro">
          <p className="dica">
            {vivo.estado === "fim" ? "Esta reunião já foi encerrada. Começar de novo zera as respostas." : "Abra a sala de espera: quem entrar no site vê a reunião na hora."}
          </p>
          <button
            className="botao primario largo"
            onClick={() => {
              Acoes.comecarReuniao(m, id);
              Acoes.mostrarNoTelao(m, "reuniao", id);
              tocar("nivel");
            }}
          >
            <Play size={18} /> {vivo.estado === "fim" ? "Começar de novo" : "Abrir a sala de espera"}
          </button>
        </section>
      ) : vivo.estado === "espera" || !pergunta ? (
        <section className="cartao centro">
          <h2>Sala de espera</h2>
          <p className="dica">
            {online} {online === 1 ? "pessoa online" : "pessoas online"} · {membros.length} na equipe
          </p>
          <button className="botao primario largo" onClick={() => ir(reuniao.perguntas[0])}>
            <Play size={18} /> Começar pela primeira pergunta
          </button>
        </section>
      ) : (
        <section className="cartao pergunta-org">
          <div className="pergunta-org-topo">
            <span className="tipo-chip">
              {ICONES[pergunta.tipo]} {TIPOS[pergunta.tipo].nome}
            </span>
            <span className="contagem">
              <b>{respondidas}</b> {respondidas === 1 ? "respondeu" : "responderam"}
            </span>
            {pergunta.tipo === "quiz" && vivo.fase === "responder" && (
              <span className={`relogio ${restante <= 5 ? "acabando" : ""}`}>
                <Timer size={16} /> {restante}s
              </span>
            )}
          </div>
          <h2>{pergunta.texto}</h2>
          {resultado && <ResultadoView pergunta={pergunta} resultado={resultado} />}
          {pergunta.tipo === "quiz" && vivo.fase === "responder" && (
            <p className="dica pequena">Só você vê a certa: {LETRAS[gab[pergunta.id]] ?? "?"}. O telão mostra quando você tocar em Mostrar resultado.</p>
          )}
          <div className="controles">
            {vivo.fase === "responder" ? (
              <button className="botao primario largo" onClick={mostrar}>
                <BarChart3 size={18} /> Mostrar resultado
              </button>
            ) : indice < reuniao.perguntas.length - 1 ? (
              <button className="botao primario largo" onClick={() => ir(reuniao.perguntas[indice + 1])}>
                Próxima pergunta <ChevronRight size={18} />
              </button>
            ) : (
              <button className="botao primario largo" onClick={() => setEncerrar(true)}>
                <Flag size={18} /> Encerrar e mostrar {temQuiz ? "o pódio" : "o fim"}
              </button>
            )}
            <div className="linha-botoes">
              <button className="botao fantasma pequeno" disabled={indice <= 0} onClick={() => ir(reuniao.perguntas[indice - 1])}>
                <ChevronLeft size={16} /> Anterior
              </button>
              {vivo.fase === "resultado" && indice < reuniao.perguntas.length - 1 && (
                <button className="botao fantasma pequeno" onClick={() => setEncerrar(true)}>
                  <Flag size={16} /> Encerrar agora
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {ativa && (
        <section className="roteiro">
          <h3>Perguntas</h3>
          <ol>
            {reuniao.perguntas.map((p, i) => (
              <li key={p.id} className={p.id === vivo.atual ? "agora" : vivo.mostrados.has(p.id) ? "feita" : ""}>
                <span className="roteiro-n">{vivo.mostrados.has(p.id) && p.id !== vivo.atual ? <Check size={14} /> : i + 1}</span>
                <span className="roteiro-texto">
                  <small>{TIPOS[p.tipo].nome}</small>
                  {p.texto}
                </span>
                {p.id !== vivo.atual && (
                  <button className="botao fantasma pequeno" onClick={() => ir(p)}>
                    Ir
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {temQuiz && ativa && vivo.ranking.length > 0 && (
        <section className="cartao">
          <h3>Ranking do quiz</h3>
          <Ranking ranking={vivo.ranking} />
        </section>
      )}

      <Confirmar
        aberto={encerrar}
        titulo="Encerrar a reunião?"
        texto={<p>{temQuiz ? "O telão mostra o pódio do quiz." : "Os celulares mostram que a reunião acabou."} Dá para começar de novo depois.</p>}
        confirmar="Encerrar"
        aoConfirmar={() => {
          Acoes.encerrarReuniao(m, id, calcularRanking(m, membros, reuniao, vivo, gab));
          setEncerrar(false);
          tocar("conquista");
          confete({ quantidade: 120 });
        }}
        aoCancelar={() => setEncerrar(false)}
      />
    </div>
  );
}

/** Segundos que faltam até um momento (0 se já passou ou se não há). */
export function useRestante(ate: number): number {
  const calc = () => (ate ? Math.max(0, Math.ceil((ate - Date.now()) / 1000)) : 0);
  const [s, setS] = useState(calc);
  useEffect(() => {
    setS(calc());
    if (!ate) return;
    const t = setInterval(() => setS(calc()), 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ate]);
  return s;
}

// ------------------------------------------------------------------ participar (membro)

function ParticiparReuniao({ voltar }: { voltar: () => void }) {
  const m = useMotor();
  useVersaoDocs();
  const reunioes = useReunioes();
  const aoVivo = reunioes.filter((r) => {
    const e = m.doc(m.t.vivo(r.id))?.estado?.[2];
    return e === "espera" || e === "aovivo";
  });
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const id = escolhida && aoVivo.some((r) => r.id === escolhida) ? escolhida : (aoVivo[0]?.id ?? null);
  const reuniao = aoVivo.find((r) => r.id === id) ?? null;
  return (
    <div className="pagina">
      <Cabecalho titulo="Reunião interativa" sub={reuniao ? reuniao.titulo : "Responda pelo celular"} voltar={voltar} />
      {aoVivo.length > 1 && (
        <div className="chips">
          {aoVivo.map((r) => (
            <button key={r.id} className={`chip ${r.id === id ? "ativo" : ""}`} onClick={() => setEscolhida(r.id)}>
              {r.titulo}
            </button>
          ))}
        </div>
      )}
      {reuniao ? (
        <ReuniaoAoVivo reuniao={reuniao} />
      ) : (
        <Vazio titulo="Nenhuma reunião ao vivo agora" texto="Quando quem organiza começar, a pergunta aparece aqui na hora." />
      )}
    </div>
  );
}

function ReuniaoAoVivo({ reuniao }: { reuniao: Reuniao }) {
  const m = useMotor();
  const eu = useEu();
  const vivo = useVivo(reuniao.id);
  const pergunta = vivo.atual ? (reuniao.perguntas.find((p) => p.id === vivo.atual) ?? null) : null;
  const minha = pergunta && eu ? respostaDe(m.doc(m.t.priv(eu.pid)), vivo.sessao, pergunta.id) : null;
  const mostrado = pergunta ? vivo.mostrados.get(pergunta.id) : undefined;

  if (vivo.estado === "espera" || !pergunta)
    return (
      <section className="cartao espera centro">
        {eu && <Personagem nome={eu.nome} cor={eu.cor} foto={eu.foto} tamanho={72} />}
        <h2>Você está dentro!</h2>
        <p className="dica">Fique de olho: a primeira pergunta aparece aqui assim que começar.</p>
        <span className="pulso grande" aria-hidden="true" />
      </section>
    );

  return (
    <section className="cartao pergunta-membro" key={pergunta.id}>
      <span className="tipo-chip">
        {ICONES[pergunta.tipo]} {TIPOS[pergunta.tipo].nome}
      </span>
      <h2>{pergunta.texto}</h2>
      {vivo.fase === "resultado" && mostrado ? (
        <>
          {pergunta.tipo === "quiz" && <FeedbackQuiz pergunta={pergunta} minha={minha} certa={mostrado.certa} inicio={vivo.aberturas.get(pergunta.id) ?? 0} />}
          <ResultadoView pergunta={pergunta} resultado={mostrado} />
          {pergunta.tipo === "quiz" && vivo.ranking.length > 0 && (
            <>
              <h3>Ranking</h3>
              <Ranking ranking={vivo.ranking} destaque={eu?.pid} />
            </>
          )}
        </>
      ) : (
        <Responder pergunta={pergunta} sessao={vivo.sessao ?? ""} minha={minha} inicio={vivo.inicio} />
      )}
    </section>
  );
}

function FeedbackQuiz({ pergunta, minha, certa, inicio }: { pergunta: Pergunta; minha: ReturnType<typeof respostaDe>; certa?: number; inicio: number }) {
  const pts = pontosQuiz(pergunta, minha, certa, inicio);
  useEffect(() => {
    if (pts > 0) {
      tocar("conquista");
      vibrar([40, 30, 80]);
      confete({ quantidade: 70 });
    } else tocar("erro");
  }, [pts]);
  if (!minha) return <p className="feedback errou">Não deu tempo de responder.</p>;
  return pts > 0 ? <p className="feedback acertou">Acertou! +{pts} pontos</p> : <p className="feedback errou">Não foi dessa vez.</p>;
}

function Responder({
  pergunta,
  sessao,
  minha,
  inicio,
}: {
  pergunta: Pergunta;
  sessao: string;
  minha: ReturnType<typeof respostaDe>;
  inicio: number;
}) {
  const m = useMotor();
  const avisar = useAvisar();
  const p = pergunta;
  const [texto, setTexto] = useState(minha?.t ?? "");
  const [varias, setVarias] = useState<number[]>(minha?.os ?? []);
  const restante = useRestante(p.tipo === "quiz" ? inicio + p.tempo * 1000 : 0);
  const tempoAcabou = p.tipo === "quiz" && restante <= 0;
  const travado = (p.tipo === "quiz" && (minha?.o !== undefined || tempoAcabou)) || !sessao;
  const enviar = (r: { o?: number; os?: number[]; t?: string; n?: number }, aviso?: string) => {
    Acoes.responder(m, sessao, p.id, r);
    tocar("toque");
    vibrar(15);
    if (aviso) avisar({ texto: aviso, tipo: "ok" });
  };

  if (p.tipo === "escolha" || p.tipo === "quiz")
    return (
      <div className="responder">
        {p.tipo === "quiz" && (
          <div className={`relogio-grande ${restante <= 5 ? "acabando" : ""}`}>
            <Timer size={18} /> {tempoAcabou ? "Tempo esgotado" : `${restante}s`}
          </div>
        )}
        <div className="opcoes" role="radiogroup" aria-label="Opções">
          {p.opcoes.map((o, i) => (
            <button
              key={i}
              role="radio"
              aria-checked={minha?.o === i}
              className={`opcao ${minha?.o === i ? "escolhida" : ""} cor-${i}`}
              disabled={travado}
              onClick={() => enviar({ o: i })}
            >
              <span className="opcao-letra">{LETRAS[i]}</span>
              <span>{o}</span>
            </button>
          ))}
        </div>
        <p className="dica centro">
          {minha?.o !== undefined
            ? p.tipo === "quiz"
              ? "Resposta enviada. Espere o resultado!"
              : "Resposta enviada. Dá para trocar até o resultado aparecer."
            : tempoAcabou
              ? "O tempo acabou."
              : "Toque na sua resposta."}
        </p>
      </div>
    );

  if (p.tipo === "varias")
    return (
      <div className="responder">
        <div className="opcoes">
          {p.opcoes.map((o, i) => {
            const marcada = varias.includes(i);
            return (
              <button
                key={i}
                role="checkbox"
                aria-checked={marcada}
                className={`opcao ${marcada ? "escolhida" : ""} cor-${i}`}
                onClick={() => setVarias((v) => (marcada ? v.filter((x) => x !== i) : [...v, i].sort()))}
              >
                <span className="opcao-letra">{marcada ? <Check size={16} strokeWidth={3} /> : LETRAS[i]}</span>
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        <button className="botao primario largo" disabled={!varias.length} onClick={() => enviar({ os: varias }, "Resposta enviada.")}>
          <Send size={18} /> {minha?.os?.length ? "Atualizar resposta" : "Enviar"}
        </button>
      </div>
    );

  if (p.tipo === "nota")
    return (
      <div className="responder">
        <div className="notas" role="radiogroup" aria-label="Nota de 1 a 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} role="radio" aria-checked={minha?.n === n} className={`nota ${minha?.n === n ? "escolhida" : ""}`} onClick={() => enviar({ n })}>
              {n}
            </button>
          ))}
        </div>
        <p className="dica centro">{minha?.n ? `Você deu ${minha.n}. Dá para trocar até o resultado aparecer.` : "1 é pouco, 5 é muito."}</p>
      </div>
    );

  // texto e nuvem
  const nuvem = p.tipo === "nuvem";
  return (
    <form
      className="responder"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim()) enviar({ t: texto.trim() }, nuvem ? "Palavras enviadas." : "Resposta enviada.");
      }}
    >
      {nuvem ? (
        <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={60} placeholder="Até 3 palavras" aria-label="Suas palavras" />
      ) : (
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITES.resposta} rows={4} placeholder="Escreva aqui" aria-label="Sua resposta" />
      )}
      <button className="botao primario largo" disabled={!texto.trim() || texto.trim() === minha?.t}>
        <Send size={18} /> {minha?.t ? "Atualizar" : "Enviar"}
      </button>
      {minha?.t && <p className="dica centro">Enviado. As respostas aparecem sem o seu nome.</p>}
    </form>
  );
}

// ------------------------------------------------------------------ telão

export function TelaoReuniao({ id }: { id: string }) {
  const m = useMotor();
  const reuniao = useReunioes().find((r) => r.id === id);
  const vivo = useVivo(id);
  const gab = useGabarito(id);
  const membros = useMembros();
  const pergunta = reuniao && vivo.atual ? (reuniao.perguntas.find((p) => p.id === vivo.atual) ?? null) : null;
  const ao = useResultadoAoVivo(pergunta, vivo.sessao, pergunta ? gab[pergunta.id] : undefined);
  const restante = useRestante(pergunta?.tipo === "quiz" && vivo.fase === "responder" ? vivo.inicio + pergunta.tempo * 1000 : 0);
  if (!reuniao) return null;
  const indice = pergunta ? reuniao.perguntas.indexOf(pergunta) : -1;
  const online = membros.filter((x) => m.estaOnline(x.pid)).length;

  if (vivo.estado === "fim") {
    return (
      <div className="telao-cena">
        <p className="telao-sobre">{reuniao.titulo}</p>
        {vivo.ranking.length ? (
          <>
            <h1 className="telao-titulo">Pódio do quiz</h1>
            <Podio ranking={vivo.ranking} />
          </>
        ) : (
          <h1 className="telao-titulo">Obrigado pela participação!</h1>
        )}
      </div>
    );
  }
  if (vivo.estado !== "aovivo" || !pergunta) {
    return (
      <div className="telao-cena">
        <p className="telao-sobre">Reunião interativa</p>
        <h1 className="telao-titulo">{reuniao.titulo}</h1>
        <p className="telao-texto">Entre pelo celular: o QR Code está no canto. {online} online agora.</p>
      </div>
    );
  }
  const mostrar = vivo.fase === "resultado" ? (vivo.mostrados.get(pergunta.id) ?? ao) : pergunta.tipo === "quiz" ? null : ao;
  return (
    <div className="telao-cena pergunta">
      <div className="telao-pergunta-topo">
        <span>
          {indice + 1} / {reuniao.perguntas.length} · {TIPOS[pergunta.tipo].nome}
        </span>
        {pergunta.tipo === "quiz" && vivo.fase === "responder" && (
          <span className={`relogio-telao ${restante <= 5 ? "acabando" : ""}`}>{restante}</span>
        )}
        <span>
          {ao?.total ?? 0} {ao?.total === 1 ? "resposta" : "respostas"}
        </span>
      </div>
      <h1 className="telao-titulo pergunta">{pergunta.texto}</h1>
      {mostrar ? (
        <ResultadoView pergunta={pergunta} resultado={mostrar} grande />
      ) : (
        <ul className="telao-opcoes">
          {pergunta.opcoes.map((o, i) => (
            <li key={i} className={`cor-${i}`}>
              <span className="opcao-letra">{LETRAS[i]}</span>
              {o}
            </li>
          ))}
        </ul>
      )}
      {vivo.fase === "resultado" && pergunta.tipo === "quiz" && vivo.ranking.length > 0 && (
        <div className="telao-ranking-mini">
          <Ranking ranking={vivo.ranking.slice(0, 5)} grande />
        </div>
      )}
    </div>
  );
}
