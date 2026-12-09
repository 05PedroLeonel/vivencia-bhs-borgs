// Prêmios já entregues: categoria, vencedor(es) com foto e a classificação com as porcentagens.
// No celular do participante, quem ficou no pódio tem o botão do card para o story.
import { Award } from "lucide-react";
import type { ReactNode } from "react";
import { lugarDe, type Resultado } from "../lib/oscar";
import { nomeLugar } from "../lib/revelacao";
import { BotaoCard } from "./botaoCard";
import { nomeDe, Porcentagens, Retrato } from "./cerimonia";
import { Vazio } from "./comum";
import { useCategorias, useMapaParticipantes, useResultados } from "./contexto";
import { ImagemCategoria } from "./imagemCategoria";

export function ListaPremios({
  ocultar,
  eu,
  todosCards,
  acoes,
  vazio = "Nenhum prêmio entregue ainda.",
}: {
  /** categoria que ainda não pode aparecer (revelação acontecendo agora) */
  ocultar?: string | null;
  /** id de quem está vendo: mostra o card só dos prêmios dele */
  eu?: string;
  /** mostra o botão de card para todos os vencedores (organizador) */
  todosCards?: boolean;
  acoes?: (r: Resultado) => ReactNode;
  vazio?: string;
}) {
  const cats = useCategorias();
  const res = useResultados();
  const mapa = useMapaParticipantes();
  const ordem = new Map(cats.map((c, i) => [c.id, i]));
  const lista = [...res.values()]
    .filter((r) => r.cat !== ocultar)
    .sort((a, b) => (ordem.get(a.cat) ?? 999) - (ordem.get(b.cat) ?? 999) || a.quando - b.quando);
  if (!lista.length) return <Vazio icone={<Award size={32} />} titulo={vazio} />;
  return (
    <ul className="premios">
      {lista.map((r) => {
        const cat = cats.find((c) => c.id === r.cat);
        const meu = !!eu && r.vencedores.includes(eu);
        const meuLugar = eu && !meu ? lugarDe(r, eu) : null;
        return (
          <li key={r.cat} className={`premio ${meu ? "meu" : ""}`}>
            <div className="premio-topo">
              {cat?.img ? <ImagemCategoria id={cat.id} className="miniatura" /> : null}
              <h3 className="premio-categoria">{cat?.titulo ?? "Categoria removida"}</h3>
            </div>
            {r.vencedores.length === 0 ? (
              <p className="dica">Ninguém votou nesta categoria.</p>
            ) : (
              <div className="premio-vencedores">
                {r.vencedores.map((id) => (
                  <div key={id} className="premio-vencedor">
                    <Retrato p={mapa.get(id)} nome={nomeDe(id, mapa, r)} tamanho={64} />
                    <div>
                      <strong>{nomeDe(id, mapa, r)}</strong>
                      {(todosCards || (meu && id === eu)) && <BotaoCard r={r} id={id} rotulo="Card para o story" />}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {eu && meuLugar !== null && (
              <div className="premio-meu-lugar">
                <span>Você ficou em {nomeLugar(meuLugar)}</span>
                {meuLugar <= 3 && <BotaoCard r={r} id={eu} rotulo="Card do meu lugar" />}
              </div>
            )}
            {r.indicados.length > 1 && r.total > 0 && (
              <details className="premio-detalhes">
                <summary>
                  Ver a classificação ({r.total} {r.total === 1 ? "pessoa votou" : "pessoas votaram"})
                </summary>
                <Porcentagens r={r} mapa={mapa} />
              </details>
            )}
            {acoes?.(r)}
          </li>
        );
      })}
    </ul>
  );
}
