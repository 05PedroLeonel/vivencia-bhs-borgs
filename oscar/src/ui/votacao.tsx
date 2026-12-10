// Votação no celular: a pessoa escolhe, toca em "Enviar" e confirma. Antes de enviar, nada é gravado (tocar
// duas vezes não apaga nada); depois de enviado, o voto não muda e o celular mostra "Voto recebido" quando o
// aparelho do organizador avisa que chegou. Usada pelo participante e pelo organizador que também concorre.
import { Check, CheckCheck, LoaderCircle, Search, Send } from "lucide-react";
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

/** Sem o aviso de recebido, o celular manda o voto de novo a cada tantos segundos (algumas vezes). */
const REENVIO_MS = 6000;
const REENVIOS = 4;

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
  // O que já foi enviado nesta rodada (continua valendo se a página recarregar).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const enviado = useMemo(() => Acoes.meuVoto(m), [m, v, e.rodada]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recebido = useMemo(() => Acoes.votoRecebido(m), [m, v, e.rodada]);
  const [escolha, setEscolha] = useState<string[]>([]);
  const [confirmando, setConfirmando] = useState(false);
  const [demorando, setDemorando] = useState(false);
  const [busca, setBusca] = useState("");
  const rodada = useRef(e.rodada);

  // Rodada nova: começa do zero.
  useEffect(() => {
    if (rodada.current === e.rodada) return;
    rodada.current = e.rodada;
    setEscolha([]);
    setConfirmando(false);
    setDemorando(false);
    setBusca("");
  }, [e.rodada]);

  const jaEnviou = enviado.length > 0;
  const tempoAcabou = restante === 0;

  // Enviado e ainda sem o aviso de recebido: manda de novo algumas vezes.
  const chaveEnvio = jaEnviou && !recebido ? `${e.rodada}|${enviado.join(",")}` : "";
  useEffect(() => {
    setDemorando(false);
    if (!chaveEnvio) return;
    let vezes = 0;
    const t = setInterval(() => {
      vezes++;
      setDemorando(true);
      if (vezes <= REENVIOS) Acoes.reenviarVoto(m);
      else clearInterval(t);
    }, REENVIO_MS);
    return () => clearInterval(t);
  }, [m, chaveEnvio]);

  const tocarEm = (id: string) => {
    if (jaEnviou) return;
    vibrar(12);
    setConfirmando(false);
    if (max === 1) {
      tocar("toque");
      setEscolha([id]);
      return;
    }
    if (escolha.includes(id)) {
      tocar("toque");
      setEscolha(escolha.filter((x) => x !== id));
      return;
    }
    if (escolha.length >= max) {
      tocar("erro");
      avisar({ texto: `Você já escolheu ${max}. Toque em alguém escolhido para tirar.`, tipo: "info", duracao: 2600 });
      return;
    }
    tocar("toque");
    setEscolha([...escolha, id]);
  };

  const confirmar = () => {
    setConfirmando(false);
    if (!Acoes.votar(m, escolha)) {
      avisar({ texto: "Esta rodada já fechou.", tipo: "erro" });
      return;
    }
    tocar("ok");
    vibrar(30);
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

  const marcados = jaEnviou ? enviado : escolha;
  const nomes = (ids: string[]) =>
    (ids.map((id) => mapa.get(id)?.nome).filter(Boolean) as string[]).join(", ") || "—";
  // Só trava depois de enviar: o relógio deste aparelho pode estar adiantado; quem fecha a rodada é o organizador.
  const travado = jaEnviou;

  return (
    <section
      className={`votacao ${compacta ? "compacta" : ""} ${jaEnviou ? "enviada" : ""}`}
      aria-label={indicacao ? "Indicação" : "Votação"}
    >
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

      {opcoes.length > 12 && !jaEnviou && (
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
              sel={marcados.includes(id)}
              travado={travado}
              tamanho={opcoes.length <= 4 ? 112 : 84}
              aoTocar={aoTocar}
            />
          ))}
          {filtradas.length === 0 && <li className="dica">Ninguém com esse nome.</li>}
        </ul>
      )}

      {opcoes.length > 0 && (
        <footer className="votacao-rodape" aria-live="polite">
          {jaEnviou ? (
            <>
              <span className={recebido ? "voto-recebido" : ""}>
                {recebido ? <CheckCheck size={18} /> : <LoaderCircle className="girar" size={16} />}
                {recebido ? (indicacao ? "Indicação recebida" : "Voto recebido") : "Enviando"}:{" "}
                <strong>{nomes(enviado)}</strong>
              </span>
              <small>
                {recebido
                  ? "Pronto! O resultado aparece quando o telão revelar."
                  : demorando
                    ? "Ainda não chegou ao organizador. Confira a internet: o celular está mandando de novo."
                    : "Esperando o organizador confirmar que recebeu."}
              </small>
            </>
          ) : confirmando ? (
            <div className="votacao-confirmar">
              <p>
                {indicacao ? "Confirmar a indicação de" : "Confirmar o voto em"} <strong>{nomes(escolha)}</strong>?
                Depois de enviar, não dá para trocar.
              </p>
              <div className="votacao-botoes">
                <button className="botao fantasma" onClick={() => setConfirmando(false)}>
                  Voltar
                </button>
                <button className="botao primario" onClick={confirmar}>
                  <Check size={18} /> Confirmar
                </button>
              </div>
            </div>
          ) : escolha.length ? (
            <>
              <span>
                {indicacao ? "Sua escolha" : "Seu voto"}: <strong>{nomes(escolha)}</strong>
              </span>
              <button className="botao primario largo" onClick={() => setConfirmando(true)}>
                <Send size={18} /> {indicacao ? "Enviar indicação" : "Enviar voto"}
              </button>
              {tempoAcabou && <small>O tempo está acabando: envie agora.</small>}
            </>
          ) : (
            <>
              <span>
                {indicacao
                  ? max === 1
                    ? "Toque em quem você quer indicar."
                    : `Toque em até ${max} pessoas para indicar.`
                  : "Toque em quem você quer que ganhe."}
              </span>
              <small>
                {tempoAcabou ? "O tempo está acabando." : "Depois toque em Enviar e confirme. O voto é secreto."}
              </small>
            </>
          )}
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
  travado,
  tamanho,
  aoTocar,
}: {
  id: string;
  p: Participante;
  sel: boolean;
  travado: boolean;
  tamanho: number;
  aoTocar: (id: string) => void;
}) {
  return (
    <li>
      <button
        className={`voto ${sel ? "escolhido" : ""}`}
        aria-pressed={sel}
        disabled={travado}
        onClick={() => aoTocar(id)}
      >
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
