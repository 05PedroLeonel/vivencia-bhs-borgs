// Roleta do almoço: quem organiza gira e a roleta roda ao mesmo tempo no celular de todo mundo
// (e no telão), parando no mesmo lugar.
import { MonitorPlay, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as Acoes from "../lib/acoes";
import { hojeIso, mesmoDia } from "../lib/datas";
import type { Roleta } from "../lib/vivencia";
import { Cabecalho, corTexto, useAvisar, Vazio } from "../ui/comum";
import { ZerarPagina } from "../ui/zerar";
import { useMotor, useOrganizador, usePalco, useRoleta } from "../ui/contexto";
import { confete, movimentoReduzido, tocar, vibrar } from "../ui/efeitos";

const CORES = ["#1CE766", "#232323", "#5057E6", "#F6F6F6", "#01BF6F", "#3A3A3A"];
const DURACAO = 5200;

/** Número entre 0 e 1 a partir do id do giro: todos os aparelhos param no mesmo ponto da fatia. */
function sorteDe(id: string): number {
  let h = 2166136261;
  for (const c of id) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 2 ** 32;
}

function corDaFatia(i: number, n: number): string {
  if (i === n - 1 && i % CORES.length === 0) return CORES[2];
  return CORES[i % CORES.length];
}

const curto = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

export function Roda({ roleta, grande, aoParar }: { roleta: Roleta; grande?: boolean; aoParar?: (nome: string) => void }) {
  const { lugares, giro } = roleta;
  const n = lugares.length;
  const fatia = 360 / Math.max(1, n);
  const [rot, setRot] = useState(0);
  const [girando, setGirando] = useState(false);
  const ultimo = useRef<string | null>(null);
  const timer = useRef<number>(0);
  const aoPararRef = useRef(aoParar);
  aoPararRef.current = aoParar;

  useEffect(() => {
    if (!giro || ultimo.current === giro.id) return;
    ultimo.current = giro.id;
    const idx = lugares.indexOf(giro.nome);
    if (idx < 0) return;
    const centro = (idx + 0.5) * fatia + (sorteDe(giro.id) - 0.5) * fatia * 0.6;
    const animar = !movimentoReduzido() && Date.now() - giro.t < 12_000;
    setRot((r) => {
      const base = animar ? r : 0;
      return base + (animar ? 360 * 6 : 0) + ((((-centro - base) % 360) + 360) % 360);
    });
    window.clearTimeout(timer.current);
    if (animar) {
      setGirando(true);
      timer.current = window.setTimeout(() => {
        setGirando(false);
        aoPararRef.current?.(giro.nome);
      }, DURACAO);
    } else {
      setGirando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giro?.id]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const tamanhoLetra = n <= 6 ? 11 : n <= 10 ? 9 : 7.5;
  const maxLetras = n <= 6 ? 14 : n <= 10 ? 13 : 12;
  return (
    <div className={`roda ${grande ? "grande" : ""}`} aria-live="polite">
      <svg viewBox="-110 -116 220 226" role="img" aria-label={girando ? "Roleta girando" : giro ? `Roleta parou em ${giro.nome}` : "Roleta"}>
        <g className={`roda-giro ${girando ? "girando" : ""}`} style={{ transform: `rotate(${rot}deg)` }}>
          {n === 1 ? (
            <circle r="100" fill={CORES[0]} />
          ) : (
            lugares.map((l, i) => {
              const a0 = ((i * fatia - 90) * Math.PI) / 180;
              const a1 = (((i + 1) * fatia - 90) * Math.PI) / 180;
              const grandeArco = fatia > 180 ? 1 : 0;
              const d = `M0 0 L${(Math.cos(a0) * 100).toFixed(2)} ${(Math.sin(a0) * 100).toFixed(2)} A100 100 0 ${grandeArco} 1 ${(Math.cos(a1) * 100).toFixed(2)} ${(Math.sin(a1) * 100).toFixed(2)}Z`;
              const c = (i + 0.5) * fatia;
              // O nome fica de pé na posição em que a roleta vai parar (durante o giro ninguém lê mesmo).
              const virar = (((c + rot) % 360) + 360) % 360 > 180;
              const cor = corDaFatia(i, n);
              return (
                <g key={`${i}-${l}`}>
                  <path d={d} fill={cor} stroke="#0c0c0c" strokeWidth="0.8" />
                  <text
                    transform={virar ? `rotate(${c + 90}) translate(-60 0)` : `rotate(${c - 90}) translate(60 0)`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={tamanhoLetra}
                    fill={corTexto(cor)}
                  >
                    {curto(l, maxLetras)}
                  </text>
                </g>
              );
            })
          )}
        </g>
        <circle r="17" fill="#0c0c0c" stroke="#1CE766" strokeWidth="2.5" />
        <circle r="5" fill="#1CE766" />
        <path d="M-9 -114 L9 -114 L0 -96 Z" fill="#F6F6F6" stroke="#0c0c0c" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/** Resultado da roleta, que só aparece depois que ela para. */
function useResultado(roleta: Roleta) {
  const [parou, setParou] = useState<string | null>(() =>
    roleta.giro && Date.now() - roleta.giro.t >= 12_000 ? roleta.giro.id : null,
  );
  const aoParar = () => {
    if (!roleta.giro) return;
    setParou(roleta.giro.id);
    tocar("conquista");
    vibrar([30, 40, 90]);
    confete({ quantidade: 70 });
  };
  useEffect(() => {
    // Sem animação (movimento reduzido), o resultado aparece na hora.
    if (roleta.giro && movimentoReduzido()) setParou(roleta.giro.id);
  }, [roleta.giro]);
  const mostrar = !!roleta.giro && parou === roleta.giro.id;
  return { aoParar, mostrar };
}

export function RoletaAlmoco({ voltar }: { voltar: () => void }) {
  const m = useMotor();
  const org = useOrganizador();
  const roleta = useRoleta();
  const palco = usePalco();
  const avisar = useAvisar();
  const { aoParar, mostrar } = useResultado(roleta);
  const [novo, setNovo] = useState("");
  const girandoAgora = !!roleta.giro && Date.now() - roleta.giro.t < DURACAO && !mostrar;
  const deHoje = roleta.giro && mesmoDia(roleta.giro.t, hojeIso());

  const adicionar = () => {
    const l = novo.replace(/\s+/g, " ").trim();
    if (!l) return;
    if (roleta.lugares.some((x) => x.toLocaleLowerCase("pt-BR") === l.toLocaleLowerCase("pt-BR")))
      return avisar({ texto: "Esse lugar já está na roleta.", tipo: "erro" });
    Acoes.salvarLugares(m, [...roleta.lugares, l]);
    setNovo("");
  };

  return (
    <div className="pagina roleta-pagina">
      <Cabecalho
        titulo="Roleta do almoço"
        sub="Não sabe onde almoçar? A roleta decide"
        voltar={voltar}
        direita={
          org ? (
            <button className={`botao pequeno ${palco.m === "roleta" ? "contorno" : "primario"}`} disabled={palco.m === "roleta"} onClick={() => Acoes.mostrarNoTelao(m, "roleta")}>
              <MonitorPlay size={16} /> {palco.m === "roleta" ? "No telão" : "Telão"}
            </button>
          ) : undefined
        }
      />
      {roleta.lugares.length < 2 ? (
        <Vazio titulo="A roleta ainda não tem lugares" texto={org ? "Coloque pelo menos 2 lugares aqui embaixo." : "Quem organiza coloca os lugares."} />
      ) : (
        <>
          <Roda roleta={roleta} aoParar={aoParar} />
          <div className={`resultado-roleta ${mostrar ? "visivel" : ""}`} aria-live="polite">
            {mostrar && roleta.giro ? (
              <>
                <small>{deHoje ? "Hoje vai ser" : "Da última vez deu"}</small>
                <strong>{roleta.giro.nome}</strong>
              </>
            ) : roleta.giro && girandoAgora ? (
              <small>Girando…</small>
            ) : null}
          </div>
          {org ? (
            <button
              className="botao primario largo grande"
              disabled={girandoAgora}
              onClick={() => {
                Acoes.girarRoleta(m);
                tocar("passo");
              }}
            >
              <RefreshCw size={20} /> Girar a roleta
            </button>
          ) : (
            <p className="dica centro">Quem organiza gira, e a roleta roda no celular de todo mundo ao mesmo tempo.</p>
          )}
        </>
      )}

      {org && (
        <section className="secao cartao">
          <h2>Lugares ({roleta.lugares.length})</h2>
          <div className="chips">
            {roleta.lugares.map((l) => (
              <span key={l} className="chip">
                {l}
                <button aria-label={`Tirar ${l}`} onClick={() => Acoes.salvarLugares(m, roleta.lugares.filter((x) => x !== l))}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          {roleta.lugares.length < 16 && (
            <form
              className="linha-form"
              onSubmit={(e) => {
                e.preventDefault();
                adicionar();
              }}
            >
              <input value={novo} onChange={(e) => setNovo(e.target.value)} maxLength={40} placeholder="Novo lugar" aria-label="Novo lugar" />
              <button className="botao contorno pequeno" disabled={!novo.trim()}>
                <Plus size={16} /> Adicionar
              </button>
            </form>
          )}
        </section>
      )}
      {org && roleta.giro && (
        <ZerarPagina
          rotulo="Zerar a roleta"
          titulo="Zerar a roleta?"
          explica="Apaga o resultado do último giro. Os lugares continuam."
          feito="Roleta zerada."
          aoZerar={() => Acoes.zerarRoleta(m)}
        />
      )}
    </div>
  );
}

export function TelaoRoleta() {
  const roleta = useRoleta();
  const { aoParar, mostrar } = useResultado(roleta);
  return (
    <div className="telao-cena roleta">
      <div className="telao-roleta">
        {roleta.lugares.length >= 2 ? <Roda roleta={roleta} grande aoParar={aoParar} /> : null}
        <div className="telao-roleta-texto">
          <p className="telao-sobre">Roleta do almoço</p>
          {mostrar && roleta.giro ? (
            <h1 className="telao-titulo vencedor">{roleta.giro.nome}</h1>
          ) : (
            <h1 className="telao-titulo">{roleta.lugares.length >= 2 ? "Onde vamos almoçar?" : "Coloque os lugares no celular"}</h1>
          )}
        </div>
      </div>
    </div>
  );
}
