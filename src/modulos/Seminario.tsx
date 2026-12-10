// Seminário das sextas: quem organiza coloca as pessoas, os temas e as datas e faz o sorteio.
// Todo mundo vê a agenda; o telão mostra o sorteio acontecendo.
import { CalendarPlus, Check, Dices, MonitorPlay, Pencil, Trash2, UserPlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as Acoes from "../lib/acoes";
import { dataCurtaIso, dataDeIso, dataLongaIso, hojeIso } from "../lib/datas";
import { embaralhar, proximasSextas, type ItemSeminario, type ModoTema } from "../lib/vivencia";
import { Cabecalho, Confirmar, estilo, useAvisar, Vazio } from "../ui/comum";
import { ZerarPagina } from "../ui/zerar";
import { useEu, useMembros, useMotor, useOrganizador, usePalco, useSeminario } from "../ui/contexto";
import { movimentoReduzido, tocar } from "../ui/efeitos";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

/** "Pedro" bate com "Pedro Leonel" e vice-versa (primeiro nome igual ou nome inteiro igual). */
export function mesmoNome(a: string, b: string): boolean {
  const x = semAcento(a);
  const y = semAcento(b);
  if (!x || !y) return false;
  return x === y || x.split(/\s+/)[0] === y.split(/\s+/)[0];
}

const paraLista = (s: string): string[] =>
  s
    .split(/\n|;/)
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter(Boolean);

export function Seminario({ voltar }: { voltar: () => void }) {
  const org = useOrganizador();
  const sem = useSeminario();
  const eu = useEu();
  return (
    <div className="pagina">
      <Cabecalho titulo="Seminário das sextas" sub="Quem apresenta em cada data" voltar={voltar} />
      {org ? (
        <OrganizarSeminario />
      ) : sem.sorteio?.itens.length ? (
        <Agenda itens={sem.sorteio.itens} modo={sem.modo} eu={eu?.nome ?? null} />
      ) : (
        <Vazio titulo="O sorteio ainda não foi feito" texto="Quando quem organiza sortear, a agenda aparece aqui." />
      )}
      {org && sem.sorteio && <ZerarSeminario />}
    </div>
  );
}

function ZerarSeminario() {
  const m = useMotor();
  return (
    <ZerarPagina
      rotulo="Zerar o seminário"
      titulo="Zerar o seminário?"
      explica="Apaga o sorteio (quem apresenta em cada data). As pessoas, os temas e as datas continuam."
      feito="Seminário zerado."
      aoZerar={() => Acoes.zerarSeminario(m)}
    />
  );
}

function Agenda({
  itens,
  modo,
  eu,
  editarTema,
}: {
  itens: ItemSeminario[];
  modo: ModoTema;
  eu: string | null;
  editarTema?: (d: string, tema: string) => void;
}) {
  const hoje = hojeIso();
  const proxima = itens.find((i) => i.d >= hoje)?.d;
  const minha = eu ? itens.find((i) => i.d >= hoje && mesmoNome(i.p, eu)) : undefined;
  return (
    <>
      {minha && (
        <div className="aviso-pessoal">
          <strong>Sua vez: {dataLongaIso(minha.d)}</strong>
          <span>{minha.t ? `Tema: ${minha.t}` : "Escolha seu tema e conte para quem organiza."}</span>
        </div>
      )}
      <ol className="agenda">
        {itens.map((i) => (
          <LinhaAgenda
            key={i.d}
            item={i}
            passou={i.d < hoje}
            proxima={i.d === proxima}
            minha={!!eu && mesmoNome(i.p, eu)}
            modo={modo}
            editarTema={editarTema}
          />
        ))}
      </ol>
    </>
  );
}

function LinhaAgenda({
  item,
  passou,
  proxima,
  minha,
  modo,
  editarTema,
}: {
  item: ItemSeminario;
  passou: boolean;
  proxima: boolean;
  minha: boolean;
  modo: ModoTema;
  editarTema?: (d: string, tema: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [tema, setTema] = useState(item.t ?? "");
  const d = dataDeIso(item.d);
  return (
    <li className={`agenda-item ${passou ? "passou" : ""} ${proxima ? "proxima" : ""} ${minha ? "minha" : ""}`}>
      <div className="agenda-data" aria-label={dataLongaIso(item.d)}>
        <small>{DIAS[d.getDay()]}</small>
        <b>{d.getDate()}</b>
        <small>{MESES[d.getMonth()]}</small>
      </div>
      <div className="agenda-textos">
        <strong>
          {item.p}
          {proxima && <span className="selo">Próxima</span>}
          {minha && <span className="selo voce">Você</span>}
        </strong>
        {editando ? (
          <form
            className="linha-form"
            onSubmit={(e) => {
              e.preventDefault();
              editarTema?.(item.d, tema);
              setEditando(false);
            }}
          >
            <input value={tema} onChange={(e) => setTema(e.target.value)} maxLength={80} placeholder="Tema" autoFocus aria-label="Tema" />
            <button className="botao-icone" aria-label="Salvar tema">
              <Check size={18} />
            </button>
            <button type="button" className="botao-icone" aria-label="Cancelar" onClick={() => setEditando(false)}>
              <X size={18} />
            </button>
          </form>
        ) : (
          <span className={item.t ? "" : "apagado"}>{item.t ?? (modo === "escolher" ? "Tema: a pessoa escolhe" : "Sem tema")}</span>
        )}
      </div>
      {editarTema && !editando && (
        <button
          className="botao-icone"
          aria-label={`Editar tema de ${dataCurtaIso(item.d)}`}
          onClick={() => {
            setTema(item.t ?? "");
            setEditando(true);
          }}
        >
          <Pencil size={16} />
        </button>
      )}
    </li>
  );
}

function OrganizarSeminario() {
  const m = useMotor();
  const avisar = useAvisar();
  const sem = useSeminario();
  const membros = useMembros();
  const palco = usePalco();
  const [pessoas, setPessoas] = useState(sem.pessoas.join("\n"));
  const [temas, setTemas] = useState(sem.temas.join("\n"));
  const [datas, setDatas] = useState<string[]>(sem.datas);
  const [modo, setModo] = useState<ModoTema>(sem.modo);
  const [quantas, setQuantas] = useState(8);
  const [novaData, setNovaData] = useState("");
  const [mudou, setMudou] = useState(false);
  const [refazer, setRefazer] = useState(false);
  const [aberto, setAberto] = useState(!sem.sorteio);

  // Mudou em outro aparelho e aqui ninguém mexeu: acompanha.
  useEffect(() => {
    if (mudou) return;
    setPessoas(sem.pessoas.join("\n"));
    setTemas(sem.temas.join("\n"));
    setDatas(sem.datas);
    setModo(sem.modo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sem]);

  const listaPessoas = paraLista(pessoas);
  const listaTemas = paraLista(temas);
  const mexer = () => setMudou(true);
  const salvar = () => {
    Acoes.salvarSeminario(m, { pessoas: listaPessoas, temas: listaTemas, datas, modo });
    setMudou(false);
  };
  const sortear = () => {
    if (!listaPessoas.length) return avisar({ texto: "Coloque pelo menos uma pessoa.", tipo: "erro" });
    if (!datas.length) return avisar({ texto: "Coloque pelo menos uma data.", tipo: "erro" });
    salvar();
    const n = Acoes.sortearSem(m);
    Acoes.mostrarNoTelao(m, "sem");
    tocar("conquista");
    setAberto(false);
    avisar({ texto: `Sorteio feito: ${n} ${n === 1 ? "data" : "datas"}.`, tipo: "ok" });
  };

  return (
    <>
      {sem.sorteio?.itens.length ? (
        <section className="secao">
          <div className="secao-topo">
            <h2>Agenda sorteada</h2>
            <button
              className={`botao pequeno ${palco.m === "sem" ? "contorno" : "primario"}`}
              disabled={palco.m === "sem"}
              onClick={() => Acoes.mostrarNoTelao(m, "sem")}
            >
              <MonitorPlay size={16} /> {palco.m === "sem" ? "No telão" : "Telão"}
            </button>
          </div>
          <Agenda itens={sem.sorteio.itens} modo={sem.modo} eu={null} editarTema={(d, t) => Acoes.definirTemaSem(m, d, t)} />
          <div className="linha-botoes">
            <button className="botao contorno pequeno" onClick={() => setRefazer(true)}>
              <Dices size={16} /> Sortear de novo
            </button>
            <button className="botao fantasma pequeno" onClick={() => setAberto((a) => !a)}>
              <Pencil size={16} /> {aberto ? "Esconder ajustes" : "Ajustar pessoas, temas e datas"}
            </button>
          </div>
        </section>
      ) : null}

      {aberto && (
        <section className="secao cartao">
          <h2>Quem, o quê e quando</h2>
          <label className="campo">
            <span>Pessoas ({listaPessoas.length}) · uma por linha</span>
            <textarea rows={5} value={pessoas} onChange={(e) => (setPessoas(e.target.value), mexer())} placeholder={"Ana\nBruno\nCarla"} />
          </label>
          {membros.length > 0 && (
            <button
              className="botao fantasma pequeno"
              onClick={() => {
                const juntos = [...listaPessoas];
                for (const x of membros) if (!juntos.some((p) => mesmoNome(p, x.nome))) juntos.push(x.nome);
                setPessoas(juntos.join("\n"));
                mexer();
              }}
            >
              <UserPlus size={16} /> Puxar quem entrou no site ({membros.length})
            </button>
          )}

          <fieldset className="modo">
            <legend>Tema</legend>
            <label className={`opcao-radio ${modo === "sortear" ? "ativa" : ""}`}>
              <input type="radio" name="modo" checked={modo === "sortear"} onChange={() => (setModo("sortear"), mexer())} />
              <span>
                <b>Sortear o tema junto</b>
                <small>Cada data recebe uma pessoa e um tema da lista</small>
              </span>
            </label>
            <label className={`opcao-radio ${modo === "escolher" ? "ativa" : ""}`}>
              <input type="radio" name="modo" checked={modo === "escolher"} onChange={() => (setModo("escolher"), mexer())} />
              <span>
                <b>Cada um escolhe o tema</b>
                <small>Sorteia só a data; o tema você anota depois</small>
              </span>
            </label>
          </fieldset>

          {modo === "sortear" && (
            <label className="campo">
              <span>Temas ({listaTemas.length}) · um por linha</span>
              <textarea
                rows={4}
                value={temas}
                onChange={(e) => (setTemas(e.target.value), mexer())}
                placeholder={"Atendimento ao cliente\nSegurança da informação\nUma ferramenta que facilita o dia a dia"}
              />
            </label>
          )}

          <div className="campo">
            <span>Datas ({datas.length})</span>
            <div className="chips">
              {datas.map((d) => (
                <span key={d} className={`chip ${d < hojeIso() ? "apagado" : ""}`}>
                  {dataCurtaIso(d)}
                  <button aria-label={`Tirar ${dataCurtaIso(d)}`} onClick={() => (setDatas(datas.filter((x) => x !== d)), mexer())}>
                    <X size={14} />
                  </button>
                </span>
              ))}
              {!datas.length && <span className="dica">Nenhuma data ainda.</span>}
            </div>
            <div className="linha-form">
              <select value={quantas} onChange={(e) => setQuantas(Number(e.target.value))} aria-label="Quantas sextas">
                {[4, 6, 8, 10, 12, 16, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} sextas
                  </option>
                ))}
              </select>
              <button
                className="botao contorno pequeno"
                onClick={() => {
                  setDatas(proximasSextas(new Date(), quantas));
                  mexer();
                }}
              >
                <CalendarPlus size={16} /> Usar as próximas sextas
              </button>
            </div>
            <div className="linha-form">
              <input type="date" value={novaData} onChange={(e) => setNovaData(e.target.value)} aria-label="Outra data" />
              <button
                className="botao fantasma pequeno"
                disabled={!/^\d{4}-\d{2}-\d{2}$/.test(novaData)}
                onClick={() => {
                  setDatas([...new Set([...datas, novaData])].sort());
                  setNovaData("");
                  mexer();
                }}
              >
                Adicionar data
              </button>
              {datas.length > 0 && (
                <button className="botao fantasma pequeno" onClick={() => (setDatas([]), mexer())}>
                  <Trash2 size={16} /> Limpar
                </button>
              )}
            </div>
          </div>

          <div className="linha-botoes">
            {mudou && (
              <button className="botao contorno" onClick={() => (salvar(), avisar({ texto: "Salvo.", tipo: "ok" }))}>
                Salvar
              </button>
            )}
            <button className="botao primario" onClick={() => (sem.sorteio ? setRefazer(true) : sortear())}>
              <Dices size={18} /> Sortear
            </button>
          </div>
        </section>
      )}

      <Confirmar
        aberto={refazer}
        titulo="Sortear de novo?"
        texto={<p>A agenda atual é trocada por um sorteio novo, para todo mundo.</p>}
        confirmar="Sortear de novo"
        aoConfirmar={() => {
          setRefazer(false);
          sortear();
        }}
        aoCancelar={() => setRefazer(false)}
      />
    </>
  );
}

// ------------------------------------------------------------------ telão

/** Uma data do sorteio no telão: os nomes rodam e param em quem vai apresentar. */
function CartaoSorteio({ item, atraso, nomes, animar }: { item: ItemSeminario; atraso: number; nomes: string[]; animar: boolean }) {
  const [fase, setFase] = useState<"espera" | "girando" | "pronto">(animar ? "espera" : "pronto");
  const [mostra, setMostra] = useState(item.p);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    if (!animar) return;
    const sacola = embaralhar(nomes.length ? nomes : [item.p]);
    let k = 0;
    timers.current.push(
      window.setTimeout(() => {
        setFase("girando");
        const giro = window.setInterval(() => {
          setMostra(sacola[k++ % sacola.length]);
        }, 70);
        timers.current.push(giro);
        timers.current.push(
          window.setTimeout(() => {
            window.clearInterval(giro);
            setMostra(item.p);
            setFase("pronto");
            tocar("passo");
          }, 1100),
        );
      }, atraso),
    );
    const lista = timers.current;
    return () => {
      for (const t of lista) {
        window.clearTimeout(t);
        window.clearInterval(t);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const d = dataDeIso(item.d);
  return (
    <li className={`sorteio-cartao ${fase}`} style={estilo({ "--i": atraso })}>
      <div className="sorteio-data">
        <b>{dataCurtaIso(item.d)}</b>
        <small>{DIAS[d.getDay()]}</small>
      </div>
      <strong className="sorteio-nome">{fase === "espera" ? "?" : mostra}</strong>
      {item.t && <span className="sorteio-tema">{fase === "pronto" ? item.t : ""}</span>}
    </li>
  );
}

export function TelaoSeminario() {
  const sem = useSeminario();
  if (!sem.sorteio?.itens.length)
    return (
      <div className="telao-cena">
        <p className="telao-sobre">Seminário das sextas</p>
        <h1 className="telao-titulo">O sorteio vai começar</h1>
      </div>
    );
  const s = sem.sorteio;
  // Sorteio recente: anima. Se o telão abriu depois, já mostra tudo.
  const animar = !movimentoReduzido() && Date.now() - s.t < 30_000;
  const passo = s.itens.length > 10 ? 650 : 900;
  return (
    <div className="telao-cena seminario">
      <p className="telao-sobre">Seminário das sextas</p>
      <h1 className="telao-titulo">Quem apresenta</h1>
      <ol className={`sorteio-grade n-${Math.min(s.itens.length, 16)}`} key={s.id}>
        {s.itens.slice(0, 16).map((i, k) => (
          <CartaoSorteio key={i.d} item={i} atraso={k * passo} nomes={sem.pessoas} animar={animar} />
        ))}
      </ol>
      {s.itens.length > 16 && <p className="telao-texto">E mais {s.itens.length - 16} datas no celular.</p>}
    </div>
  );
}
