// Acesso ao motor pelos componentes e leituras prontas dos documentos da equipe.
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { valor } from "../lib/doc";
import type { Motor } from "../lib/motor";
import {
  montarAmigo,
  montarGabarito,
  montarMembro,
  montarPalco,
  montarReuniao,
  montarRoleta,
  montarSeminario,
  montarVivo,
  montarVotacao,
  type Amigo,
  type Membro,
  type Palco,
  type Reuniao,
  type Roleta,
  type Seminario,
  type Vivo,
  type Votacao,
} from "../lib/vivencia";

const CtxMotor = createContext<Motor | null>(null);
export const ProvedorMotor = CtxMotor.Provider;

export function useMotor(): Motor {
  const m = useContext(CtxMotor);
  if (!m) throw new Error("Motor fora do provedor");
  return m;
}

/** Muda a cada novidade (documentos, presença, conexão). */
export function useVersao(): number {
  const m = useMotor();
  return useSyncExternalStore(m.assinar, () => m.versao);
}

/** Muda só quando algum documento muda (presença e conexão não contam). */
export function useVersaoDocs(): number {
  const m = useMotor();
  return useSyncExternalStore(m.assinar, () => m.versaoDocs);
}

export function useNomeEquipe(): string {
  const m = useMotor();
  useVersaoDocs();
  return (valor<string>(m.doc(m.t.cont), "equipe") ?? valor<string>(m.doc(m.t.cfg), "nome") ?? "BHS Borgs").slice(0, 40);
}

export function useAmigo(): Amigo {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarAmigo(m.doc(m.t.amigo)), [m, v]);
}

export function useMembros(): Membro[] {
  const m = useMotor();
  const v = useVersaoDocs();
  return useMemo(() => {
    const ev = montarAmigo(m.doc(m.t.amigo)).evento;
    return m
      .perfis()
      .map((p) => montarMembro(p.pid, p.doc, ev))
      .filter((x): x is Membro => !!x)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, v]);
}

export function useEu(): Membro | null {
  const m = useMotor();
  const membros = useMembros();
  return m.eu ? (membros.find((x) => x.pid === m.eu?.pid) ?? null) : null;
}

export function useSeminario(): Seminario {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarSeminario(m.doc(m.t.sem)), [m, v]);
}

export function useVotacao(): Votacao {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarVotacao(m.doc(m.t.voto)), [m, v]);
}

export function useRoleta(): Roleta {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarRoleta(m.doc(m.t.roleta)), [m, v]);
}

export function usePalco(): Palco {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarPalco(m.doc(m.t.palco)), [m, v]);
}

export function useReunioes(): Reuniao[] {
  const m = useMotor();
  const v = useVersaoDocs();
  return useMemo(
    () =>
      [...m.docsDo("reuniao").entries()]
        .map(([id, d]) => montarReuniao(id, d))
        .filter((r): r is Reuniao => !!r)
        .sort((a, b) => b.criada - a.criada),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m, v],
  );
}

export function useVivo(id: string | null): Vivo {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarVivo(id ? m.doc(m.t.vivo(id)) : undefined), [m, v, id]);
}

export function useGabarito(id: string | null): Record<string, number> {
  const m = useMotor();
  const v = useVersaoDocs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => montarGabarito(id ? m.doc(m.t.gab(id)) : undefined), [m, v, id]);
}

/** Organizador neste aparelho? */
export function useOrganizador(): boolean {
  const m = useMotor();
  useVersao();
  return m.papel === "lider" && !!m.lider;
}
