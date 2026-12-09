// Votação no celular: quantos nomes a rodada deixar (a final é sempre 1). Cada toque já salva; dá para
// trocar até o organizador fechar a rodada. Usada pelo participante e pelo organizador que também concorre.
import { Check, LoaderCircle, Search } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Participante } from "../lib/visao";
import * as Acoes from "../lib/acoes";
import { maxEscolhas } from "../lib/oscar";
import { AnelTempo, Retrato, useRestante } from "./cerimonia";
import { useAvisar } from "./comum";
import { useAjustes, useCategorias, useEstado, useMapaParticipantes, useMotor, useVersaoDocs } from "./contexto";
import { tocar, vibrar } from "./efeitos";
import { ImagemCategoria } from "./imagemCategoria";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Votacao({ compacta }: { compacta?: boolean }) {
  const m = useMotor();
  const v = useVersaoDocs();
  const avisar = useAvisar();
  const e = useEstado();
  const a = useAjustes();
  const cats = useCategorias();
  const mapa = useMapaParticipantes();
  const cat = cats.find((c) => c.id === e.cat);
  const max = maxEscolhas(e);
  const indicacao = e.fase === "indicacao";
  const duracao = e.seg ?? (indicacao ? a.segIndicacao : a.segVotacao);
  const restante = useRestante(e.fim, duracao);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const opcoes = useMemo(() => Acoes.opcoesDeVoto(m), [m, v, e.rodada]);
  const [escolha, setEscolha] = useState<string[]>(() => Acoes.meuVoto(m));
  const [estado, setEstado] = useState<"salvo" | "salvando" | "nada">(() =>
    Acoes.meuVoto(m).length ? "salvo" : "nada",
  );
  const [busca, setBusca] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rodada = useRef(e.rodada);

  // Rodada nova: começa do zero (ou do voto já salvo, se a página recarregou).
  useEffect(() => {
    if (rodada.current === e.rodada) return;
    rodada.current = e.rodada;
    const salvo = Acoes.meuVoto(m);
    setEscolha(salvo);
    setEstado(salvo.length ? "salvo" : "nada");
    setBusca("");
  }, [m, e.rodada]);

  // O voto salvo chegou depois (página recarregada): mostra ele.
  useEffect(() => {
    if (timer.current || escolha.length) return;
    const salvo = Acoes.meuVoto(m);
    if (salvo.length) {
      setEscolha(salvo);
      setEstado("salvo");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, v]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const salvar = (ids: string[]) => {
    setEscolha(ids);
    setEstado("salvando");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const ok = Acoes.votar(m, ids);
      setEstado(ok ? (ids.length ? "salvo" : "nada") : "nada");
      if (!ok) avisar({ texto: "Esta rodada já fechou.", tipo: "erro" });
    }, 250);
  };

  const tocarEm = (id: string) => {
    vibrar(12);
    if (escolha.includes(id)) {
      tocar("toque");
      salvar(escolha.filter((x) => x !== id));
      return;
    }
    if (max === 1) {
      tocar("ok");
      salvar([id]);
      return;
    }
    if (escolha.length >= max) {
      tocar("erro");
      avisar({ texto: `Você já escolheu ${max}. Toque em alguém escolhido para tirar.`, tipo: "info", duracao: 2600 });
      return;
    }
    tocar("ok");
    salvar([...escolha, id]);
  };

  // A grade não precisa redesenhar a cada segundo do relógio: cada pessoa só muda quando é escolhida.
  const tocarAtual = useRef(tocarEm);
  useEffect(() => {
    tocarAtual.current = tocarEm;
  });
  const aoTocar = useCallback((id: string) => tocarAtual.current(id), []);

  const filtradas = useMemo(() => {
    const q = semAcento(busca.trim());
    const lista = opcoes.map((id) => ({ id, p: mapa.get(id) })).filter((x) => x.p);
    lista.sort((x, y) => (x.p!.nome ?? "").localeCompare(y.p!.nome ?? "", "pt-BR"));
    return q ? lista.filter((x) => semAcento(x.p!.nome).includes(q)) : lista;
  }, [opcoes, mapa, busca]);

  const escolhidos = escolha.map((id) => mapa.get(id)?.nome).filter(Boolean) as string[];
  const tempoAcabou = restante === 0;

  return (
    <section className={`votacao ${compacta ? "compacta" : ""}`} aria-label={indicacao ? "Indicação" : "Votação"}>
      <header className="votacao-topo">
        {cat?.img ? <ImagemCategoria id={cat.id} className="votacao-imagem" /> : null}
        <div>
          <p className="votacao-etapa">
            {indicacao
              ? max === 1
                ? "Indique 1 pessoa"
                : `Indique até ${max} pessoas`
              : !opcoes.length
                ? "Votação aberta"
                : max === 1
                  ? "Vote em uma pessoa"
                  : `Vote em até ${max} pessoas`}
          </p>
          {cat && <h2 className="votacao-categoria">{cat.titulo}</h2>}
          {cat?.descricao && !compacta && <p className="votacao-descricao">{cat.descricao}</p>}
        </div>
        <AnelTempo restante={restante} duracao={duracao} tamanho={compacta ? 56 : 68} />
      </header>

      {opcoes.length > 12 && (
        <label className="votacao-busca">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Procurar pelo nome"
            aria-label="Procurar pelo nome"
          />
        </label>
      )}

      {opcoes.length === 0 ? (
        <p className="dica centro">
          {e.indicados.length === 1 && !indicacao
            ? "Só tem você concorrendo nesta categoria. É só esperar o resultado!"
            : "Nesta rodada não tem em quem você possa votar (ninguém vota em si mesmo)."}
        </p>
      ) : (
        <ul className={`grade-votos ${opcoes.length <= 4 ? "poucos" : ""}`}>
          {filtradas.map(({ id, p }) => (
            <ItemVoto
              key={id}
              id={id}
              p={p!}
              sel={escolha.includes(id)}
              tamanho={opcoes.length <= 4 ? 112 : 84}
              aoTocar={aoTocar}
            />
          ))}
          {filtradas.length === 0 && <li className="dica">Ninguém com esse nome.</li>}
        </ul>
      )}

      {opcoes.length > 0 && (
        <footer className="votacao-rodape" aria-live="polite">
          {estado === "salvando" ? (
            <span>
              <LoaderCircle className="girar" size={16} /> Salvando…
            </span>
          ) : escolhidos.length ? (
            <span>
              <Check size={16} /> {indicacao ? "Suas indicações" : "Seu voto"}: <strong>{escolhidos.join(", ")}</strong>
            </span>
          ) : (
            <span>{indicacao ? "Toque nas pessoas que você quer indicar." : "Toque em quem você quer que ganhe."}</span>
          )}
          <small>
            {tempoAcabou
              ? "O tempo acabou: a rodada já vai fechar."
              : "Dá para trocar até o tempo acabar. O voto é secreto."}
          </small>
        </footer>
      )}
    </section>
  );
}

/** Uma pessoa na grade de votação (só redesenha quando muda se está escolhida). */
const ItemVoto = memo(function ItemVoto({
  id,
  p,
  sel,
  tamanho,
  aoTocar,
}: {
  id: string;
  p: Participante;
  sel: boolean;
  tamanho: number;
  aoTocar: (id: string) => void;
}) {
  return (
    <li>
      <button className={`voto ${sel ? "escolhido" : ""}`} aria-pressed={sel} onClick={() => aoTocar(id)}>
        <Retrato p={p} tamanho={tamanho} selecionado={sel} />
        <span className="voto-nome">{p.nome}</span>
        {sel && (
          <span className="voto-check" aria-hidden="true">
            <Check size={16} strokeWidth={3} />
          </span>
        )}
      </button>
    </li>
  );
});
