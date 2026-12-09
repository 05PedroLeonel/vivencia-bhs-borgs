// Roteiro da revelação de um resultado. Telão e celulares usam os mesmos tempos (ms): do último lugar até
// o 2º, um por um no tapete vermelho; depois o envelope do 1º lugar; por fim o pódio com todos na ordem.
import { classificacao, type Lugar, type Resultado } from "./oscar.ts";

export const REVELACAO = {
  /** luzes apagando antes do primeiro lugar */
  luzes: 900,
  /** a pessoa caminha no escuro até o holofote acender */
  andar: 1200,
  /** tempo de cada lugar (2º e 3º) */
  lugar: 3400,
  /** tempo de cada lugar (4º e 5º) */
  lugarCurto: 2800,
  /** envelope do 1º lugar, com o rufar */
  envelope: 3200,
  /** o envelope abrindo */
  abre: 1300,
  /** o 1º lugar sozinho no palco antes do pódio */
  vencedor: 5600,
} as const;

/** Quantos lugares são apresentados um por um (do 2º ao 5º). */
export const LUGARES_UM_POR_UM = 4;

export interface PassoRevelacao {
  lugar: number;
  ids: string[];
  inicio: number;
  fim: number;
}

export interface Roteiro {
  lugares: Lugar[];
  passos: PassoRevelacao[];
  envelope: number;
  abre: number;
  vencedor: number;
  /** quando o pódio aparece (sem pódio quando só existe um lugar) */
  podio: number | null;
}

export type EtapaRevelacao = "luzes" | "lugar" | "envelope" | "abre" | "vencedor" | "podio";

/** Lugares apresentados um por um: do 5º (no máximo) até o 2º. Os de baixo e quem não teve voto aparecem só no pódio. */
export function roteiroRevelacao(r: Resultado): Roteiro {
  const lugares = r.vencedores.length ? classificacao(r) : [];
  let t: number = REVELACAO.luzes;
  const passos = lugares
    .slice(1, 1 + LUGARES_UM_POR_UM)
    .reverse()
    .map((l) => {
      const inicio = t;
      t += l.lugar >= 4 ? REVELACAO.lugarCurto : REVELACAO.lugar;
      return { lugar: l.lugar, ids: l.ids, inicio, fim: t };
    });
  const envelope = t;
  const abre = envelope + REVELACAO.envelope;
  const vencedor = abre + REVELACAO.abre;
  const temMais = lugares.length > 1 || (lugares.length === 1 && r.indicados.length > lugares[0].ids.length);
  return { lugares, passos, envelope, abre, vencedor, podio: temMais ? vencedor + REVELACAO.vencedor : null };
}

/** Quando o lugar aparece de verdade (o holofote acende na pessoa). */
export const momentoDoPasso = (p: PassoRevelacao) => p.inicio + REVELACAO.andar;

/** Em que etapa a revelação está no instante t (ms desde o começo). */
export function etapaRevelacao(
  rot: Roteiro | null,
  t: number,
): { etapa: EtapaRevelacao; passo: PassoRevelacao | null; aceso: boolean } {
  if (!rot || t < REVELACAO.luzes) return { etapa: "luzes", passo: null, aceso: false };
  if (t < rot.envelope) {
    const passo = rot.passos.find((p) => t < p.fim) ?? rot.passos[rot.passos.length - 1];
    return { etapa: "lugar", passo, aceso: t >= momentoDoPasso(passo) };
  }
  if (t < rot.abre) return { etapa: "envelope", passo: null, aceso: false };
  if (t < rot.vencedor) return { etapa: "abre", passo: null, aceso: false };
  if (rot.podio === null || t < rot.podio) return { etapa: "vencedor", passo: null, aceso: false };
  return { etapa: "podio", passo: null, aceso: false };
}

/** "1º lugar", "2º lugar"... (sem quebrar a linha entre o número e "lugar") */
export const nomeLugar = (lugar: number) => `${lugar}º\u00a0lugar`;
