// Aviso de versão nova: o site publicado tem um "versao.json". Se ele mudar com a página aberta, aparece
// "Atualizar", para todos os aparelhos ficarem com a mesma versão (uma página velha pode votar diferente).
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

const INTERVALO = 45_000;

export function useVersaoNova(): boolean {
  const [nova, setNova] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV) return;
    let parado = false;
    const conferir = async () => {
      try {
        const r = await fetch(`versao.json?t=${Date.now()}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { v?: unknown };
        if (!parado && typeof j.v === "string" && j.v !== __VERSAO__) setNova(true);
      } catch {
        /* sem internet agora: confere de novo depois */
      }
    };
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void conferir();
    };
    const t = setInterval(() => void conferir(), INTERVALO);
    document.addEventListener("visibilitychange", aoVoltar);
    void conferir();
    return () => {
      parado = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);
  return nova;
}

export function AvisoVersao() {
  const nova = useVersaoNova();
  if (!nova) return null;
  return (
    <div className="aviso-versao" role="status">
      <span>Versão nova do Oscar.</span>
      <button className="botao primario pequeno" onClick={() => location.reload()}>
        <RefreshCw size={16} /> Atualizar
      </button>
    </div>
  );
}
