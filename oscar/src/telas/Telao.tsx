// Telão (projetor): só assiste. Mostra a passarela com quem chegou e o QR Code, a categoria (com a imagem),
// a contagem da indicação e da votação, o desfile dos indicados na passarela, a revelação com
// envelope, holofote e confete, o discurso e o mural. Quem controla é o celular do organizador (aba Ao vivo).
import { Expand, LoaderCircle, Mic, Minimize, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  maxEscolhas,
  percentuais,
  quantosPodemVotar,
  semVotos,
  type Categoria,
  type Estado,
  type Lugar,
  type Resultado,
} from "../lib/oscar";
import { nomeLugar, REVELACAO, type PassoRevelacao } from "../lib/revelacao";
import type { Participante } from "../lib/visao";
import {
  AnelTempo,
  DESFILE,
  Estrela,
  fimDesfile,
  formatarTempo,
  nomeDe,
  Retrato,
  useDecorrido,
  useInicioLocal,
  useLinhaRevelacao,
  useRestante,
} from "../ui/cerimonia";
import { estilo } from "../ui/comum";
import {
  useAjustes,
  useCategorias,
  useEstado,
  useImagemCategoria,
  useMapaParticipantes,
  useMotor,
  useNomeCelula,
  useParticipantes,
  useResultados,
  useVersao,
  useVotantes,
} from "../ui/contexto";
import { confete } from "../ui/efeitos";
import { linkDaCelula, QrCode } from "../ui/qr";
import * as Som from "../ui/sons";

const CORES_CONFETE = ["#1CE766", "#1CE766", "#F6F6F6", "#5057E6", "#01BF6F", "#8B90F0"];

export function Telao() {
  const m = useMotor();
  useVersao();
  const e = useEstado();
  const celula = useNomeCelula();
  const [iniciado, setIniciado] = useState(false);
  const [som, setSom] = useState(true);
  const [mexeu, setMexeu] = useState(true);
  const [cheia, setCheia] = useState(false);
  const timerMouse = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comSom = iniciado && som;

  useEffect(() => {
    document.title = `Telão: Oscar da ${celula}`;
  }, [celula]);

  // Mostra os botões quando o mouse mexe; some depois de 3 segundos.
  useEffect(() => {
    const mostrar = () => {
      setMexeu(true);
      if (timerMouse.current) clearTimeout(timerMouse.current);
      timerMouse.current = setTimeout(() => setMexeu(false), 3000);
    };
    mostrar();
    window.addEventListener("mousemove", mostrar);
    window.addEventListener("touchstart", mostrar);
    return () => {
      window.removeEventListener("mousemove", mostrar);
      window.removeEventListener("touchstart", mostrar);
    };
  }, []);

  useEffect(() => {
    const f = () => setCheia(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  // Tela sempre acesa enquanto o telão estiver aberto.
  useEffect(() => {
    if (!iniciado) return;
    let trava: { release: () => Promise<void> } | null = null;
    const pedir = () => {
      const wl = (
        navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }
      ).wakeLock;
      if (document.visibilityState === "visible" && wl)
        void wl
          .request("screen")
          .then((t) => (trava = t))
          .catch(() => {});
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      void trava?.release().catch(() => {});
    };
  }, [iniciado]);

  // Atalhos: F tela cheia, M som.
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (ev.key === "f" || ev.key === "F") alternarTelaCheia();
      if (ev.key === "m" || ev.key === "M") setSom((s) => !s);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const comecar = (ligarSom: boolean) => {
    if (ligarSom) void Som.liberarSom();
    setSom(ligarSom);
    setIniciado(true);
    void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const conectado = m.conexao.conectados > 0;
  return (
    <div className={`telao fase-${e.fase} ${mexeu ? "mexeu" : ""}`}>
      <div className="telao-holofotes" aria-hidden="true">
        <span className="feixe esquerda" />
        <span className="feixe direita" />
      </div>
      <div className="telao-palco">{m.temConfiguracao() ? <Cena e={e} som={comSom} /> : <Conectando />}</div>
      {!conectado && iniciado && (
        <p className="telao-offline">
          <LoaderCircle className="girar" size={16} /> Reconectando…
        </p>
      )}
      <div className="telao-controles">
        <button
          onClick={() => (som ? setSom(false) : (void Som.liberarSom(), setSom(true)))}
          aria-label={som ? "Desligar som" : "Ligar som"}
        >
          {som ? <Volume2 size={20} /> : <VolumeX size={20} />} {som ? "Som ligado" : "Som desligado"}
        </button>
        <button onClick={alternarTelaCheia} aria-label="Tela cheia">
          {cheia ? <Minimize size={20} /> : <Expand size={20} />} {cheia ? "Sair da tela cheia" : "Tela cheia"}
        </button>
      </div>
      {!iniciado && (
        <div className="telao-abertura">
          <Estrela tamanho={56} className="abertura-estrela" />
          <h1>Oscar da {celula}</h1>
          <p>Este é o telão. Deixe esta tela no projetor e controle tudo pelo celular do organizador.</p>
          <button className="botao primario enorme" onClick={() => comecar(true)} autoFocus>
            <Volume2 size={22} /> Começar com som e tela cheia
          </button>
          <button className="link" onClick={() => comecar(false)}>
            Começar sem som
          </button>
          <button className="link" onClick={() => sairDoTelao(m.celula.token)}>
            Não é o telão? Voltar para a sala
          </button>
        </div>
      )}
    </div>
  );
}

function sairDoTelao(token: string) {
  history.replaceState(null, "", `${window.location.pathname}${window.location.search}#c=${token}`);
  window.location.reload();
}

function alternarTelaCheia() {
  if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

function Conectando() {
  return (
    <div className="cena cena-centro">
      <LoaderCircle className="girar" size={48} />
      <p className="cena-texto">Conectando ao Oscar…</p>
    </div>
  );
}

function Cena({ e, som }: { e: Estado; som: boolean }) {
  const cats = useCategorias();
  const i = cats.findIndex((c) => c.id === e.cat);
  const cat = i >= 0 ? cats[i] : undefined;
  if (e.fase === "mural") return <CenaMural />;
  if (!cat || e.fase === "tapete") return <CenaTapete />;
  // Cada momento novo remonta a cena (e refaz a entrada). Mais tempo na rodada não conta como momento novo.
  const chave = `${e.fase}:${e.cat}:${e.rodada ?? ""}:${e.fase === "indicacao" || e.fase === "votacao" ? "" : e.t}`;
  let corpo: ReactNode;
  if (e.fase === "categoria") corpo = <CenaCategoria e={e} cat={cat} posicao={i + 1} total={cats.length} som={som} />;
  else if (e.fase === "indicacao" || e.fase === "votacao") corpo = <CenaRodada e={e} cat={cat} som={som} />;
  else if (e.fase === "indicados") corpo = <CenaIndicados e={e} cat={cat} som={som} />;
  else if (e.fase === "apuracao") corpo = <CenaApuracao e={e} cat={cat} />;
  else if (e.fase === "revelacao") corpo = <CenaRevelacao e={e} cat={cat} som={som} />;
  else corpo = <CenaDiscurso e={e} cat={cat} som={som} />;
  return (
    <>
      <FundoCategoria key={cat.id} cat={cat} />
      <div key={chave} className="cena-troca">
        {corpo}
      </div>
    </>
  );
}

/** A imagem da categoria, desfocada e escura, atrás das cenas da categoria (some no desfile e na revelação). */
function FundoCategoria({ cat }: { cat: Categoria }) {
  const src = useImagemCategoria(cat.img ? cat.id : null);
  if (!src) return null;
  return (
    <div className="telao-fundo-categoria" aria-hidden="true">
      <img src={src} alt="" draggable={false} />
    </div>
  );
}

/** Título da categoria no alto da cena, com a imagem dela ao lado (quando tem). */
function CabecaCategoria({ cat, sobre }: { cat: Categoria; sobre: string }) {
  const imagem = useImagemCategoria(cat.img ? cat.id : null);
  return (
    <header className={`cena-cabeca ${imagem ? "com-imagem" : ""}`}>
      {imagem && (
        <span className="cabeca-imagem">
          <img src={imagem} alt="" draggable={false} />
        </span>
      )}
      <div>
        <p className="cena-sobre">{sobre}</p>
        <h1 className="cena-titulo">{cat.titulo}</h1>
      </div>
    </header>
  );
}

/** Este momento começou agora, com o telão aberto? (Se a página abriu depois, sem sons nem efeitos.) */
function useAoVivo(chave: string, t: number): boolean {
  const { atrasado } = useInicioLocal(chave, t);
  return !atrasado;
}

// --------------------------------------------------------------------------- passarela

function CenaTapete() {
  const m = useMotor();
  const celula = useNomeCelula();
  const pessoas = useParticipantes();
  const link = linkDaCelula(m.celula.token);
  const vistos = useRef<Map<string, boolean> | null>(null);
  const [chegadas, setChegadas] = useState<Map<string, number>>(new Map());

  // Quem acabou de entrar (ou de pôr a foto) ganha um destaque por alguns segundos.
  useEffect(() => {
    const antes = vistos.current;
    const agora = new Map(pessoas.map((p) => [p.id, !!p.foto]));
    vistos.current = agora;
    if (!antes) return;
    const novas = pessoas.filter((p) => !antes.has(p.id) || (!antes.get(p.id) && p.foto)).map((p) => p.id);
    if (!novas.length) return;
    setChegadas((c) => {
      const n = new Map(c);
      for (const id of novas) n.set(id, Date.now());
      return n;
    });
    const t = setTimeout(() => {
      setChegadas((c) => {
        const n = new Map(c);
        for (const [id, quando] of n) if (Date.now() - quando > 7000) n.delete(id);
        return n;
      });
    }, 7500);
    return () => clearTimeout(t);
  }, [pessoas]);

  const ordem = useMemo(
    () => [...pessoas].sort((a, b) => (chegadas.get(b.id) ?? 0) - (chegadas.get(a.id) ?? 0) || b.criadoEm - a.criadoEm),
    [pessoas, chegadas],
  );
  const MAX = 40;
  const mostrar = ordem.slice(0, MAX);
  const densidade = mostrar.length <= 6 ? 0 : mostrar.length <= 12 ? 1 : mostrar.length <= 24 ? 2 : 3;
  const destaque = ordem.find((p) => chegadas.has(p.id));

  return (
    <div className="cena cena-tapete">
      <header className="tapete-topo">
        <Estrela tamanho={34} className="tapete-estrela" />
        <h1 className="tapete-titulo">Oscar da {celula}</h1>
        <p className="tapete-sub">
          {destaque ? `${destaque.nome} chegou à passarela` : "Entre pelo celular e coloque a sua foto"}
        </p>
      </header>
      <div className="tapete-corpo">
        {pessoas.length === 0 ? (
          <p className="cena-texto tapete-vazio">Ninguém chegou ainda. Aponte a câmera para o QR Code.</p>
        ) : (
          <ul className={`tapete-grade n${densidade}`}>
            {mostrar.map((p) => (
              <li key={p.id} className={chegadas.has(p.id) ? "chegou" : ""}>
                <Retrato p={p} tamanho={0} />
                <span>{p.nome.split(/\s+/)[0]}</span>
              </li>
            ))}
            {ordem.length > MAX && <li className="tapete-mais">+{ordem.length - MAX}</li>}
          </ul>
        )}
        <aside className="tapete-qr">
          <QrCode texto={link} rotulo="QR Code para entrar no Oscar" />
          <strong>Aponte a câmera</strong>
          <span>
            {pessoas.length} {pessoas.length === 1 ? "pessoa na passarela" : "pessoas na passarela"}
          </span>
        </aside>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------- categoria

function CenaCategoria({
  e,
  cat,
  posicao,
  total,
  som,
}: {
  e: Estado;
  cat: Categoria;
  posicao: number;
  total: number;
  som: boolean;
}) {
  const vivo = useAoVivo(`cat:${cat.id}:${e.t}`, e.t);
  const imagem = useImagemCategoria(cat.img ? cat.id : null);
  useEffect(() => {
    if (som && vivo) Som.vuuush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`cena cena-categoria ${imagem ? "com-imagem" : ""}`}>
      {imagem && (
        <figure className="categoria-imagem">
          <span>
            <img src={imagem} alt="" draggable={false} />
          </span>
        </figure>
      )}
      <div className="categoria-textos">
        <p className="cena-sobre">
          Categoria {posicao} de {total}
        </p>
        <h1 className="categoria-titulo">{cat.titulo}</h1>
        {cat.descricao && <p className="categoria-descricao">{cat.descricao}</p>}
        <Estrela tamanho={28} className="categoria-estrela" />
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------- indicação e votação

function CenaRodada({ e, cat, som }: { e: Estado; cat: Categoria; som: boolean }) {
  const a = useAjustes();
  const votantes = useVotantes();
  const pessoas = useParticipantes();
  const mapa = useMapaParticipantes();
  const indicacao = e.fase === "indicacao";
  const duracao = e.seg ?? (indicacao ? a.segIndicacao : a.segVotacao);
  const restante = useRestante(e.fim, duracao);
  const total = quantosPodemVotar(
    pessoas.filter((p) => !p.extra).map((p) => p.id),
    indicacao ? pessoas.map((p) => p.id) : e.indicados,
    a.votoProprio,
  );
  const ultimo = useRef(restante);
  const muitos = e.indicados.length > 8;

  useEffect(() => {
    if (som && restante !== ultimo.current && restante <= 5 && restante > 0) Som.tique();
    if (som && restante === 0 && ultimo.current > 0) Som.tique(true);
    ultimo.current = restante;
  }, [restante, som]);

  return (
    <div className="cena cena-rodada">
      <CabecaCategoria cat={cat} sobre={indicacao ? "Indicação" : "Votação"} />
      <div className="rodada-meio">
        <AnelTempo restante={restante} duracao={duracao} tamanho={0} />
        <div className="rodada-info">
          <p className="rodada-chamada">
            {maxEscolhas(e) === 1
              ? indicacao
                ? "Indiquem 1 pessoa pelo celular"
                : "Votem pelo celular"
              : `${indicacao ? "Indiquem" : "Votem em"} até ${maxEscolhas(e)} pessoas pelo celular`}
          </p>
          <p className="rodada-contagem">
            <strong>{votantes}</strong> de {total} já {indicacao ? "indicaram" : "votaram"}
          </p>
          <span className="rodada-barra" aria-hidden="true">
            <span style={estilo({ "--p": `${total ? Math.min(100, (votantes / total) * 100) : 0}%` })} />
          </span>
        </div>
      </div>
      {!indicacao &&
        (muitos ? (
          <p className="cena-texto">Todo mundo concorre nesta categoria.</p>
        ) : (
          <ul className="fila-telao pequena">
            {e.indicados.map((id) => (
              <li key={id}>
                <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa)} tamanho={0} />
                <span>{nomeDe(id, mapa)}</span>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

// --------------------------------------------------------------------------- indicados

type EstadoDesfile = "espera" | "andando" | "aceso" | "lado" | "final";

/** Onde fica cada indicado (centro x e topo y em --u, escala do retrato de 16u). */
function posicaoDesfile(i: number, n: number, estado: EstadoDesfile): { x: number; y: number; s: number } {
  if (estado === "final") {
    const s = n <= 3 ? 0.9 : n <= 5 ? 0.68 : 0.5;
    const passo = 16 * s + (n <= 3 ? 6 : 3.4);
    return { x: 50 + (i - (n - 1) / 2) * passo, y: n <= 3 ? 16 : 19, s };
  }
  if (estado === "lado") {
    const lado = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2);
    return { x: 50 + lado * (21.5 + k * 10.5), y: 25.5 - k * 1.2, s: 0.5 - k * 0.035 };
  }
  return { x: 50, y: 21, s: 1 };
}

function CenaIndicados({ e, cat, som }: { e: Estado; cat: Categoria; som: boolean }) {
  const mapa = useMapaParticipantes();
  const n = e.indicados.length;
  const { inicio, atrasado } = useInicioLocal(`ind:${cat.id}:${e.t}`, e.t);
  const fim = fimDesfile(n);
  const dt = useDecorrido(inicio, fim + 600);
  const t = atrasado ? Number.POSITIVE_INFINITY : dt;
  const acabou = n === 0 || t >= fim;
  const estados: EstadoDesfile[] = e.indicados.map((_, i) => {
    if (acabou) return "final";
    const comeco = DESFILE.intro + i * DESFILE.passo;
    if (t < comeco) return "espera";
    if (t < comeco + DESFILE.andar) return "andando";
    if (t < comeco + DESFILE.saida) return "aceso";
    return "lado";
  });
  const atual = estados.findIndex((x) => x === "andando" || x === "aceso");
  const momento = atual < 0 ? "" : `${atual}:${estados[atual]}`;
  const focado = atual >= 0 && estados[atual] === "aceso";

  // Sons de cada momento: entrada (vuuush), holofote (brilho, câmeras, palmas).
  const ultimo = useRef("");
  useEffect(() => {
    if (!momento || momento === ultimo.current) return;
    ultimo.current = momento;
    if (!som) return;
    if (momento.endsWith("andando")) Som.vuuush();
    else {
      Som.brilho();
      Som.cliques(9, 1.4);
      Som.aplausos(3, 0.55);
    }
  }, [momento, som]);

  return (
    <div className={`cena cena-desfile ${acabou ? "acabou" : ""} ${focado ? "focado" : ""}`}>
      <div className="desfile-palco">
        <Tapete animar={!atrasado} />
        <div className="desfile-feixes" aria-hidden="true">
          <span className="feixe esquerda" />
          <span className="feixe direita" />
        </div>
        <span className="desfile-foco" aria-hidden="true" />
        {atual >= 0 && <Flashes key={momento} muitos={focado} />}
        <header className="desfile-cabeca">
          <p className="cena-sobre">{n === 1 ? "A indicada ou o indicado para" : "Os indicados para"}</p>
          <h1 className="cena-titulo">{cat.titulo}</h1>
        </header>
        {n === 0 && <p className="cena-texto desfile-vazio">Aguardando os indicados…</p>}
        {e.indicados.map((id, i) => {
          const estado = estados[i];
          const { x, y, s } = posicaoDesfile(i, n, estado);
          return (
            <div
              key={id}
              className={`desfile-pessoa ${estado}`}
              style={{ translate: `calc(var(--u) * ${x - 8}) calc(var(--u) * ${y})`, scale: `${s}` }}
            >
              <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa)} tamanho={0} />
              <span className="desfile-nome">{nomeDe(id, mapa)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Passarela em perspectiva (grafite com bordas verdes da BHS), com pedestais e cordas; desenrola quando a cena começa. */
function Tapete({ animar, apagado }: { animar: boolean; apagado?: boolean }) {
  const pedestais = [
    { x: 39.4, y: 24, h: 2.2, w: 0.36 },
    { x: 34.5, y: 30, h: 3.2, w: 0.5 },
    { x: 27, y: 39, h: 4.8, w: 0.74 },
    { x: 16.4, y: 52, h: 7.2, w: 1.08 },
  ];
  const lados = [1, -1].map((lado) => pedestais.map((p) => ({ ...p, x: lado === 1 ? p.x : 100 - p.x })));
  return (
    <div className={`tapete ${animar ? "desenrolar" : ""} ${apagado ? "apagado" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 100 56.25" preserveAspectRatio="none">
        <defs>
          <linearGradient id="tapete-cor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#070707" />
            <stop offset="0.3" stopColor="#121212" />
            <stop offset="1" stopColor="#262626" />
          </linearGradient>
          <radialGradient id="tapete-brilho" cx="0.5" cy="0.55" r="0.55">
            <stop offset="0" stopColor="#1CE766" stopOpacity="0.16" />
            <stop offset="1" stopColor="#1CE766" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="tapete-metal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6f6f6f" />
            <stop offset="0.45" stopColor="#ffffff" />
            <stop offset="1" stopColor="#8f8f8f" />
          </linearGradient>
          <radialGradient id="tapete-porta" cx="0.5" cy="1" r="0.6">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <pattern id="tapete-trama" width="2" height="0.7" patternUnits="userSpaceOnUse">
            <rect width="2" height="0.22" fill="#000000" fillOpacity="0.12" />
          </pattern>
        </defs>
        <ellipse cx="50" cy="19.6" rx="11" ry="5" fill="url(#tapete-porta)" />
        <polygon points="44,19.5 56,19.5 84,56.25 16,56.25" fill="url(#tapete-cor)" />
        <polygon points="44,19.5 56,19.5 84,56.25 16,56.25" fill="url(#tapete-trama)" />
        <polygon points="44,19.5 56,19.5 84,56.25 16,56.25" fill="url(#tapete-brilho)" />
        <line x1="44.6" y1="19.5" x2="17.4" y2="56.25" stroke="#1CE766" strokeOpacity="0.9" strokeWidth="0.22" />
        <line x1="55.4" y1="19.5" x2="82.6" y2="56.25" stroke="#1CE766" strokeOpacity="0.9" strokeWidth="0.22" />
        {lados.map((lado, l) => (
          <g key={l}>
            {lado.slice(0, -1).map((p, k) => {
              const q = lado[k + 1];
              const y1 = p.y - p.h * 0.8;
              const y2 = q.y - q.h * 0.8;
              const sag = (p.h + q.h) * 0.32;
              return (
                <path
                  key={k}
                  d={`M${p.x} ${y1} Q${(p.x + q.x) / 2} ${(y1 + y2) / 2 + sag} ${q.x} ${y2}`}
                  fill="none"
                  stroke="#01BF6F"
                  strokeWidth={(p.w + q.w) * 0.42}
                  strokeLinecap="round"
                />
              );
            })}
            {lado.map((p, k) => (
              <g key={k}>
                <rect x={p.x - p.w / 2} y={p.y - p.h} width={p.w} height={p.h} rx={p.w / 3} fill="url(#tapete-metal)" />
                <circle cx={p.x} cy={p.y - p.h} r={p.w * 0.85} fill="url(#tapete-metal)" />
                <ellipse cx={p.x} cy={p.y} rx={p.w * 1.6} ry={p.w * 0.45} fill="#d6d6d6" fillOpacity="0.5" />
              </g>
            ))}
          </g>
        ))}
      </svg>
      {animar && <span className="tapete-borda" />}
    </div>
  );
}

/** Flashes das câmeras dos dois lados da passarela. */
function Flashes({ muitos }: { muitos: boolean }) {
  const lista = useMemo(() => {
    const q = muitos ? 14 : 4;
    return Array.from({ length: q }, (_, k) => {
      const esquerda = k % 2 === 0;
      return {
        x: esquerda ? 2 + Math.random() * 20 : 78 + Math.random() * 20,
        y: 20 + Math.random() * 32,
        atraso: Math.random() * (muitos ? 1.4 : 1.6),
        tam: 3 + Math.random() * 3,
      };
    });
  }, [muitos]);
  return (
    <div className="flashes" aria-hidden="true">
      {lista.map((f, k) => (
        <span
          key={k}
          className="flash"
          style={{
            left: `calc(var(--u) * ${f.x})`,
            top: `calc(var(--u) * ${f.y})`,
            width: `calc(var(--u) * ${f.tam})`,
            height: `calc(var(--u) * ${f.tam})`,
            animationDelay: `${f.atraso}s`,
          }}
        />
      ))}
    </div>
  );
}

// --------------------------------------------------------------------------- votação encerrada

function CenaApuracao({ e, cat }: { e: Estado; cat: Categoria }) {
  const mapa = useMapaParticipantes();
  return (
    <div className="cena cena-apuracao">
      <CabecaCategoria cat={cat} sobre="Votação encerrada" />
      {e.indicados.length <= 8 && (
        <ul className="fila-telao pequena apagada">
          {e.indicados.map((id) => (
            <li key={id}>
              <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa)} tamanho={0} />
              <span>{nomeDe(id, mapa)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="apuracao-texto">E o prêmio vai para…</p>
    </div>
  );
}

// --------------------------------------------------------------------------- revelação

type ModoRevelacao = "fora" | "andando" | "aceso" | "lado" | "vencedor" | "degrau" | "chao";

/** Posição de uma pessoa no palco: centro x e topo y em --u, escala do retrato de 16u × 20u. */
interface PosRevelacao {
  x: number;
  y: number;
  s: number;
}

/** Degraus do pódio: o 1º no meio, o 2º à esquerda e o 3º à direita (centro, largura e topo em --u). */
const DEGRAUS = [
  { x: 50, w: 18, topo: 35.5, s: 0.9 },
  { x: 32, w: 16, topo: 40, s: 0.7 },
  { x: 68, w: 16, topo: 43.5, s: 0.64 },
];

/** Um grupo (quem empatou divide o lugar) lado a lado em torno de x. */
function emLinha(k: number, j: number, x: number, y: number, sMax: number, folga: number): PosRevelacao {
  const s = sMax / (1 + 0.45 * (k - 1));
  return { x: x + (j - (k - 1) / 2) * (16 * s + folga), y, s };
}

/**
 * Quem já foi apresentado espera dos lados, por fora das cordas do tapete (de x 1,5 a 23 de cada lado),
 * o melhor colocado mais perto do centro.
 */
function posicoesLado(ids: string[]): Map<string, PosRevelacao & { largura: number }> {
  const porLado = Math.max(1, Math.ceil(ids.length / 2));
  const larg = Math.min(10.5, 21.5 / porLado);
  const s0 = Math.min(0.5, (larg - 1) / 16);
  return new Map(
    ids.map((id, i) => {
      const lado = i % 2 === 0 ? -1 : 1;
      const j = Math.floor(i / 2);
      const x = 50 + lado * (27 + larg * (j + 0.5));
      return [id, { x, y: 25.5 - j * 1.2, s: s0 * (1 - j * 0.06), largura: larg }];
    }),
  );
}

/** Pódio: 1º, 2º e 3º nos degraus; do 4º em diante (e quem não teve voto) no chão, dos dois lados, na ordem. */
function posicoesPodio(
  lugares: Lugar[],
  sem: string[],
): Map<string, { pos: PosRevelacao; modo: "degrau" | "chao"; largura: number }> {
  const out = new Map<string, { pos: PosRevelacao; modo: "degrau" | "chao"; largura: number }>();
  const noPodio = lugares.slice(0, DEGRAUS.length);
  noPodio.forEach((l, d) => {
    const g = DEGRAUS[d];
    l.ids.forEach((id, j) => {
      const p = emLinha(l.ids.length, j, g.x, 0, g.s, 1.4);
      out.set(id, { modo: "degrau", pos: { ...p, y: g.topo - 20 * p.s - 0.7 }, largura: 16 * p.s + 1.4 });
    });
  });
  const chao = [...lugares.slice(DEGRAUS.length).flatMap((l) => l.ids), ...sem];
  const ultimoEsq = DEGRAUS[noPodio.length >= 2 ? 1 : 0];
  const ultimoDir = DEGRAUS[noPodio.length >= 3 ? 2 : 0];
  const esq = ultimoEsq.x - ultimoEsq.w / 2 - 1;
  const dir = ultimoDir.x + ultimoDir.w / 2 + 1;
  const nEsq = Math.ceil(chao.length / 2);
  const nDir = chao.length - nEsq;
  const largEsq = Math.min(9.5, (esq - 1.5) / Math.max(1, nEsq));
  const largDir = Math.min(9.5, (98.5 - dir) / Math.max(1, nDir));
  chao.forEach((id, i) => {
    const esquerda = i % 2 === 0;
    const j = Math.floor(i / 2);
    const larg = esquerda ? largEsq : largDir;
    const s = Math.min(0.45, (larg - 1) / 16);
    const x = esquerda ? esq - larg * (j + 0.5) : dir + larg * (j + 0.5);
    out.set(id, { modo: "chao", pos: { x, y: 48.7 - 20 * s, s }, largura: larg });
  });
  return out;
}

const juntarNomes = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`);

/**
 * Revelação: do último lugar até o 2º, cada um caminha pelo tapete no escuro e o holofote acende
 * ("3º lugar… fulana!"); depois o envelope do 1º lugar; no fim todos sobem no pódio, na ordem.
 */
function CenaRevelacao({ e, cat, som }: { e: Estado; cat: Categoria; som: boolean }) {
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const r = e.cat ? res.get(e.cat) : undefined;
  const { rot, t, etapa, passo, aceso, atrasado } = useLinhaRevelacao(e, r);

  const plano = useMemo(() => {
    if (!r || !rot) return null;
    const sem = semVotos(r);
    const lugarDe = new Map<string, number>();
    for (const l of rot.lugares) for (const id of l.ids) lugarDe.set(id, l.lugar);
    const passoDe = new Map<string, PassoRevelacao>();
    const centro = new Map<string, PosRevelacao>();
    for (const p of rot.passos)
      p.ids.forEach((id, j) => {
        passoDe.set(id, p);
        centro.set(id, emLinha(p.ids.length, j, 50, 21, 1, p.ids.length === 2 ? 5 : 3));
      });
    const vencedores = rot.lugares[0]?.ids ?? [];
    vencedores.forEach((id, j) =>
      centro.set(id, emLinha(vencedores.length, j, 50, 12.5, 1.25, vencedores.length === 2 ? 8 : 3)),
    );
    const lado = posicoesLado([...rot.passos].reverse().flatMap((p) => p.ids));
    const podio = posicoesPodio(rot.lugares, sem);
    return { lugarDe, passoDe, centro, lado, podio, vencedores, todos: [...rot.lugares.flatMap((l) => l.ids), ...sem] };
  }, [r, rot]);

  function modoDe(id: string): ModoRevelacao {
    if (!plano) return "fora";
    if (etapa === "podio") return plano.podio.get(id)?.modo ?? "chao";
    const p = plano.passoDe.get(id);
    if (p) {
      if (t < p.inicio) return "fora";
      if (t < p.inicio + REVELACAO.andar) return "andando";
      if (t < p.fim) return "aceso";
      return "lado";
    }
    if (etapa === "vencedor" && plano.lugarDe.get(id) === 1) return "vencedor";
    return "fora";
  }

  // Sons e efeitos de cada momento.
  const momento = etapa === "lugar" && passo ? `lugar:${passo.lugar}:${aceso ? "aceso" : "andando"}` : etapa;
  const ultimo = useRef("");
  useEffect(() => {
    if (momento === ultimo.current) return;
    ultimo.current = momento;
    if (atrasado || !rot) return;
    if (momento.startsWith("lugar:")) {
      if (!som) return;
      if (momento.endsWith("andando")) Som.vuuush();
      else {
        Som.brilho();
        Som.cliques(9, 1.4);
        Som.aplausos(passo && passo.lugar <= 3 ? 3.5 : 2.5, 0.6);
      }
    } else if (momento === "envelope") {
      if (som) Som.rufar((rot.vencedor - rot.envelope) / 1000);
    } else if (momento === "vencedor") {
      if (som) {
        Som.prato();
        Som.fanfarra();
        Som.aplausos(7);
      }
      if (rot.lugares.length) {
        confete({ cores: CORES_CONFETE, quantidade: 320, origemY: 0.32 });
        setTimeout(() => confete({ cores: CORES_CONFETE, quantidade: 220, origemY: 0.5 }), 1100);
      }
    } else if (momento === "podio" && som) {
      Som.brilho();
      Som.aplausos(4, 0.45);
    }
  }, [momento, atrasado, som, rot, passo]);

  const vencedores = plano?.vencedores ?? [];
  const empate = vencedores.length > 1;
  const varios = !!r && r.indicados.length > 1;
  const focado = (etapa === "lugar" && aceso) || etapa === "envelope" || etapa === "abre" || etapa === "vencedor";

  let sobre = "E o Oscar de";
  let titulo = cat.titulo;
  if (etapa === "lugar" && passo) {
    sobre = `Oscar de ${cat.titulo}`;
    titulo = passo.ids.length > 1 ? `Empate em ${nomeLugar(passo.lugar)}` : nomeLugar(passo.lugar);
  } else if (etapa === "envelope" || etapa === "abre") {
    sobre = varios ? "E o 1º lugar do Oscar de" : "E o Oscar de";
  } else if (etapa === "vencedor") {
    sobre = !vencedores.length
      ? "Oscar de"
      : empate
        ? "Empate em 1º lugar no Oscar de"
        : varios
          ? "1º lugar no Oscar de"
          : "Oscar de";
  } else if (etapa === "podio") {
    sobre = "Classificação do Oscar de";
  }

  return (
    <div
      className={`cena cena-revelacao etapa-${etapa} ${focado ? "focado" : ""} ${etapa === "podio" ? "acabou" : ""}`}
    >
      <div className="revelacao-escuro" aria-hidden="true" />
      <div className="desfile-palco revelacao-palco">
        <Tapete animar={!atrasado} />
        <div className="desfile-feixes" aria-hidden="true">
          <span className="feixe esquerda" />
          <span className="feixe direita" />
        </div>
        <span className="desfile-foco" aria-hidden="true" />
        {(etapa === "lugar" || etapa === "vencedor") && (
          <Flashes key={momento} muitos={etapa === "vencedor" || aceso} />
        )}
        {etapa === "podio" && r && rot && <Podio lugares={rot.lugares} r={r} mapa={mapa} />}
        {plano?.todos.map((id) => {
          const modo = modoDe(id);
          const noPodio = plano.podio.get(id);
          const noLado = plano.lado.get(id);
          const pos =
            modo === "degrau" || modo === "chao"
              ? noPodio!.pos
              : modo === "lado"
                ? noLado!
                : (plano.centro.get(id) ?? noPodio?.pos ?? { x: 50, y: 21, s: 1 });
          const largura = modo === "lado" ? noLado?.largura : modo === "chao" ? noPodio?.largura : undefined;
          return (
            <PessoaRevelacao
              key={id}
              p={mapa.get(id)}
              nome={nomeDe(id, mapa, r)}
              modo={modo}
              pos={pos}
              lugar={varios ? (plano.lugarDe.get(id) ?? null) : null}
              largura={largura}
            />
          );
        })}
      </div>

      <header className="revelacao-cabeca">
        <div key={`${sobre}|${titulo}`} className="revelacao-cabeca-texto">
          <p className="cena-sobre">{sobre}</p>
          <h1 className="cena-titulo">{titulo}</h1>
        </div>
      </header>

      {(etapa === "envelope" || etapa === "abre") && (
        <div className="envelope" aria-hidden="true">
          <div className="envelope-fundo" />
          <div className="envelope-cartao">
            <Estrela tamanho={18} />
            <span>vai para…</span>
          </div>
          <div className="envelope-frente" />
          <div className="envelope-aba">
            <span className="envelope-selo">
              <Estrela tamanho={22} />
            </span>
          </div>
        </div>
      )}
      {etapa === "vencedor" && <div className="revelacao-flash" aria-hidden="true" />}
      {etapa === "vencedor" && r && vencedores.length === 0 && (
        <p className="revelacao-ninguem">Ninguém votou nesta categoria.</p>
      )}
    </div>
  );
}

const Z_REVELACAO: Record<ModoRevelacao, number> = {
  fora: 1,
  lado: 4,
  chao: 4,
  degrau: 5,
  andando: 6,
  aceso: 6,
  vencedor: 6,
};

/** Uma pessoa na revelação: anda pelo tapete, recebe a medalha do lugar e depois sobe no pódio. */
function PessoaRevelacao({
  p,
  nome,
  modo,
  pos,
  lugar,
  largura,
}: {
  p?: Participante;
  nome: string;
  modo: ModoRevelacao;
  pos: PosRevelacao;
  lugar: number | null;
  /** espaço para o nome (em --u) quando está ao lado de outras pessoas */
  largura?: number;
}) {
  const largNome = largura ? (largura - 1.2) / pos.s : 26;
  return (
    <div
      className={`rev-pessoa ${modo} ${lugar === 1 ? "primeiro" : ""} ${lugar === null ? "sem-lugar" : ""}`}
      aria-hidden={modo === "fora" ? true : undefined}
      style={estilo({
        translate: `calc(var(--u) * ${(pos.x - 8).toFixed(2)}) calc(var(--u) * ${pos.y.toFixed(2)})`,
        scale: `${pos.s.toFixed(3)}`,
        zIndex: Z_REVELACAO[modo],
        "--andar": `${REVELACAO.andar}ms`,
        "--w-nome": `calc(var(--u) * ${largNome.toFixed(2)})`,
      })}
    >
      <span className="rev-retrato">
        <Retrato p={p} nome={nome} tamanho={0} />
        {lugar !== null && (
          <span className="rev-medalha" aria-label={nomeLugar(lugar)}>
            {lugar}º
          </span>
        )}
      </span>
      <span className="rev-nome">{nome}</span>
    </div>
  );
}

/** Degraus do pódio com o lugar, os nomes e os votos. */
function Podio({ lugares, r, mapa }: { lugares: Lugar[]; r: Resultado; mapa: Map<string, Participante> }) {
  const pct = percentuais(r);
  return (
    <div className="podio">
      {lugares.slice(0, DEGRAUS.length).map((l, d) => {
        const g = DEGRAUS[d];
        return (
          <div
            key={l.lugar}
            className={`podio-degrau d${d + 1}`}
            style={{
              left: `calc(var(--u) * ${g.x - g.w / 2})`,
              width: `calc(var(--u) * ${g.w})`,
              top: `calc(var(--u) * ${g.topo})`,
              animationDelay: `${(DEGRAUS.length - 1 - d) * 0.14}s`,
            }}
          >
            <span className="podio-numero">{l.lugar}º</span>
            <span className="podio-nomes">{juntarNomes(l.ids.map((id) => nomeDe(id, mapa, r)))}</span>
            <span className="podio-votos">
              {l.votos} {l.votos === 1 ? "voto" : "votos"}
              {l.ids.length > 1 ? " cada" : ""} ({pct[l.ids[0]] ?? 0}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}

// --------------------------------------------------------------------------- discurso

function CenaDiscurso({ e, cat, som }: { e: Estado; cat: Categoria; som: boolean }) {
  const a = useAjustes();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const r = res.get(cat.id);
  const duracao = e.seg ?? a.segDiscurso;
  const restante = useRestante(e.fim, duracao);
  const ultimo = useRef(restante);
  const vivo = useAoVivo(`disc:${cat.id}:${e.t}`, e.t);

  useEffect(() => {
    if (som && vivo && restante === 0 && ultimo.current > 0) Som.sino();
    else if (som && vivo && restante !== ultimo.current && restante <= 5 && restante > 0) Som.tique();
    ultimo.current = restante;
  }, [restante, som, vivo]);

  const vencedores = r?.vencedores ?? [];
  return (
    <div className={`cena cena-discurso ${restante === 0 ? "acabou" : ""}`}>
      <div className="discurso-quem">
        <div className="discurso-retratos">
          {vencedores.map((id) => (
            <Retrato key={id} p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={0} />
          ))}
        </div>
        <p className="cena-sobre">{cat.titulo}</p>
        <h1 className="cena-titulo">{r ? vencedores.map((id) => nomeDe(id, mapa, r)).join(" e ") : ""}</h1>
      </div>
      <div className="discurso-tempo">
        <Mic className="discurso-mic" aria-hidden="true" />
        <p className="discurso-rotulo">Discurso</p>
        <p className="discurso-relogio" role="timer">
          {restante > 0 ? formatarTempo(restante) : "Tempo!"}
        </p>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------- mural

function CenaMural() {
  const cats = useCategorias();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const celula = useNomeCelula();
  const lista = cats.filter((c) => res.has(c.id));
  const POR_PAGINA = 15;
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const [pagina, setPagina] = useState(0);
  useEffect(() => {
    if (paginas < 2) return;
    const t = setInterval(() => setPagina((p) => (p + 1) % paginas), 12000);
    return () => clearInterval(t);
  }, [paginas]);
  const atual = lista.slice((pagina % paginas) * POR_PAGINA, (pagina % paginas) * POR_PAGINA + POR_PAGINA);
  return (
    <div className="cena cena-mural">
      <header className="cena-cabeca">
        <p className="cena-sobre">Oscar da {celula}</p>
        <h1 className="cena-titulo">Os vencedores do Oscar</h1>
      </header>
      {lista.length === 0 ? (
        <p className="cena-texto">Os vencedores aparecem aqui.</p>
      ) : (
        <ul
          key={pagina}
          className={`mural-grade ${atual.length <= 3 ? "poucos" : atual.length <= 8 ? "medio" : "muitos"}`}
        >
          {atual.map((c) => {
            const r = res.get(c.id)!;
            return (
              <li key={c.id}>
                <div className="mural-retratos">
                  {r.vencedores.slice(0, 2).map((id) => (
                    <Retrato key={id} p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={0} />
                  ))}
                </div>
                <strong>{r.vencedores.map((id) => nomeDe(id, mapa, r)).join(" e ") || "Sem votos"}</strong>
                <span>{c.titulo}</span>
              </li>
            );
          })}
        </ul>
      )}
      {paginas > 1 && (
        <p className="mural-pagina">
          {(pagina % paginas) + 1} de {paginas}
        </p>
      )}
    </div>
  );
}
