// Resultados: prêmios já entregues, com os votos, o card de cada vencedor, mostrar de novo no telão
// e refazer uma categoria.
import { Eye, RotateCcw } from "lucide-react";
import { useState } from "react";
import * as Acoes from "../lib/acoes";
import { rodadaAberta } from "../lib/oscar";
import { Confirmar, useAvisar } from "../ui/comum";
import { useCategorias, useEstado, useMotor, usePendentes, useResultados } from "../ui/contexto";
import { ListaPremios } from "../ui/mural";

export function Resultados() {
  const m = useMotor();
  const cats = useCategorias();
  const res = useResultados();
  const pend = usePendentes();
  const e = useEstado();
  const avisar = useAvisar();
  const [refazer, setRefazer] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState<string | null>(null);
  const titulo = (id: string | null) => cats.find((c) => c.id === id)?.titulo ?? "";
  const aguardando = [...pend.keys()].filter((id) => !res.has(id)).length;

  return (
    <div className="resultados">
      <div className="topo-aba">
        <div>
          <h2 className="titulo-aba">Resultados</h2>
          <p className="dica">
            {res.size} de {cats.length} {cats.length === 1 ? "categoria entregue" : "categorias entregues"}.
            {aguardando > 0 &&
              ` ${aguardando} ${aguardando === 1 ? "votação contada espera" : "votações contadas esperam"} a revelação.`}
          </p>
        </div>
      </div>
      <ListaPremios
        todosCards
        vazio="Os vencedores aparecem aqui assim que o telão revelar."
        acoes={(r) => (
          <div className="linha-botoes">
            <button
              className="botao fantasma pequeno"
              onClick={() =>
                rodadaAberta(e)
                  ? setMostrar(r.cat)
                  : (Acoes.mostrarResultado(m, r.cat), avisar({ texto: "No telão.", tipo: "ok" }))
              }
            >
              <Eye size={16} /> Mostrar no telão
            </button>
            <button className="botao fantasma pequeno perigo-texto" onClick={() => setRefazer(r.cat)}>
              <RotateCcw size={16} /> Refazer
            </button>
          </div>
        )}
      />
      <Confirmar
        aberto={!!refazer}
        titulo="Refazer esta categoria?"
        texto={
          <p>
            O vencedor de <strong>{titulo(refazer)}</strong> some do mural e a categoria volta para a fila da cerimônia.
          </p>
        }
        confirmar="Refazer"
        perigo
        aoConfirmar={() => {
          if (refazer) Acoes.refazerCategoria(m, refazer);
          setRefazer(null);
        }}
        aoCancelar={() => setRefazer(null)}
      />
      <Confirmar
        aberto={!!mostrar}
        titulo="Fechar a rodada aberta?"
        texto={<p>Tem uma rodada aberta agora. Ela vai ser cancelada para o telão mostrar este resultado.</p>}
        confirmar="Mostrar no telão"
        aoConfirmar={() => {
          if (mostrar) Acoes.mostrarResultado(m, mostrar);
          setMostrar(null);
        }}
        aoCancelar={() => setMostrar(null)}
      />
    </div>
  );
}
