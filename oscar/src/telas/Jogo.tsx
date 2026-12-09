// Tela do participante: acompanha a cerimônia pelo celular. Mostra a categoria da vez, abre a indicação
// e a votação quando o organizador libera, e o resultado só depois que o telão revela (sem spoiler).
import { Award, Camera, KeyRound, LoaderCircle, Mic, Sparkles, UserX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Acoes from "../lib/acoes";
import { lugarDe, votacaoUnica, type Estado, type Resultado } from "../lib/oscar";
import type { Participante } from "../lib/visao";
import { momentoDoPasso, nomeLugar, type PassoRevelacao } from "../lib/revelacao";
import { BotaoCard } from "../ui/botaoCard";
import {
  AnelTempo,
  Estrela,
  fimDesfile,
  formatarTempo,
  momentoIndicado,
  nomeDe,
  Porcentagens,
  Retrato,
  useDecorrido,
  useInicioLocal,
  useLinhaRevelacao,
  useRestante,
  useVencedorRevelado,
} from "../ui/cerimonia";
import { Personagem, useAvisar } from "../ui/comum";
import {
  useAjustes,
  useCategorias,
  useEstado,
  useEu,
  useMapaParticipantes,
  useMotor,
  useNomeCelula,
  useParticipantes,
  useResultados,
  useVersao,
} from "../ui/contexto";
import { confete, tocar, vibrar } from "../ui/efeitos";
import { Marca, StatusConexao } from "../ui/marca";
import { ImagemCategoria } from "../ui/imagemCategoria";
import { ListaPremios } from "../ui/mural";
import { Votacao } from "../ui/votacao";
import { EscolherFoto, LoginLider } from "./Entrada";
import { MeuPerfil } from "./MeuPerfil";
import { Sobre } from "./Sobre";

/** O 1º lugar da categoria em revelação já apareceu no telão (neste aparelho)? Antes disso, nada de spoiler. */
export function useReveladoAqui(e: Estado): boolean {
  const res = useResultados();
  return useVencedorRevelado(e, e.fase === "revelacao" && e.cat ? res.get(e.cat) : undefined);
}

export function Jogo() {
  const m = useMotor();
  useVersao();
  const eu = useEu();
  const e = useEstado();
  const res = useResultados();
  const avisar = useAvisar();
  const [perfil, setPerfil] = useState(false);
  const [sobre, setSobre] = useState(false);
  const [lider, setLider] = useState(false);
  const [removido, setRemovido] = useState(false);
  const revelado = useReveladoAqui(e);

  useEffect(() => {
    Acoes.registrarVisita(m);
  }, [m]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const nomeGrupo = useNomeCelula();
  useEffect(() => {
    document.title = `Oscar da ${nomeGrupo}`;
  }, [nomeGrupo]);

  useEffect(
    () =>
      m.aoEvento((ev) => {
        if (ev.tipo === "removido") setRemovido(true);
        if (ev.tipo === "erro") avisar({ texto: ev.mensagem, tipo: "erro", duracao: 7000 });
      }),
    [m, avisar],
  );

  // Rodada nova aberta: avisa com som e vibração (quem estava com o celular no bolso sente).
  const ultimaRodada = useRef(e.rodada);
  useEffect(() => {
    if (e.rodada && e.rodada !== ultimaRodada.current) {
      tocar("nivel");
      vibrar([60, 40, 60]);
    }
    ultimaRodada.current = e.rodada;
  }, [e.rodada]);

  if (removido)
    return (
      <div className="tela-centro">
        <div className="cartao centro">
          <UserX size={40} />
          <h2>Você foi removido desta sala</h2>
          <p className="dica">Se foi engano, fale com um organizador. Você pode entrar de novo.</p>
          <button className="botao primario" onClick={() => void m.esquecerJogador()}>
            Entrar de novo
          </button>
        </div>
      </div>
    );

  if (!eu || !m.temConfiguracao())
    return (
      <div className="carregando-tela">
        <LoaderCircle className="girar" size={36} />
        <p>Carregando a cerimônia…</p>
      </div>
    );

  const premios = [...res.values()].filter((r) => r.vencedores.includes(eu.id) && (revelado || r.cat !== e.cat)).length;

  return (
    <div className="jogo">
      <header className="barra-jogador">
        <Marca pequena />
        <StatusConexao compacto />
        <button
          className="botao fantasma pequeno botao-sou-lider"
          onClick={() => setLider(true)}
          aria-label="Sou organizador"
        >
          <KeyRound size={15} /> <span>Sou organizador</span>
        </button>
        <button className="botao-perfil" onClick={() => setPerfil(true)} aria-label="Meu perfil">
          <Personagem nome={eu.nome} cor={eu.cor} foto={eu.foto} tamanho={34} />
        </button>
      </header>
      <main className="jogo-corpo">
        <Palco e={e} abrirPerfil={() => setPerfil(true)} />
        {e.fase !== "mural" && (
          <section className="secao-premios">
            <h2 className="titulo-secao">Prêmios da equipe</h2>
            <ListaPremios
              eu={eu.id}
              ocultar={e.fase === "revelacao" && !revelado ? e.cat : null}
              vazio="Os prêmios aparecem aqui depois que o telão revelar."
            />
          </section>
        )}
      </main>
      <MeuPerfil
        aberto={perfil}
        aoFechar={() => setPerfil(false)}
        eu={eu}
        premios={premios}
        abrirSobre={() => setSobre(true)}
        abrirLider={() => setLider(true)}
      />
      <Sobre aberto={sobre} aoFechar={() => setSobre(false)} />
      <LoginLider aberto={lider} aoFechar={() => setLider(false)} />
    </div>
  );
}

function Palco({ e, abrirPerfil }: { e: Estado; abrirPerfil: () => void }) {
  if (e.fase === "indicacao" || e.fase === "votacao") return <Votacao />;
  if (e.fase === "categoria") return <ProximaCategoria e={e} />;
  if (e.fase === "indicados") return <Indicados e={e} />;
  if (e.fase === "apuracao") return <Apurado e={e} />;
  if (e.fase === "revelacao") return <Revelacao e={e} />;
  if (e.fase === "discurso") return <Discurso e={e} />;
  if (e.fase === "mural") return <MuralCelular />;
  return <Chegada abrirPerfil={abrirPerfil} />;
}

/** Passarela: a pessoa se vê como vai aparecer no telão e coloca a foto, se ainda não pôs. */
function Chegada({ abrirPerfil }: { abrirPerfil: () => void }) {
  const m = useMotor();
  const eu = useEu();
  const celula = useNomeCelula();
  const pessoas = useParticipantes();
  const a = useAjustes();
  const cats = useCategorias();
  const avisar = useAvisar();
  if (!eu) return null;
  return (
    <section className="palco chegada">
      <Estrela tamanho={22} className="palco-estrela" />
      <h1 className="palco-titulo">Oscar da {celula}</h1>
      <div className="chegada-retrato">
        <Retrato p={eu} tamanho={168} />
        <strong>{eu.nome}</strong>
      </div>
      {eu.foto ? (
        <p className="palco-texto">Você já está na passarela. Quando a cerimônia começar, a votação aparece aqui.</p>
      ) : (
        <div className="chegada-foto">
          <p className="palco-texto">
            <Camera size={18} /> Coloque uma foto: é ela que aparece no telão se você ganhar.
          </p>
          <EscolherFoto
            foto={null}
            aoMudar={(f) => {
              if (!f) return;
              Acoes.definirFoto(m, f);
              tocar("ok");
              avisar({ texto: "Foto colocada.", tipo: "ok" });
            }}
          />
        </div>
      )}
      <p className="chegada-contagem">
        {pessoas.length} {pessoas.length === 1 ? "pessoa já chegou" : "pessoas já chegaram"}
      </p>
      <button className="link" onClick={abrirPerfil}>
        Trocar nome ou foto
      </button>
      {a.mostrarCategorias && cats.length > 0 && (
        <details className="lista-categorias">
          <summary>Ver as {cats.length} categorias</summary>
          <ol>
            {cats.map((c) => (
              <li key={c.id}>
                <strong>{c.titulo}</strong>
                {c.descricao && <span>{c.descricao}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function useCategoria(e: Estado) {
  const cats = useCategorias();
  const i = cats.findIndex((c) => c.id === e.cat);
  return { cat: i >= 0 ? cats[i] : undefined, posicao: i + 1, total: cats.length };
}

function ProximaCategoria({ e }: { e: Estado }) {
  const { cat, posicao, total } = useCategoria(e);
  const a = useAjustes();
  if (!cat) return <Chegada abrirPerfil={() => {}} />;
  const pessoas = a.escolhas === 1 ? "1 pessoa" : `até ${a.escolhas} pessoas`;
  const proximo = votacaoUnica(cat, a)
    ? a.escolhas === 1
      ? "Todo mundo concorre: a votação já vai abrir."
      : `Todo mundo concorre: a votação já vai abrir e você vai escolher ${pessoas}.`
    : cat.modo === "pessoal"
      ? `A indicação já vai abrir: você vai escolher ${pessoas}.`
      : "Os organizadores estão escolhendo os indicados.";
  return (
    <section className="palco categoria-celular" key={cat.id}>
      <p className="palco-sobre">
        Categoria {posicao} de {total}
      </p>
      {cat.img ? <ImagemCategoria id={cat.id} className="palco-imagem" /> : null}
      <h1 className="palco-titulo grande">{cat.titulo}</h1>
      {cat.descricao && <p className="palco-descricao">{cat.descricao}</p>}
      <p className="palco-texto">
        <Sparkles size={18} /> {proximo}
      </p>
    </section>
  );
}

/** Os indicados aparecem no celular junto com o telão: cada um quando o holofote acha a pessoa. */
function Indicados({ e }: { e: Estado }) {
  const { cat } = useCategoria(e);
  const mapa = useMapaParticipantes();
  const eu = useEu();
  const n = e.indicados.length;
  const { inicio, atrasado } = useInicioLocal(e.cat ? `ind:${e.cat}:${e.t}` : null, e.t);
  const dt = useDecorrido(inicio, fimDesfile(n) + 200);
  const visiveis = atrasado ? n : e.indicados.filter((_, i) => dt >= momentoIndicado(i)).length;
  const avisados = useRef(atrasado ? n : 0);
  const souIndicado = !!eu && e.indicados.slice(0, visiveis).includes(eu.id);

  useEffect(() => {
    if (visiveis <= avisados.current) return;
    const novo = e.indicados[visiveis - 1];
    avisados.current = visiveis;
    if (eu && novo === eu.id) {
      tocar("conquista");
      vibrar([90, 60, 90, 60, 180]);
      confete({ cores: ["#1CE766", "#F6F6F6", "#5057E6"], quantidade: 90 });
    } else vibrar(25);
  }, [visiveis, e.indicados, eu]);

  return (
    <section className="palco">
      <p className="palco-sobre">{cat?.titulo}</p>
      {souIndicado && <p className="ganhei-selo">Você foi indicado!</p>}
      <h1 className="palco-titulo">{visiveis < n ? "Olhe a passarela no telão…" : "Os indicados são"}</h1>
      {n ? (
        <ul className="fila-indicados">
          {e.indicados.map((id, i) =>
            i < visiveis ? (
              <li key={id} className="revelado">
                <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa)} tamanho={88} />
                <span>{nomeDe(id, mapa)}</span>
              </li>
            ) : (
              <li key={id} className="misterio" aria-label="Indicado ainda não revelado">
                <Retrato nome="?" tamanho={88} apagado />
                <span>?</span>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="palco-texto">Os organizadores estão escolhendo os indicados.</p>
      )}
      {n > 0 && visiveis === n && <p className="palco-texto">A votação já vai abrir.</p>}
    </section>
  );
}

function Apurado({ e }: { e: Estado }) {
  const m = useMotor();
  const { cat } = useCategoria(e);
  const mapa = useMapaParticipantes();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const voto = useMemo(() => Acoes.ultimoVoto(m), [m, e.t]);
  const votei = voto && voto.t > e.t - 15 * 60_000 ? voto.ids.filter((id) => e.indicados.includes(id)) : [];
  return (
    <section className="palco apurado">
      <p className="palco-sobre">{cat?.titulo}</p>
      <Estrela tamanho={34} className="palco-estrela pulsar" />
      <h1 className="palco-titulo">Votos contados</h1>
      <p className="palco-texto">Olhe para o telão: o envelope já vai ser aberto.</p>
      {votei.length > 0 && (
        <p className="palco-voto">
          Você votou em <strong>{votei.map((id) => nomeDe(id, mapa)).join(", ")}</strong>.
        </p>
      )}
    </section>
  );
}

/**
 * Revelação no celular, junto com o telão: cada lugar aparece quando o holofote acende nele (do último até
 * o 2º), depois o 1º lugar e, no fim, a classificação completa.
 */
function Revelacao({ e }: { e: Estado }) {
  const eu = useEu();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const { cat } = useCategoria(e);
  const r = e.cat ? res.get(e.cat) : undefined;
  const { rot, t, etapa, passo, aceso } = useLinhaRevelacao(e, r);
  const meuLugar = r && eu ? lugarDe(r, eu.id) : null;
  const fim = etapa === "vencedor" || etapa === "podio";
  const ganhei = fim && meuLugar === 1;
  const meuPasso = etapa === "lugar" && aceso && !!eu && !!passo?.ids.includes(eu.id);
  const varios = !!r && r.indicados.length > 1;
  const revelados = rot ? rot.passos.filter((p) => t >= momentoDoPasso(p)) : [];

  // Avisos com som e vibração: quando o meu lugar aparece e quando sai o 1º lugar.
  const avisos = useRef(new Set<string>());
  const base = r ? `${r.cat}:${e.t}` : "";
  useEffect(() => {
    if (!base) return;
    const avisar = (k: string, f: () => void) => {
      if (avisos.current.has(`${base}:${k}`)) return;
      avisos.current.add(`${base}:${k}`);
      f();
    };
    if (meuPasso)
      avisar("lugar", () => {
        tocar("conquista");
        vibrar([60, 40, 60]);
      });
    if (fim)
      avisar("fim", () => {
        if (ganhei) {
          tocar("nivel");
          vibrar([80, 50, 80, 50, 160]);
          confete({ cores: ["#1CE766", "#F6F6F6", "#5057E6", "#01BF6F"], quantidade: 200 });
        } else tocar("conquista");
      });
  }, [base, meuPasso, fim, ganhei]);

  if (!r || !rot || etapa === "luzes")
    return (
      <section className="palco suspense">
        <p className="palco-sobre">{cat?.titulo}</p>
        <Estrela tamanho={40} className="palco-estrela pulsar" />
        <h1 className="palco-titulo">E o prêmio vai para…</h1>
        <p className="palco-texto">Olhe para o telão!</p>
      </section>
    );

  if (etapa === "lugar" && passo)
    return (
      <section className={`palco lugar-celular ${meuPasso ? "ganhei" : ""}`}>
        <p className="palco-sobre">{cat?.titulo}</p>
        <p key={passo.lugar} className="lugar-celular-numero">
          {passo.ids.length > 1 ? `Empate em ${nomeLugar(passo.lugar)}` : nomeLugar(passo.lugar)}
        </p>
        {aceso ? (
          <>
            {meuPasso && <p className="ganhei-selo">É você!</p>}
            <div className="vencedores-celular">
              {passo.ids.map((id) => (
                <div key={id} className="vencedor-celular">
                  <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={passo.ids.length > 1 ? 96 : 132} />
                  <strong>{nomeDe(id, mapa, r)}</strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <Estrela tamanho={34} className="palco-estrela pulsar" />
            <p className="palco-texto">Olhe para o telão!</p>
          </>
        )}
        <LugaresRevelados passos={revelados.filter((p) => p !== passo)} r={r} mapa={mapa} />
      </section>
    );

  if (etapa === "envelope" || etapa === "abre")
    return (
      <section className="palco suspense">
        <p className="palco-sobre">{cat?.titulo}</p>
        <Estrela tamanho={40} className="palco-estrela pulsar" />
        <h1 className="palco-titulo">{varios ? "E o 1º lugar vai para…" : "E o prêmio vai para…"}</h1>
        <p className="palco-texto">Olhe para o telão!</p>
        <LugaresRevelados passos={revelados} r={r} mapa={mapa} />
      </section>
    );

  const vencedores = rot.lugares[0]?.ids ?? [];
  const empate = vencedores.length > 1;
  const classificacaoPronta = etapa === "podio" || rot.podio === null;
  return (
    <section className={`palco revelado ${ganhei ? "ganhei" : ""}`}>
      <p className="palco-sobre">{cat?.titulo}</p>
      {ganhei && <p className="ganhei-selo">Você ganhou!</p>}
      {vencedores.length === 0 ? (
        <h1 className="palco-titulo">Ninguém votou nesta categoria</h1>
      ) : (
        <>
          {varios && (
            <p className="lugar-celular-numero pequeno">{empate ? `Empate em ${nomeLugar(1)}` : nomeLugar(1)}</p>
          )}
          <div className="vencedores-celular">
            {vencedores.map((id) => (
              <div key={id} className="vencedor-celular">
                <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={empate ? 120 : 176} />
                <strong>{nomeDe(id, mapa, r)}</strong>
              </div>
            ))}
          </div>
          {empate && (
            <p className="palco-texto">
              O prêmio vai para {vencedores.length === 2 ? "os dois" : `os ${vencedores.length}`}.
            </p>
          )}
          {classificacaoPronta && meuLugar !== null && meuLugar > 1 && (
            <p className="meu-lugar">Você ficou em {nomeLugar(meuLugar)}</p>
          )}
          {eu && meuLugar !== null && meuLugar <= 3 && (meuLugar === 1 || classificacaoPronta) && (
            <BotaoCard r={r} id={eu.id} className={meuLugar === 1 ? "botao primario" : "botao contorno"} />
          )}
          {classificacaoPronta && r.indicados.length > 1 && <Porcentagens r={r} mapa={mapa} />}
        </>
      )}
    </section>
  );
}

/** Lugares que o telão já mostrou (o melhor primeiro). */
function LugaresRevelados({
  passos,
  r,
  mapa,
}: {
  passos: PassoRevelacao[];
  r: Resultado;
  mapa: Map<string, Participante>;
}) {
  if (!passos.length) return null;
  return (
    <ol className="lugares-revelados" aria-label="Lugares já revelados">
      {[...passos]
        .sort((a, b) => a.lugar - b.lugar)
        .map((p) => (
          <li key={p.lugar}>
            <span className="pct-lugar">{p.lugar}º</span>
            <span className="lugares-revelados-pessoas">
              {p.ids.map((id) => (
                <span key={id}>
                  <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={30} />
                  {nomeDe(id, mapa, r)}
                </span>
              ))}
            </span>
          </li>
        ))}
    </ol>
  );
}

function Discurso({ e }: { e: Estado }) {
  const eu = useEu();
  const a = useAjustes();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const duracao = e.seg ?? a.segDiscurso;
  const restante = useRestante(e.fim, duracao);
  const r = e.cat ? res.get(e.cat) : undefined;
  const nomes = r ? r.vencedores.map((id) => nomeDe(id, mapa, r)).join(" e ") : "";
  const sou = !!eu && !!r?.vencedores.includes(eu.id);
  return (
    <section className="palco discurso-celular">
      <Mic size={30} className="palco-estrela" />
      <h1 className="palco-titulo">{sou ? "Sua vez de falar!" : `Discurso de ${nomes}`}</h1>
      <AnelTempo restante={restante} duracao={duracao} tamanho={132} />
      <p className="palco-texto">{restante > 0 ? `${formatarTempo(restante)} para agradecer` : "Tempo!"}</p>
    </section>
  );
}

function MuralCelular() {
  const eu = useEu();
  return (
    <section className="palco mural-celular">
      <Award size={30} className="palco-estrela" />
      <h1 className="palco-titulo">Mural dos vencedores</h1>
      <p className="palco-texto">Obrigado por votar! Quem ganhou pode baixar o card do prêmio.</p>
      <ListaPremios eu={eu?.id} />
    </section>
  );
}
