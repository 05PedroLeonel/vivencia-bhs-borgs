// Liga o Motor ao React: ganchos com tudo o que as telas precisam, já montado e validado.
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { valor } from "../lib/doc";
import type { Motor } from "../lib/motor";
import {
  ajustes,
  categorias,
  estadoDe,
  ID_GAB,
  ID_VIVO,
  pendentes,
  pessoasExtras,
  resultados,
  votantesDe,
  type Ajustes,
  type Categoria,
  type Estado,
  type Resultado,
  idImagemCategoria,
} from "../lib/oscar";
import { detalheDaSala, type SalaCfg } from "../lib/sala";
import { extraDe, membroDe, porNome, type Participante } from "../lib/visao";

const CtxMotor = createContext<Motor | null>(null);
export const ProvedorMotor = CtxMotor.Provider;

export function useMotor(): Motor {
  const m = useContext(CtxMotor);
  if (!m) throw new Error("Motor ausente");
  return m;
}

/** Re-renderiza a cada atualização (inclui presença online). */
export function useVersao(): number {
  const m = useMotor();
  return useSyncExternalStore(m.assinar, () => m.versao);
}

/** Re-renderiza só quando algum documento muda. */
export function useVersaoDocs(): number {
  const m = useMotor();
  return useSyncExternalStore(m.assinar, () => m.versaoDocs);
}

export function useCategorias(): Categoria[] {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => categorias(m.doc(m.t.cont)), [v]);
}

/** Imagem da categoria (data URL) ou null. */
export function useImagemCategoria(id: string | null | undefined): string | null {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (id ? m.imagem(idImagemCategoria(id)) : null), [v, id]);
}

export function useAjustes(): Ajustes {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ajustes(m.doc(m.t.cont)), [v]);
}

export function useEstado(): Estado {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => estadoDe(m.doc(m.t.vivo(ID_VIVO))), [v]);
}

/** Quantas pessoas já votaram na rodada aberta (número publicado pelo organizador). */
export function useVotantes(): number {
  const m = useMotor();
  useVersaoDocs();
  const e = useEstado();
  return votantesDe(m.doc(m.t.vivo(ID_VIVO)), e.rodada);
}

/** Resultados revelados, por categoria. */
export function useResultados(): Map<string, Resultado> {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => resultados(m.doc(m.t.placar)), [v]);
}

/** Resultados apurados e ainda não revelados (só no aparelho de organizador). */
export function usePendentes(): Map<string, Resultado> {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => pendentes(m.doc(m.t.gab(ID_GAB))), [v]);
}

/** Todos os participantes: membros da sala e pessoas adicionadas pelos organizadores. */
export function useParticipantes(): Participante[] {
  const m = useMotor();
  const v = useVersaoDocs();
  return useMemo(() => {
    const membros = m.perfis().map((p) => membroDe(p.pid, p.doc));
    const extras = pessoasExtras(m.doc(m.t.cont)).map((p) => extraDe(p, m.imagem(p.id)));
    return [...membros, ...extras].sort(porNome);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
}

/** Participantes por id (inclui nomes guardados nos resultados, para quem saiu da sala). */
export function useMapaParticipantes(): Map<string, Participante> {
  const lista = useParticipantes();
  return useMemo(() => new Map(lista.map((p) => [p.id, p])), [lista]);
}

export function useEu(): Participante | null {
  const m = useMotor();
  const mapa = useMapaParticipantes();
  const pid = m.eu?.pid;
  return pid ? (mapa.get(pid) ?? null) : null;
}

export function useNomeCelula(): string {
  const m = useMotor();
  useVersaoDocs();
  return valor<string>(m.doc(m.t.cfg), "nome") ?? "Equipe";
}

/** Nome da equipe e o detalhe da sala ("Setor 2 · Unidade Matriz"), para mostrar nas telas. */
export function useSala(): { nome: string; detalhe: string; sala: SalaCfg | null; expiraEm: number | null } {
  const m = useMotor();
  useVersaoDocs();
  const nome = valor<string>(m.doc(m.t.cfg), "nome") ?? "Equipe";
  const sala = m.sala();
  return { nome, detalhe: detalheDaSala(sala ?? {}), sala, expiraEm: m.expiraEm() };
}
