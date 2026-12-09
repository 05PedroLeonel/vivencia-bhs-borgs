// Navegação em pilha com o botão "voltar" do celular funcionando (History API).
// O endereço (com o link da célula no #) não muda.
import { useCallback, useEffect, useRef, useState } from "react";

interface EstadoHist {
  visaoNav?: number;
}

export function useNav<T>(inicial: T) {
  const [pilha, setPilha] = useState<T[]>([inicial]);
  const pilhaRef = useRef(pilha);
  pilhaRef.current = pilha;

  useEffect(() => {
    const atual = (history.state as EstadoHist | null)?.visaoNav;
    if (atual === undefined) history.replaceState({ ...(history.state ?? {}), visaoNav: 0 }, "");
    const aoVoltar = (e: PopStateEvent) => {
      const idx = (e.state as EstadoHist | null)?.visaoNav ?? 0;
      setPilha((p) => (idx < p.length - 1 ? p.slice(0, idx + 1) : p));
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, []);

  const ir = useCallback((t: T) => {
    const idx = pilhaRef.current.length;
    history.pushState({ visaoNav: idx }, "");
    setPilha((p) => [...p, t]);
    window.scrollTo({ top: 0 });
  }, []);

  const voltar = useCallback(() => {
    if (pilhaRef.current.length > 1) history.back();
  }, []);

  const inicio = useCallback(() => {
    const n = pilhaRef.current.length - 1;
    if (n > 0) history.go(-n);
  }, []);

  const trocar = useCallback((t: T) => setPilha((p) => [...p.slice(0, -1), t]), []);

  return {
    atual: pilha[pilha.length - 1],
    anterior: pilha.length > 1 ? pilha[pilha.length - 2] : undefined,
    ir,
    voltar,
    inicio,
    trocar,
    profundidade: pilha.length,
  };
}
