// Casca do site: a página de opções (cada cartão leva a uma página) e o topo com quem está usando.
// Organizador vê as mesmas páginas, com os controles de organizar e o telão.
import {
  CalendarDays,
  RotateCcw,
  ChevronRight,
  Clapperboard,
  Copy,
  ExternalLink,
  Gift,
  KeyRound,
  LogOut,
  MonitorPlay,
  PartyPopper,
  Presentation,
  QrCode as IconeQr,
  ShieldCheck,
  UtensilsCrossed,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Acoes from "../lib/acoes";
import { dataCurtaIso, hojeIso, mesmoDia } from "../lib/datas";
import { montarVivo } from "../lib/vivencia";
import { Amigo } from "../modulos/Amigo";
import { Confraternizacao } from "../modulos/Confraternizacao";
import { Reunioes } from "../modulos/Reuniao";
import { RoletaAlmoco } from "../modulos/Roleta";
import { Seminario } from "../modulos/Seminario";
import { Confirmar, Folha, Personagem, primeiroNome, useAvisar } from "../ui/comum";
import {
  useAmigo,
  useEu,
  useMembros,
  useMotor,
  useNomeEquipe,
  useOrganizador,
  usePalco,
  useReunioes,
  useRoleta,
  useSeminario,
  useVersao,
  useVersaoDocs,
  useVotacao,
} from "../ui/contexto";
import { tocar } from "../ui/efeitos";
import { Marca, StatusConexao } from "../ui/marca";
import { useNav } from "../ui/nav";
import { linkDaCelula, linkDoTelao, QrCode } from "../ui/qr";
import { LoginOrganizador } from "./Entrada";

export type Tela = "hub" | "sem" | "amigo" | "voto" | "reuniao" | "roleta" | "equipe";

/** Oscar da equipe: site próprio, publicado junto com a Vivência (pasta /oscar/). */
export const LINK_OSCAR = "./oscar/";

export const NOMES_MODULO: Record<string, string> = {
  inicio: "Início",
  sem: "Seminário das sextas",
  amigo: "Amigo oculto",
  voto: "Confraternização",
  reuniao: "Reunião interativa",
  roleta: "Roleta do almoço",
};

export function Shell() {
  const nav = useNav<Tela>("hub");
  const org = useOrganizador();
  const [menu, setMenu] = useState(false);
  const [login, setLogin] = useState(false);
  const voltar = nav.voltar;
  useSeguirTelao(nav.atual, nav.ir, org);
  useEffect(() => window.scrollTo({ top: 0 }), []);
  let corpo: ReactNode;
  switch (nav.atual) {
    case "sem":
      corpo = <Seminario voltar={voltar} />;
      break;
    case "amigo":
      corpo = <Amigo voltar={voltar} />;
      break;
    case "voto":
      corpo = <Confraternizacao voltar={voltar} />;
      break;
    case "reuniao":
      corpo = <Reunioes voltar={voltar} />;
      break;
    case "roleta":
      corpo = <RoletaAlmoco voltar={voltar} />;
      break;
    case "equipe":
      corpo = <Equipe voltar={voltar} />;
      break;
    default:
      corpo = <Hub ir={nav.ir} />;
  }
  return (
    <div className={`app ${org ? "modo-org" : ""}`}>
      <header className="topo">
        <button className="marca-botao" onClick={nav.inicio} aria-label="Ir para o início">
          <Marca pequena />
        </button>
        <div className="topo-direita">
          <StatusConexao compacto />
          {!org && (
            <button
              className="botao contorno pequeno sem-quebra botao-sou-org"
              onClick={() => setLogin(true)}
              aria-label="Sou organizador"
            >
              <KeyRound size={15} /> <span>Sou organizador</span>
            </button>
          )}
          <BotaoQuem aoAbrir={() => setMenu(true)} />
        </div>
      </header>
      <main className="conteudo">{corpo}</main>
      <MenuPessoa
        aberto={menu}
        aoFechar={() => setMenu(false)}
        irEquipe={() => nav.ir("equipe")}
        abrirLogin={() => {
          setMenu(false);
          setLogin(true);
        }}
      />
      {/* "Sou organizador" em qualquer página: depois da senha, a mesma página mostra os controles de organizar. */}
      <LoginOrganizador aberto={login} aoFechar={() => setLogin(false)} />
    </div>
  );
}

/**
 * Quando quem organiza troca o que está no telão, o celular de quem participa vai junto
 * (se a pessoa estiver na página de opções). Se ela estiver em outra página, aparece um aviso
 * com "Ir", para não tirar ninguém do meio de algo.
 */
function useSeguirTelao(atual: Tela, ir: (t: Tela) => void, org: boolean) {
  const palco = usePalco();
  const avisar = useAvisar();
  const visto = useRef(palco.t);
  useEffect(() => {
    if (palco.t === visto.current) return;
    visto.current = palco.t;
    // Só segue mudanças de agora (não o que ficou no telão de outro dia).
    if (org || palco.m === "inicio" || Date.now() - palco.t > 90_000) return;
    const destino = palco.m as Tela;
    if (atual === destino) return;
    if (atual === "hub") {
      tocar("passo");
      ir(destino);
    } else
      avisar({
        texto: `No telão agora: ${NOMES_MODULO[palco.m]}`,
        acao: { rotulo: "Ir", fazer: () => ir(destino) },
        duracao: 8000,
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palco.t]);
}

function BotaoQuem({ aoAbrir }: { aoAbrir: () => void }) {
  const org = useOrganizador();
  const eu = useEu();
  if (org)
    return (
      <button className="selo-org" onClick={aoAbrir}>
        <ShieldCheck size={16} /> Organizador
      </button>
    );
  return (
    <button className="botao-pessoa" onClick={aoAbrir} aria-label="Meu perfil">
      {eu ? <Personagem nome={eu.nome} cor={eu.cor} foto={eu.foto} tamanho={34} /> : null}
    </button>
  );
}

function MenuPessoa({
  aberto,
  aoFechar,
  irEquipe,
  abrirLogin,
}: {
  aberto: boolean;
  aoFechar: () => void;
  irEquipe: () => void;
  abrirLogin: () => void;
}) {
  const m = useMotor();
  useVersao();
  const org = useOrganizador();
  const eu = useEu();
  const avisar = useAvisar();
  const [sair, setSair] = useState(false);
  const [zerar, setZerar] = useState(false);
  const codigo = m.codigoRecuperacao();
  return (
    <Folha aberta={aberto} aoFechar={aoFechar} titulo={org ? "Organizador" : "Meu perfil"}>
      {org ? (
        <div className="menu-pessoa">
          <h2>Você está organizando</h2>
          <p className="dica">Neste aparelho dá para sortear, abrir votações, montar reuniões e controlar o telão.</p>
          <a className="botao primario largo" href={linkDoTelao(m.celula.token)} target="_blank" rel="noreferrer">
            <MonitorPlay size={18} /> Abrir o telão em outra aba
          </a>
          <button
            className="botao contorno largo"
            onClick={() => {
              aoFechar();
              irEquipe();
            }}
          >
            <Users size={18} /> Equipe e convite
          </button>
          <button className="botao fantasma largo zerar-botao" onClick={() => setZerar(true)}>
            <RotateCcw size={18} /> Zerar tudo
          </button>
          <button className="botao fantasma largo" onClick={() => setSair(true)}>
            <LogOut size={18} /> Sair do modo organizador
          </button>
        </div>
      ) : (
        <div className="menu-pessoa">
          {eu && (
            <div className="menu-pessoa-topo">
              <Personagem nome={eu.nome} cor={eu.cor} foto={eu.foto} tamanho={64} />
              <h2>{eu.nome}</h2>
            </div>
          )}
          {codigo && (
            <div className="caixa">
              <strong>Código de recuperação</strong>
              <p className="dica">Para continuar em outro celular sem perder nada, copie e cole lá, em “Já entrei em outro celular”.</p>
              <button
                className="botao contorno pequeno"
                onClick={() => {
                  void navigator.clipboard?.writeText(codigo).then(
                    () => avisar({ texto: "Código copiado.", tipo: "ok" }),
                    () => avisar({ texto: "Não consegui copiar. Tente de novo.", tipo: "erro" }),
                  );
                }}
              >
                <Copy size={16} /> Copiar código
              </button>
            </div>
          )}
          <button className="botao contorno largo" onClick={abrirLogin}>
            <KeyRound size={18} /> Sou organizador
          </button>
        </div>
      )}
      <Confirmar
        aberto={zerar}
        titulo="Zerar tudo?"
        texto={
          <p>
            Apaga o sorteio do seminário, o amigo oculto, os votos da confraternização, o giro da roleta e as respostas
            das reuniões, e volta o telão para o início. As pessoas e o que foi montado (listas, opções, lugares e
            perguntas) continuam. Para zerar só uma parte, use o botão no fim de cada página.
          </p>
        }
        confirmar="Zerar tudo"
        perigo
        digitar="ZERAR"
        aoConfirmar={() => {
          setZerar(false);
          aoFechar();
          Acoes.zerarTudo(m);
          avisar({ texto: "Tudo zerado.", tipo: "ok" });
        }}
        aoCancelar={() => setZerar(false)}
      />
      <Confirmar
        aberto={sair}
        titulo="Sair do modo organizador?"
        texto={<p>Este aparelho deixa de organizar. Para voltar, é preciso a senha de organizador.</p>}
        confirmar="Sair"
        aoConfirmar={() => {
          setSair(false);
          aoFechar();
          void m.sairDoModoLider();
        }}
        aoCancelar={() => setSair(false)}
      />
    </Folha>
  );
}

// ------------------------------------------------------------------ página de opções

function Hub({ ir }: { ir: (t: Tela) => void }) {
  const m = useMotor();
  useVersaoDocs();
  const org = useOrganizador();
  const eu = useEu();
  const equipe = useNomeEquipe();
  const sem = useSeminario();
  const amigo = useAmigo();
  const voto = useVotacao();
  const roleta = useRoleta();
  const reunioes = useReunioes();
  const membros = useMembros();
  const palco = usePalco();

  const hoje = hojeIso();
  const proxima = sem.sorteio?.itens.find((i) => i.d >= hoje);
  const inscritos = membros.filter((x) => x.amigo.participa).length;
  const aoVivo = reunioes.find((r) => {
    const v = montarVivo(m.doc(m.t.vivo(r.id)));
    return !!v.sessao && (v.estado === "aovivo" || v.estado === "espera");
  });
  const vencedor = voto.resultado
    ? voto.opcoes.find((o) => (voto.resultado?.contagem[o.id] ?? 0) === Math.max(...Object.values(voto.resultado?.contagem ?? { x: 0 })))
    : undefined;
  const giroHoje = roleta.giro && mesmoDia(roleta.giro.t, hoje) ? roleta.giro.nome : null;

  const cartoes: Array<{
    id: Tela | "oscar";
    titulo: string;
    sub: string;
    status: string;
    icone: ReactNode;
    destaque?: boolean;
  }> = [
    {
      id: "reuniao",
      titulo: "Reunião interativa",
      sub: "Enquete, nuvem de palavras, perguntas escritas e quiz",
      status: aoVivo ? `Ao vivo agora: ${aoVivo.titulo}` : `${reunioes.length} ${reunioes.length === 1 ? "reunião pronta" : "reuniões prontas"}`,
      icone: <Presentation size={26} />,
      destaque: !!aoVivo,
    },
    {
      id: "sem",
      titulo: "Seminário das sextas",
      sub: "Temas e sorteio de quem apresenta em cada data",
      status: proxima ? `Próxima: ${dataCurtaIso(proxima.d)} · ${proxima.p}` : sem.datas.length ? "Datas prontas, falta sortear" : "Ainda sem datas",
      icone: <CalendarDays size={26} />,
    },
    {
      id: "amigo",
      titulo: amigo.tipo === "amigolate" ? "Amigolate" : "Amigo oculto",
      sub: "Lista de desejos e sorteio secreto: cada um vê só quem tirou",
      status: !amigo.evento
        ? "Nenhum agora"
        : amigo.sorteio
          ? `Sorteio feito · ${amigo.sorteio.n} pessoas`
          : amigo.aberto
            ? `Inscrições abertas · ${inscritos} ${inscritos === 1 ? "pessoa" : "pessoas"}`
            : "Inscrições fechadas",
      icone: <Gift size={26} />,
      destaque: amigo.aberto,
    },
    {
      id: "voto",
      titulo: "Confraternização",
      sub: "Opções de lugar e votação pelo celular",
      status:
        voto.estado === "aberta"
          ? "Votação aberta"
          : voto.estado === "fechada" && vencedor
            ? `Escolhido: ${vencedor.nome}`
            : voto.opcoes.length
              ? `${voto.opcoes.length} opções na lista`
              : "Sem votação agora",
      icone: <PartyPopper size={26} />,
      destaque: voto.estado === "aberta",
    },
    {
      id: "roleta",
      titulo: "Roleta do almoço",
      sub: "Não sabe onde almoçar? A roleta decide",
      status: giroHoje ? `Hoje: ${giroHoje}` : `${roleta.lugares.length} lugares na roleta`,
      icone: <UtensilsCrossed size={26} />,
    },
    {
      id: "oscar",
      titulo: "Dia do Oscar",
      sub: "Indicações, votação e a revelação dos vencedores no telão",
      status: "Abre o Oscar da equipe",
      icone: <Clapperboard size={26} />,
    },
  ];

  return (
    <div className="hub">
      <section className="hub-hero">
        <p className="sobretitulo">{equipe}</p>
        <h1>{eu ? `Oi, ${primeiroNome(eu.nome)}! O que vamos fazer hoje?` : "O que vamos fazer hoje?"}</h1>
      </section>

      {org && (
        <section className="faixa-telao">
          <MonitorPlay size={22} />
          <div>
            <strong>Telão</strong>
            <span>No telão agora: {NOMES_MODULO[palco.m]}</span>
          </div>
          <a className="botao primario pequeno" href={linkDoTelao(m.celula.token)} target="_blank" rel="noreferrer">
            Abrir telão
          </a>
        </section>
      )}

      <ul className="cartoes">
        {cartoes.map((c, i) => (
          <li key={c.id} style={{ animationDelay: `${i * 40}ms` }}>
            {c.id === "oscar" ? (
              <a className="cartao-opcao" href={LINK_OSCAR} target="_blank" rel="noreferrer" onClick={() => tocar("toque")}>
                <CartaoConteudo {...c} externo />
              </a>
            ) : (
              <button
                className={`cartao-opcao ${c.destaque ? "destaque" : ""}`}
                onClick={() => {
                  tocar("toque");
                  ir(c.id as Tela);
                }}
              >
                <CartaoConteudo {...c} />
              </button>
            )}
          </li>
        ))}
      </ul>

      {org && (
        <button className="botao contorno largo" onClick={() => ir("equipe")}>
          <IconeQr size={18} /> Convidar a equipe ({membros.length} {membros.length === 1 ? "pessoa entrou" : "pessoas entraram"})
        </button>
      )}
    </div>
  );
}

function CartaoConteudo({
  titulo,
  sub,
  status,
  icone,
  destaque,
  externo,
}: {
  titulo: string;
  sub: string;
  status: string;
  icone: ReactNode;
  destaque?: boolean;
  externo?: boolean;
}) {
  return (
    <>
      <span className="cartao-opcao-icone">{icone}</span>
      <span className="cartao-opcao-textos">
        <strong>{titulo}</strong>
        <span>{sub}</span>
        <small className={destaque ? "ativo" : ""}>
          {destaque && <span className="pulso" aria-hidden="true" />}
          {status}
        </small>
      </span>
      {externo ? <ExternalLink size={20} /> : <ChevronRight size={22} />}
    </>
  );
}

// ------------------------------------------------------------------ equipe e convite

function Equipe({ voltar }: { voltar: () => void }) {
  const m = useMotor();
  useVersao();
  const avisar = useAvisar();
  const membros = useMembros();
  const org = useOrganizador();
  const link = linkDaCelula(m.celula.token);
  const online = membros.filter((x) => m.estaOnline(x.pid)).length;
  return (
    <div className="pagina">
      <div className="pagina-topo">
        <button className="botao-icone" onClick={voltar} aria-label="Voltar">
          <ChevronRight size={22} style={{ transform: "rotate(180deg)" }} />
        </button>
        <div>
          <h1>Equipe e convite</h1>
          <p>
            {membros.length} {membros.length === 1 ? "pessoa entrou" : "pessoas entraram"} · {online} online
          </p>
        </div>
      </div>
      <section className="cartao convite">
        <QrCode texto={link} rotulo="QR Code para entrar" />
        <div>
          <strong>Aponte a câmera ou mande o link</strong>
          <p className="dica">Quem abrir entra direto na equipe {useNomeEquipe()}.</p>
          <button
            className="botao contorno pequeno"
            onClick={() =>
              void navigator.clipboard?.writeText(link).then(
                () => avisar({ texto: "Link copiado.", tipo: "ok" }),
                () => avisar({ texto: "Não consegui copiar.", tipo: "erro" }),
              )
            }
          >
            <Copy size={16} /> Copiar link
          </button>
        </div>
      </section>
      <ul className="lista-pessoas">
        {membros.map((x) => (
          <li key={x.pid}>
            <Personagem nome={x.nome} cor={x.cor} foto={x.foto} tamanho={36} online={m.estaOnline(x.pid)} />
            <span>{x.nome}</span>
          </li>
        ))}
        {!membros.length && <li className="dica">Ninguém entrou ainda.</li>}
      </ul>
      {!org && <p className="dica">Só quem organiza vê os controles de cada página.</p>}
    </div>
  );
}
