// Peças da cerimônia usadas no celular e no telão: retrato em moldura de arco, contagem regressiva,
// quando começar a revelação neste aparelho e as barras de porcentagem.
import { useEffect, useMemo, useRef, useState } from "react";
import { classificacao, percentuais, semVotos, type Estado, type Resultado } from "../lib/oscar";
import {
  etapaRevelacao,
  nomeLugar,
  REVELACAO,
  roteiroRevelacao,
  type EtapaRevelacao,
  type PassoRevelacao,
  type Roteiro,
} from "../lib/revelacao";
import type { Participante } from "../lib/visao";
import { corTexto, estilo, iniciais } from "./comum";

/** Nome de quem concorreu: da sala agora, ou o guardado no resultado (se a pessoa saiu). */
export function nomeDe(id: string, mapa: Map<string, Participante>, r?: Resultado | null): string {
  return mapa.get(id)?.nome ?? r?.nomes?.[id] ?? "Participante";
}

/** Retrato em moldura de arco (foto ou iniciais na cor da pessoa). */
export function Retrato({
  p,
  nome,
  tamanho = 120,
  selecionado,
  apagado,
  className = "",
}: {
  p?: Participante | null;
  /** nome quando a pessoa já não está na sala */
  nome?: string;
  tamanho?: number;
  selecionado?: boolean;
  apagado?: boolean;
  className?: string;
}) {
  const n = p?.nome ?? nome ?? "?";
  const cor = p?.cor ?? "#1CE766";
  return (
    <span
      className={`retrato ${selecionado ? "selecionado" : ""} ${apagado ? "apagado" : ""} ${className}`}
      style={estilo({ "--tam": tamanho > 0 ? `${tamanho}px` : undefined, "--cor": cor, "--cor-texto": corTexto(cor) })}
      role="img"
      aria-label={n}
    >
      {p?.foto ? (
        <img src={p.foto} alt="" draggable={false} loading="lazy" decoding="async" />
      ) : (
        <span className="retrato-iniciais">{iniciais(n)}</span>
      )}
    </span>
  );
}

/** Estrela de quatro pontas: a marca do Oscar da equipe. */
export function Estrela({ tamanho = 18, className = "" }: { tamanho?: number; className?: string }) {
  return (
    <svg className={`estrela ${className}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 0c.9 6.4 5.6 11.1 12 12-6.4.9-11.1 5.6-12 12-.9-6.4-5.6-11.1-12-12C6.4 11.1 11.1 6.4 12 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Segundos que faltam até "fim" (relógio de quem abriu a rodada). Nunca passa da duração configurada:
 * um celular com o relógio atrasado não mostra tempo a mais.
 */
const restanteDe = (fim: number | null, duracao: number) =>
  fim ? Math.max(0, Math.min(duracao, Math.ceil((fim - Date.now()) / 1000))) : 0;

/**
 * Segundos que faltam. Confere 4 vezes por segundo, mas só redesenha a tela quando o número muda
 * (com 200 pessoas na grade de votação, redesenhar à toa pesa no celular).
 */
export function useRestante(fim: number | null, duracao: number): number {
  const [restante, setRestante] = useState(() => restanteDe(fim, duracao));
  useEffect(() => {
    setRestante(restanteDe(fim, duracao));
    if (!fim) return;
    const t = setInterval(() => setRestante(restanteDe(fim, duracao)), 250);
    return () => clearInterval(t);
  }, [fim, duracao]);
  return fim ? restante : 0;
}

export const formatarTempo = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Anel de contagem regressiva. */
export function AnelTempo({
  restante,
  duracao,
  tamanho = 120,
}: {
  restante: number;
  duracao: number;
  tamanho?: number;
}) {
  const p = duracao > 0 ? restante / duracao : 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <span
      className={`anel-tempo ${restante <= 5 ? "acabando" : ""}`}
      style={estilo({ "--tam": tamanho > 0 ? `${tamanho}px` : undefined })}
      role="timer"
      aria-label={`${restante} segundos`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="anel-trilho" />
        <circle
          cx="50"
          cy="50"
          r={r}
          className="anel-progresso"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span className="anel-numero">{restante}</span>
    </span>
  );
}

/**
 * Desfile dos indicados no tapete vermelho (telão e celulares usam os mesmos tempos, em ms):
 * o tapete desenrola, cada indicado entra como silhueta, os holofotes acham a pessoa e ela vai para o lado.
 */
export const DESFILE = { intro: 1300, passo: 3600, andar: 1800, saida: 3200 } as const;
/** Quando o indicado i aparece (holofote acende). */
export const momentoIndicado = (i: number) => DESFILE.intro + i * DESFILE.passo + DESFILE.andar;
/** Quando o desfile termina e todos ficam lado a lado. */
export const fimDesfile = (n: number) => DESFILE.intro + n * DESFILE.passo + 300;

const vistosLocal = new Map<string, number>();

/**
 * Quando este aparelho viu o momento "chave" pela primeira vez (ex.: a revelação de uma categoria).
 * A animação conta a partir daí, e não do relógio do organizador. Se o momento já é antigo (a página abriu
 * depois), "atrasado" vem true e a animação pula direto para o final.
 */
export function useInicioLocal(chave: string | null, t: number): { inicio: number; atrasado: boolean } {
  const ref = useRef({ chave: "", inicio: 0, atrasado: false });
  if (chave && ref.current.chave !== chave) {
    const ja = vistosLocal.get(chave);
    const agora = Date.now();
    const inicio = ja ?? agora;
    if (!ja) vistosLocal.set(chave, agora);
    ref.current = { chave, inicio, atrasado: !ja && t > 0 && agora - t > 20_000 };
  }
  return { inicio: ref.current.inicio, atrasado: ref.current.atrasado };
}

/** Milissegundos desde "inicio" (atualiza sozinho até "ate"). */
export function useDecorrido(inicio: number, ate: number): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (Date.now() - inicio >= ate) {
      setAgora(Date.now());
      return;
    }
    const t = setInterval(() => {
      const n = Date.now();
      setAgora(n);
      if (n - inicio >= ate) clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, [inicio, ate]);
  return agora - inicio;
}

const chegadasLocal = new Map<string, number>();

/**
 * Se o resultado chegou neste aparelho depois que a revelação começou, a sequência espera por ele
 * (ms de atraso). Todas as telas do aparelho usam o mesmo valor.
 */
export function useEsperaResultado(chave: string | null, inicio: number, temResultado: boolean): number {
  if (!chave) return 0;
  let chegou = chegadasLocal.get(chave);
  if (chegou === undefined && temResultado) {
    chegou = Math.max(0, Date.now() - inicio);
    chegadasLocal.set(chave, chegou);
  }
  return chegou === undefined ? 0 : Math.max(0, chegou + 300 - REVELACAO.luzes);
}

export interface LinhaRevelacao {
  rot: Roteiro | null;
  /** ms desde o começo da revelação neste aparelho (infinito para quem abriu a página depois) */
  t: number;
  etapa: EtapaRevelacao;
  passo: PassoRevelacao | null;
  /** a pessoa do lugar atual já está iluminada no telão */
  aceso: boolean;
  atrasado: boolean;
}

/** Em que ponto da revelação este aparelho está (telão e celular andam juntos). */
export function useLinhaRevelacao(e: Estado, r: Resultado | undefined): LinhaRevelacao {
  const chave = e.fase === "revelacao" && e.cat ? `rev:${e.cat}:${e.t}` : null;
  const { inicio, atrasado } = useInicioLocal(chave, e.t);
  const rot = useMemo(() => (r ? roteiroRevelacao(r) : null), [r]);
  const espera = useEsperaResultado(chave, inicio, !!r);
  const ate = rot ? (rot.podio ?? rot.vencedor) + espera + 500 : 120_000;
  const dt = useDecorrido(chave ? inicio : 0, ate);
  const t = atrasado ? Number.POSITIVE_INFINITY : dt - espera;
  return { rot, t, atrasado, ...etapaRevelacao(rot, t) };
}

/**
 * O 1º lugar já apareceu neste aparelho? Sem ficar contando o tempo: agenda uma única atualização
 * (é usado no topo da tela do celular).
 */
export function useVencedorRevelado(e: Estado, r: Resultado | undefined): boolean {
  const chave = e.fase === "revelacao" && e.cat ? `rev:${e.cat}:${e.t}` : null;
  const { inicio, atrasado } = useInicioLocal(chave, e.t);
  const espera = useEsperaResultado(chave, inicio, !!r);
  const alvo = r && chave ? inicio + espera + roteiroRevelacao(r).vencedor : Number.POSITIVE_INFINITY;
  const [, atualizar] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(alvo)) return;
    const falta = alvo - Date.now();
    if (falta <= 0) return;
    const id = setTimeout(() => atualizar((x) => x + 1), falta + 30);
    return () => clearTimeout(id);
  }, [alvo]);
  if (!chave) return true;
  return atrasado || Date.now() >= alvo;
}

/** Classificação: lugar, nome, barra e votos de cada indicado (o 1º lugar em destaque). */
export function Porcentagens({ r, mapa, grande }: { r: Resultado; mapa: Map<string, Participante>; grande?: boolean }) {
  const pct = percentuais(r);
  const lugares = classificacao(r);
  return (
    <ol className={`porcentagens ${grande ? "grande" : ""}`}>
      {[
        ...lugares.flatMap((l) => l.ids.map((id) => ({ id, lugar: l.lugar as number | null }))),
        ...semVotos(r).map((id) => ({ id, lugar: null })),
      ].map(({ id, lugar }) => {
        const venceu = lugar === 1;
        const v = r.votos[id] ?? 0;
        return (
          <li key={id} className={`${venceu ? "venceu" : ""} ${lugar ? `lugar-${lugar}` : "sem-lugar"}`}>
            <span className="pct-lugar" aria-label={lugar ? nomeLugar(lugar) : "sem votos"}>
              {lugar ? `${lugar}º` : "–"}
            </span>
            <span className="pct-nome">{nomeDe(id, mapa, r)}</span>
            <span className="pct-barra" aria-hidden="true">
              <span style={estilo({ "--p": `${pct[id] ?? 0}%` })} />
            </span>
            <span className="pct-valor">
              {pct[id] ?? 0}%{" "}
              <small>
                ({v} {v === 1 ? "voto" : "votos"})
              </small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
