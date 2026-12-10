// "Zerar" no fim de cada página, só para quem organiza: apaga o que é daquela página, com confirmação.
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Confirmar, useAvisar } from "./comum";

export function ZerarPagina({
  rotulo,
  titulo,
  explica,
  feito,
  aoZerar,
}: {
  /** texto do botão, ex.: "Zerar a roleta" */
  rotulo: string;
  /** pergunta da confirmação, ex.: "Zerar a roleta?" */
  titulo: string;
  explica: string;
  /** aviso depois de zerar, ex.: "Roleta zerada." */
  feito: string;
  aoZerar: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const avisar = useAvisar();
  return (
    <section className="zerar-pagina">
      <button className="botao fantasma largo zerar-botao" onClick={() => setAberto(true)}>
        <RotateCcw size={18} /> {rotulo}
      </button>
      <Confirmar
        aberto={aberto}
        titulo={titulo}
        texto={<p>{explica}</p>}
        confirmar="Zerar"
        perigo
        aoConfirmar={() => {
          setAberto(false);
          aoZerar();
          avisar({ texto: feito, tipo: "ok" });
        }}
        aoCancelar={() => setAberto(false)}
      />
    </section>
  );
}
