// Botão que gera o card de quem ficou no pódio (1080 × 1920, com a medalha do lugar) e abre o compartilhar do celular ou baixa a imagem.
import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { lugarDe, type Resultado } from "../lib/oscar";
import { gerarCard, nomeArquivo, salvarCard } from "./card";
import { nomeDe } from "./cerimonia";
import { useAvisar } from "./comum";
import { useCategorias, useMapaParticipantes, useNomeCelula } from "./contexto";

export function BotaoCard({
  r,
  id,
  rotulo = "Baixar card para o story",
  className = "botao contorno pequeno",
}: {
  r: Resultado;
  id: string;
  rotulo?: string;
  className?: string;
}) {
  const avisar = useAvisar();
  const mapa = useMapaParticipantes();
  const cats = useCategorias();
  const celula = useNomeCelula();
  const [gerando, setGerando] = useState(false);
  const cat = cats.find((c) => c.id === r.cat);
  const p = mapa.get(id);
  const nome = nomeDe(id, mapa, r);
  return (
    <button
      className={className}
      disabled={gerando}
      onClick={() => {
        setGerando(true);
        void gerarCard({
          categoria: cat?.titulo ?? "Prêmio da noite",
          nome,
          foto: p?.foto ?? null,
          cor: p?.cor ?? "#9CC0FF",
          celula,
          quando: r.quando,
          lugar: r.indicados.length > 1 ? lugarDe(r, id) : null,
        })
          .then((b) => salvarCard(b, nomeArquivo("oscar", cat?.titulo ?? "premio", nome)))
          .then((x) => {
            if (x === "baixado") avisar({ texto: "Card salvo nos downloads.", tipo: "ok" });
          })
          .catch(() => avisar({ texto: "Não consegui gerar o card. Tente de novo.", tipo: "erro" }))
          .finally(() => setGerando(false));
      }}
    >
      {gerando ? <LoaderCircle className="girar" size={16} /> : <Download size={16} />} {rotulo}
    </button>
  );
}
