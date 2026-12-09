// Imagem da categoria: os organizadores escolhem (reduzida no próprio celular) e ela aparece no telão e nos
// celulares quando a categoria é mostrada.
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useAvisar } from "./comum";
import { useImagemCategoria } from "./contexto";
import { comprimirImagem } from "./foto";

/** Até 1200 px no lado maior e ~58 mil caracteres: cabe numa mensagem da sala (limite de 90 mil). */
export const OPCOES_IMAGEM_CATEGORIA = { lado: 1200, maxChars: 58_000 } as const;

export function EscolherImagemCategoria({
  imagem,
  aoMudar,
}: {
  imagem: string | null;
  aoMudar: (d: string | null) => void;
}) {
  const avisar = useAvisar();
  const arquivo = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);
  return (
    <div className="escolher-imagem">
      <button
        type="button"
        className={`imagem-previa ${imagem ? "com-imagem" : ""}`}
        onClick={() => arquivo.current?.click()}
        aria-label={imagem ? "Trocar a imagem" : "Escolher uma imagem"}
        disabled={lendo}
      >
        {imagem ? (
          <img src={imagem} alt="" />
        ) : (
          <span>
            {lendo ? <LoaderCircle className="girar" size={22} /> : <ImagePlus size={22} />}
            Escolher uma imagem
          </span>
        )}
      </button>
      <div className="linha-botoes">
        {imagem && (
          <button
            type="button"
            className="botao contorno pequeno"
            disabled={lendo}
            onClick={() => arquivo.current?.click()}
          >
            {lendo ? <LoaderCircle className="girar" size={16} /> : <ImagePlus size={16} />} Trocar imagem
          </button>
        )}
        {imagem && (
          <button type="button" className="botao fantasma pequeno" onClick={() => aoMudar(null)}>
            <Trash2 size={16} /> Tirar imagem
          </button>
        )}
      </div>
      <input
        ref={arquivo}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setLendo(true);
          void comprimirImagem(f, OPCOES_IMAGEM_CATEGORIA)
            .then(aoMudar)
            .catch(() => avisar({ texto: "Não consegui usar essa imagem. Tente outra.", tipo: "erro" }))
            .finally(() => setLendo(false));
        }}
      />
    </div>
  );
}

/** A imagem da categoria (some se não tiver). */
export function ImagemCategoria({ id, className = "" }: { id: string | null | undefined; className?: string }) {
  const src = useImagemCategoria(id);
  if (!src) return null;
  return (
    <span className={`imagem-categoria ${className}`}>
      <img src={src} alt="" draggable={false} />
    </span>
  );
}
