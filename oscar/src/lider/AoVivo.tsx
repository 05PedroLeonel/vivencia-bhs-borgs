// Ao vivo: o celular do organizador vira o controle remoto do telão. Um botão grande faz o próximo passo
// da categoria (mostrar, abrir indicação, abrir votação, revelar, discurso, próxima).
import {
  Award,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LoaderCircle,
  Mic,
  MonitorPlay,
  Play,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
  Square,
  Timer,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import * as Acoes from "../lib/acoes";
import {
  LIMITES,
  maxEscolhas,
  proximaCategoria,
  quantosPodemVotar,
  rodadaAberta,
  ROTULOS_FASE,
  votacaoUnica,
  ROTULOS_MODO,
  MODOS,
  type Categoria,
  type Estado,
  type Modo,
  type Resultado,
} from "../lib/oscar";
import { nomeLugar, roteiroRevelacao } from "../lib/revelacao";
import { BotaoCard } from "../ui/botaoCard";
import { AnelTempo, fimDesfile, formatarTempo, nomeDe, Porcentagens, Retrato, useRestante } from "../ui/cerimonia";
import { Confirmar, useAvisar } from "../ui/comum";
import {
  useAjustes,
  useCategorias,
  useEstado,
  useMapaParticipantes,
  useMotor,
  useParticipantes,
  usePendentes,
  useResultados,
  useVersaoDocs,
  useVotantes,
} from "../ui/contexto";
import { tocar } from "../ui/efeitos";
import { ImagemCategoria } from "../ui/imagemCategoria";
import { linkDoTelao } from "../ui/qr";
import { Votacao } from "../ui/votacao";
import type { Aba } from "./Painel";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function AoVivo({ irPara }: { irPara: (a: Aba) => void }) {
  const m = useMotor();
  useVersaoDocs();
  const e = useEstado();
  const cats = useCategorias();
  const res = useResultados();
  const [pularPara, setPularPara] = useState<string | "tapete" | "mural" | null>(null);
  const cat = cats.find((c) => c.id === e.cat);
  const posicao = cat ? cats.indexOf(cat) + 1 : 0;
  const aberta = rodadaAberta(e);

  const ir = (alvo: string | "tapete" | "mural") => {
    if (aberta) {
      setPularPara(alvo);
      return;
    }
    executarPulo(alvo);
  };
  const executarPulo = (alvo: string | "tapete" | "mural") => {
    tocar("toque");
    if (alvo === "tapete") Acoes.tapete(m);
    else if (alvo === "mural") Acoes.mural(m);
    else Acoes.irParaCategoria(m, alvo);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="ao-vivo">
      <section className="telao-agora" aria-live="polite">
        <div>
          <p className="telao-agora-rotulo">No telão agora</p>
          <h2>{ROTULOS_FASE[e.fase]}</h2>
          {cat && (
            <p className="telao-agora-cat">
              {cat.titulo}
              <small>
                {" "}
                ({posicao} de {cats.length})
              </small>
            </p>
          )}
        </div>
        <a className="botao contorno pequeno" href={linkDoTelao(m.celula.token)} target="_blank" rel="noreferrer">
          <MonitorPlay size={16} /> Abrir telão
        </a>
      </section>

      <Passo e={e} cat={cat} irPara={irPara} ir={ir} />

      {m.eu && aberta && (
        <section className="cartao seu-voto">
          <h3 className="secao-titulo">Seu voto</h3>
          <Votacao compacta />
        </section>
      )}

      <section className="cartao">
        <details className="lista-ir">
          <summary>
            <span>
              Categorias: <strong>{res.size}</strong> de {cats.length} entregues
            </span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <ol className="categorias-ir">
            {cats.map((c, i) => {
              const feita = res.has(c.id);
              const atual = c.id === e.cat;
              return (
                <li key={c.id} className={`${feita ? "feita" : ""} ${atual ? "atual" : ""}`}>
                  <span className="cat-num">{i + 1}</span>
                  <span className="cat-nome">
                    {c.titulo}
                    {feita && (
                      <small>
                        <Check size={13} />{" "}
                        {res
                          .get(c.id)!
                          .vencedores.map((id) => res.get(c.id)!.nomes[id] ?? "")
                          .filter(Boolean)
                          .join(" e ") || "entregue"}
                      </small>
                    )}
                  </span>
                  {!atual && (
                    <button className="botao fantasma pequeno" onClick={() => ir(c.id)}>
                      Mostrar
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
        <div className="linha-botoes">
          <button className="botao contorno pequeno" onClick={() => ir("tapete")} disabled={e.fase === "tapete"}>
            <Users size={16} /> Passarela
          </button>
          <button className="botao contorno pequeno" onClick={() => ir("mural")} disabled={e.fase === "mural"}>
            <Award size={16} /> Mural dos vencedores
          </button>
        </div>
      </section>

      <Confirmar
        aberto={!!pularPara}
        titulo="Fechar a rodada aberta?"
        texto={<p>A rodada que está aberta vai ser cancelada e os votos dela não contam.</p>}
        confirmar="Fechar e mudar"
        perigo
        aoConfirmar={() => {
          if (pularPara) executarPulo(pularPara);
          setPularPara(null);
        }}
        aoCancelar={() => setPularPara(null)}
      />
    </div>
  );
}

function Passo({
  e,
  cat,
  irPara,
  ir,
}: {
  e: Estado;
  cat: Categoria | undefined;
  irPara: (a: Aba) => void;
  ir: (alvo: string) => void;
}) {
  const cats = useCategorias();
  const res = useResultados();
  const reveladas = useMemo(() => new Set(res.keys()), [res]);
  const prox = proximaCategoria(cats, reveladas, e.fase === "tapete" || e.fase === "mural" ? null : e.cat);

  if (e.fase === "tapete" || e.fase === "mural" || !cat) {
    return (
      <section className="cartao passo">
        <p className="passo-texto">
          {e.fase === "mural"
            ? "O telão mostra todos os vencedores."
            : "O telão mostra quem já chegou e o QR Code para entrar. Quando todos estiverem prontos, comece."}
        </p>
        {cats.length === 0 ? (
          <button className="botao primario enorme" onClick={() => irPara("categorias")}>
            <Plus size={20} /> Criar as categorias
          </button>
        ) : prox ? (
          <button className="botao primario enorme" onClick={() => ir(prox.id)}>
            <Play size={20} /> {reveladas.size ? "Continuar" : "Começar"}: {prox.titulo}
          </button>
        ) : (
          <p className="dica">Todas as categorias já foram entregues.</p>
        )}
      </section>
    );
  }
  if (e.fase === "categoria") return <PassoCategoria e={e} cat={cat} />;
  if (e.fase === "indicacao" || e.fase === "votacao") return <PassoRodada e={e} />;
  if (e.fase === "indicados") return <PassoIndicados e={e} cat={cat} />;
  if (e.fase === "apuracao") return <PassoApuracao e={e} />;
  return <PassoVencedor e={e} cat={cat} prox={prox} ir={ir} />;
}

function PassoCategoria({ e, cat }: { e: Estado; cat: Categoria }) {
  const m = useMotor();
  const a = useAjustes();
  const res = useResultados();
  const [escolher, setEscolher] = useState(false);
  const [refazer, setRefazer] = useState(false);
  const feita = res.get(cat.id);
  const mudarModo = (modo: Modo) => {
    tocar("toque");
    Acoes.salvarCategoria(m, { ...cat, modo });
  };
  return (
    <section className="cartao passo">
      {cat.img ? <ImagemCategoria id={cat.id} className="passo-imagem" /> : null}
      <h2 className="passo-categoria">{cat.titulo}</h2>
      {cat.descricao && <p className="dica">{cat.descricao}</p>}
      {feita ? (
        <>
          <p className="aviso-caixa">Esta categoria já tem vencedor.</p>
          <button className="botao primario enorme" onClick={() => Acoes.mostrarResultado(m, cat.id)}>
            <Eye size={20} /> Mostrar o resultado de novo
          </button>
          <button className="botao contorno" onClick={() => setRefazer(true)}>
            <RotateCcw size={16} /> Refazer a votação
          </button>
        </>
      ) : (
        <>
          <div className="modos" role="radiogroup" aria-label="Como saem os indicados">
            {MODOS.map((modo) => (
              <button
                key={modo}
                role="radio"
                aria-checked={cat.modo === modo}
                className={`modo ${cat.modo === modo ? "ativo" : ""}`}
                onClick={() => mudarModo(modo)}
              >
                {ROTULOS_MODO[modo]}
              </button>
            ))}
          </div>
          {cat.modo === "pessoal" && !votacaoUnica(cat, a) && (
            <button className="botao primario enorme" onClick={() => Acoes.abrirIndicacao(m)}>
              <Timer size={20} /> Abrir indicação ({a.segIndicacao} s)
            </button>
          )}
          {votacaoUnica(cat, a) && (
            <button className="botao primario enorme" onClick={() => Acoes.abrirVotacao(m)}>
              <Timer size={20} /> Abrir votação com todo mundo ({a.segVotacao} s)
            </button>
          )}
          {cat.modo === "lider" &&
            (escolher ? (
              <EscolherIndicados
                inicial={e.indicados}
                aoMostrar={(ids) => {
                  Acoes.definirIndicados(m, ids);
                  setEscolher(false);
                }}
                aoCancelar={() => setEscolher(false)}
              />
            ) : (
              <button className="botao primario enorme" onClick={() => setEscolher(true)}>
                <Users size={20} /> Escolher os indicados
              </button>
            ))}
        </>
      )}
      <Confirmar
        aberto={refazer}
        titulo="Refazer esta categoria?"
        texto={<p>O vencedor atual some do mural e a categoria fica pronta para votar de novo.</p>}
        confirmar="Refazer"
        perigo
        aoConfirmar={() => {
          Acoes.refazerCategoria(m, cat.id);
          Acoes.irParaCategoria(m, cat.id);
          setRefazer(false);
        }}
        aoCancelar={() => setRefazer(false)}
      />
    </section>
  );
}

const quantasPessoas = (n: number) => (n === 1 ? "1 pessoa" : `até ${n} pessoas`);

function PassoRodada({ e }: { e: Estado }) {
  const m = useMotor();
  const a = useAjustes();
  const votantes = useVotantes();
  const pessoas = useParticipantes();
  const [cancelar, setCancelar] = useState(false);
  const indicacao = e.fase === "indicacao";
  const duracao = e.seg ?? (indicacao ? a.segIndicacao : a.segVotacao);
  const restante = useRestante(e.fim, duracao);
  const total = quantosPodemVotar(
    pessoas.filter((p) => !p.extra).map((p) => p.id),
    indicacao ? pessoas.map((p) => p.id) : e.indicados,
    a.votoProprio,
  );
  // Quem ainda não votou (pelo nome), para o organizador saber se falta alguém antes de fechar.
  const versao = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const jaVotaram = useMemo(() => new Set(Acoes.quemJaVotou(m)), [m, versao, e.rodada]);
  const opcoesRodada = indicacao ? pessoas.map((p) => p.id) : e.indicados;
  const faltam = pessoas.filter(
    (p) =>
      !p.extra &&
      !jaVotaram.has(p.id) &&
      opcoesRodada.some((id) => a.votoProprio || id !== p.id),
  );
  return (
    <section className="cartao passo rodada">
      <p className="passo-rotulo">
        {indicacao
          ? `Indicação aberta: cada um escolhe ${quantasPessoas(maxEscolhas(e))}`
          : maxEscolhas(e) > 1
            ? `Votação aberta: cada um escolhe ${quantasPessoas(maxEscolhas(e))}`
            : "Votação aberta"}
      </p>
      <div className="rodada-centro">
        <AnelTempo restante={restante} duracao={duracao} tamanho={128} />
        <div className="rodada-numeros">
          <strong>{votantes}</strong>
          <span>
            de {total} já {indicacao ? "indicaram" : "votaram"}
          </span>
        </div>
      </div>
      {faltam.length > 0 && (
        <p className="faltam-votar">
          Falta {indicacao ? "indicar" : "votar"}:{" "}
          <strong>
            {faltam
              .slice(0, 12)
              .map((p) => p.nome)
              .join(", ")}
          </strong>
          {faltam.length > 12 ? ` e mais ${faltam.length - 12}` : ""}
        </p>
      )}
      <p className="dica">Fecha sozinho quando o tempo acabar ou quando todo mundo votar.</p>
      <div className="linha-botoes">
        <button
          className="botao primario"
          onClick={() => (indicacao ? Acoes.encerrarIndicacao(m) : Acoes.encerrarVotacao(m))}
        >
          <Square size={16} /> Encerrar agora
        </button>
        <button className="botao contorno" onClick={() => Acoes.estenderTempo(m, 15)}>
          <Plus size={16} /> 15 s
        </button>
        <button className="botao fantasma perigo-texto" onClick={() => setCancelar(true)}>
          <X size={16} /> Cancelar
        </button>
      </div>
      <Confirmar
        aberto={cancelar}
        titulo="Cancelar esta rodada?"
        texto={<p>Os votos desta rodada não contam e o telão volta para a categoria.</p>}
        confirmar="Cancelar rodada"
        perigo
        aoConfirmar={() => {
          Acoes.cancelarRodada(m);
          setCancelar(false);
        }}
        aoCancelar={() => setCancelar(false)}
      />
    </section>
  );
}

function PassoIndicados({ e, cat }: { e: Estado; cat: Categoria }) {
  const m = useMotor();
  const a = useAjustes();
  const mapa = useMapaParticipantes();
  const [ajustar, setAjustar] = useState(false);
  if (ajustar)
    return (
      <section className="cartao passo">
        <h2 className="passo-categoria">{cat.titulo}</h2>
        <EscolherIndicados
          inicial={e.indicados}
          aoMostrar={(ids) => {
            Acoes.definirIndicados(m, ids);
            setAjustar(false);
          }}
          aoCancelar={() => setAjustar(false)}
        />
      </section>
    );
  return (
    <section className="cartao passo">
      <h2 className="passo-categoria">{cat.titulo}</h2>
      {e.indicados.length === 0 ? (
        <>
          <p className="aviso-caixa">Ninguém foi indicado. Escolha os indicados ou abra a indicação de novo.</p>
          <button className="botao primario enorme" onClick={() => setAjustar(true)}>
            <Users size={20} /> Escolher os indicados
          </button>
          <button className="botao contorno" onClick={() => Acoes.abrirIndicacao(m)}>
            <RotateCcw size={16} /> Abrir a indicação de novo
          </button>
        </>
      ) : (
        <>
          <p className="passo-rotulo">Indicados no telão</p>
          <p className="dica">
            O telão faz o desfile na passarela, um por um (uns {Math.ceil(fimDesfile(e.indicados.length) / 1000)}{" "}
            segundos). Abra a votação quando o último aparecer.
          </p>
          <ul className="fila-indicados pequena">
            {e.indicados.map((id) => (
              <li key={id}>
                <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa)} tamanho={56} />
                <span>{nomeDe(id, mapa)}</span>
              </li>
            ))}
          </ul>
          <button className="botao primario enorme" onClick={() => Acoes.abrirVotacao(m)}>
            <Timer size={20} /> Abrir votação ({a.segVotacao} s)
          </button>
          <button className="botao contorno" onClick={() => setAjustar(true)}>
            <Users size={16} /> Ajustar os indicados
          </button>
        </>
      )}
    </section>
  );
}

function PassoApuracao({ e }: { e: Estado }) {
  const m = useMotor();
  const pend = usePendentes();
  const mapa = useMapaParticipantes();
  const [espiar, setEspiar] = useState(false);
  const r = e.cat ? pend.get(e.cat) : undefined;
  if (!r)
    return (
      <section className="cartao passo">
        <p className="passo-texto">
          <LoaderCircle className="girar" size={18} /> Contando os votos…
        </p>
      </section>
    );
  const empate = r.vencedores.length > 1;
  return (
    <section className="cartao passo">
      <p className="passo-rotulo">
        Votos contados: {r.total} {r.total === 1 ? "pessoa votou" : "pessoas votaram"}
      </p>
      {r.vencedores.length === 0 && <p className="aviso-caixa">Ninguém votou. Dá para abrir a votação de novo.</p>}
      {empate && (
        <p className="aviso-caixa">
          <strong>Deu empate em 1º lugar entre {r.vencedores.length} pessoas.</strong>{" "}
          {r.vencedores.length === 2 ? "As duas ficam" : "Todas ficam"} com o 1º lugar e ganham juntas.
        </p>
      )}
      {r.vencedores.length > 0 ? (
        <button className="botao primario enorme revelar" onClick={() => Acoes.revelar(m)}>
          <Award size={22} /> Revelar no telão
        </button>
      ) : (
        <button className="botao primario enorme" onClick={() => Acoes.abrirVotacao(m)}>
          <RotateCcw size={20} /> Abrir a votação de novo
        </button>
      )}
      <button className="botao fantasma pequeno" onClick={() => setEspiar(!espiar)} aria-pressed={espiar}>
        {espiar ? <EyeOff size={16} /> : <Eye size={16} />}{" "}
        {espiar ? "Esconder o resultado" : "Espiar o resultado (só você vê)"}
      </button>
      {espiar && <Porcentagens r={r} mapa={mapa} />}
    </section>
  );
}

function PassoVencedor({
  e,
  cat,
  prox,
  ir,
}: {
  e: Estado;
  cat: Categoria;
  prox: Categoria | null;
  ir: (alvo: string) => void;
}) {
  const m = useMotor();
  const a = useAjustes();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const r = res.get(cat.id);
  const restante = useRestante(e.fase === "discurso" ? e.fim : null, e.seg ?? a.segDiscurso);
  const proximoBotao: ReactNode = prox ? (
    <button className="botao primario enorme" onClick={() => ir(prox.id)}>
      <SkipForward size={20} /> Próxima: {prox.titulo}
    </button>
  ) : (
    <button className="botao primario enorme" onClick={() => ir("mural")}>
      <Award size={20} /> Mostrar o mural dos vencedores
    </button>
  );
  return (
    <section className="cartao passo">
      <h2 className="passo-categoria">{cat.titulo}</h2>
      {e.fase === "revelacao" && r && r.vencedores.length > 0 && <DicaRevelacao r={r} />}
      {r && r.vencedores.length > 0 && (
        <div className="vencedores-lider">
          {r.vencedores.map((id) => (
            <div key={id} className="vencedor-lider">
              <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={64} />
              <div>
                <strong>{nomeDe(id, mapa, r)}</strong>
                <BotaoCard r={r} id={id} rotulo="Card" className="botao fantasma pequeno" />
              </div>
            </div>
          ))}
        </div>
      )}
      {r && r.indicados.length > 1 && r.total > 0 && (
        <details className="premio-detalhes">
          <summary>Ver a classificação</summary>
          <Porcentagens r={r} mapa={mapa} />
        </details>
      )}
      {e.fase === "discurso" ? (
        <>
          <p className="passo-rotulo">
            <Mic size={16} /> Discurso: {restante > 0 ? formatarTempo(restante) : "tempo esgotado"}
          </p>
          {proximoBotao}
        </>
      ) : (
        <>
          <button className="botao primario enorme" onClick={() => Acoes.discurso(m)}>
            <Mic size={20} /> Discurso ({a.segDiscurso} s)
          </button>
          {prox ? (
            <button className="botao contorno" onClick={() => ir(prox.id)}>
              <SkipForward size={16} /> Pular para: {prox.titulo}
            </button>
          ) : (
            <button className="botao contorno" onClick={() => ir("mural")}>
              <Award size={16} /> Mural dos vencedores
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** Quanto tempo o telão leva para mostrar os lugares, o 1º e o pódio. */
function DicaRevelacao({ r }: { r: Resultado }) {
  const rot = roteiroRevelacao(r);
  const seg = Math.ceil((rot.podio ?? rot.vencedor) / 1000);
  return (
    <p className="dica">
      {rot.passos.length
        ? `O telão mostra do ${nomeLugar(rot.passos[0].lugar)} até o 2º, depois o 1º lugar`
        : "O telão abre o envelope e mostra o 1º lugar"}
      {rot.podio !== null ? " e o pódio com todos na ordem" : ""} (uns {seg} s). Espere terminar para chamar o discurso.
    </p>
  );
}

/** Lista de todas as pessoas para os organizadores escolherem (ou ajustarem) os indicados. */
function EscolherIndicados({
  inicial,
  aoMostrar,
  aoCancelar,
}: {
  inicial: string[];
  aoMostrar: (ids: string[]) => void;
  aoCancelar: () => void;
}) {
  const pessoas = useParticipantes();
  const avisar = useAvisar();
  const [sel, setSel] = useState<string[]>(inicial);
  const [busca, setBusca] = useState("");
  const q = semAcento(busca.trim());
  const lista = q ? pessoas.filter((p) => semAcento(p.nome).includes(q)) : pessoas;
  return (
    <div className="escolher-indicados">
      <p className="passo-rotulo">
        Escolha de 1 a {LIMITES.indicados} indicados ({sel.length} {sel.length === 1 ? "escolhido" : "escolhidos"})
      </p>
      {pessoas.length > 10 && (
        <label className="votacao-busca">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Procurar pelo nome"
          />
        </label>
      )}
      <ul className="lista-escolha">
        {lista.map((p) => {
          const marcado = sel.includes(p.id);
          return (
            <li key={p.id}>
              <button
                className={`escolha ${marcado ? "marcada" : ""}`}
                aria-pressed={marcado}
                onClick={() => {
                  if (marcado) setSel(sel.filter((x) => x !== p.id));
                  else if (sel.length >= LIMITES.indicados)
                    avisar({ texto: `No máximo ${LIMITES.indicados} indicados.`, tipo: "info" });
                  else setSel([...sel, p.id]);
                }}
              >
                <Retrato p={p} tamanho={40} />
                <span>{p.nome}</span>
                {marcado && <Check size={18} />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="linha-botoes">
        <button className="botao primario" disabled={sel.length < 1} onClick={() => aoMostrar(sel)}>
          <MonitorPlay size={16} /> Mostrar indicados no telão
        </button>
        <button className="botao fantasma" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
