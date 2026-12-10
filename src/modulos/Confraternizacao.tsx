// Votação da confraternização: quem organiza monta as opções e abre; cada um vota no celular
// (o voto fica num documento que só os organizadores leem); no fim, o resultado aparece para todos.
import { Check, Lock, MonitorPlay, Plus, Scale, Trash2, Vote } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Acoes from "../lib/acoes";
import { contarVotos, vencedores, votoDe, type OpcaoVoto, type Votacao } from "../lib/vivencia";
import { Cabecalho, Confirmar, estilo, primeiroNome, useAvisar, Vazio } from "../ui/comum";
import { ZerarPagina } from "../ui/zerar";
import { useEu, useMembros, useMotor, useOrganizador, usePalco, useVersaoDocs, useVotacao } from "../ui/contexto";
import { confete, tocar, vibrar } from "../ui/efeitos";

export function Confraternizacao({ voltar }: { voltar: () => void }) {
  const org = useOrganizador();
  const v = useVotacao();
  return (
    <div className="pagina">
      <Cabecalho titulo="Confraternização" sub={v.pergunta} voltar={voltar} />
      {org ? <OrganizarVotacao /> : <VotarMembro />}
      {org && (v.rodada || v.resultado) && <ZerarVotacao />}
    </div>
  );
}

function ZerarVotacao() {
  const m = useMotor();
  return (
    <ZerarPagina
      rotulo="Zerar a votação"
      titulo="Zerar a votação?"
      explica="Apaga os votos e o resultado. A pergunta e as opções continuam."
      feito="Votação zerada."
      aoZerar={() => Acoes.zerarVotacao(m)}
    />
  );
}

/** Contagem ao vivo (só funciona no aparelho de quem organiza, que lê os votos). */
export function useContagemAoVivo(v: Votacao) {
  const m = useMotor();
  const versao = useVersaoDocs();
  const membros = useMembros();
  return useMemo(() => {
    const votos = membros.map((x) => ({ x, o: votoDe(m.doc(m.t.priv(x.pid)), v.rodada) }));
    const { contagem, total } = contarVotos(
      votos.map((y) => y.o),
      v.opcoes,
    );
    return { contagem, total, faltam: votos.filter((y) => !y.o).map((y) => y.x) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, versao, membros, v]);
}

export function BarrasVoto({
  opcoes,
  contagem,
  total,
  destaque,
  grande,
  meu,
}: {
  opcoes: OpcaoVoto[];
  contagem: Record<string, number>;
  total: number;
  destaque?: string[];
  grande?: boolean;
  meu?: string | null;
}) {
  const max = Math.max(1, ...opcoes.map((o) => contagem[o.id] ?? 0));
  const ordem = [...opcoes].sort((a, b) => (contagem[b.id] ?? 0) - (contagem[a.id] ?? 0));
  return (
    <ul className={`barras voto ${grande ? "grande" : ""}`}>
      {ordem.map((o) => {
        const n = contagem[o.id] ?? 0;
        const ganhou = destaque?.includes(o.id);
        return (
          <li key={o.id} className={`${ganhou ? "certa" : ""} ${destaque?.length && !ganhou ? "apagada" : ""}`} style={estilo({ "--p": n / max })}>
            <span className="barra-letra">{ganhou ? <Check size={grande ? 28 : 16} strokeWidth={3} /> : null}</span>
            <span className="barra-texto">
              {o.nome}
              {meu === o.id && <small className="meu-voto">seu voto</small>}
            </span>
            <span className="barra-n">
              {n}
              <small>{total ? Math.round((n / total) * 100) : 0}%</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------ membro

function VotarMembro() {
  const m = useMotor();
  useVersaoDocs();
  const v = useVotacao();
  const eu = useEu();
  const avisar = useAvisar();
  const meu = eu ? votoDe(m.doc(m.t.priv(eu.pid)), v.rodada) : null;
  const ganhou = v.resultado && v.resultado.rodada === v.rodada ? vencedores(v.resultado.contagem) : [];
  const festejou = useRef<string | null>(null);
  useEffect(() => {
    if (v.estado === "fechada" && ganhou.length === 1 && v.resultado && festejou.current !== v.resultado.rodada) {
      festejou.current = v.resultado.rodada;
      tocar("conquista");
      confete({ quantidade: 80 });
    }
  }, [v.estado, v.resultado, ganhou.length]);

  if (!v.opcoes.length) return <Vazio titulo="Ainda não tem votação" texto="Quando quem organiza colocar as opções, elas aparecem aqui." />;

  if (v.estado === "fechada" && v.resultado) {
    const nomes = ganhou.map((id) => v.opcoes.find((o) => o.id === id)?.nome).filter(Boolean);
    return (
      <>
        <section className="cartao vencedor">
          <p className="sobretitulo">{nomes.length > 1 ? "Deu empate" : "Escolhido"}</p>
          <h2>{nomes.length ? nomes.join(" e ") : "Ninguém votou"}</h2>
          <p className="dica">
            {v.resultado.total} {v.resultado.total === 1 ? "voto" : "votos"}
          </p>
        </section>
        <BarrasVoto opcoes={v.opcoes} contagem={v.resultado.contagem} total={v.resultado.total} destaque={ganhou} meu={meu} />
      </>
    );
  }

  const aberta = v.estado === "aberta" && !!v.rodada;
  return (
    <>
      <p className="dica">{aberta ? "Toque na sua opção. Dá para trocar enquanto a votação estiver aberta." : "A votação ainda não abriu. Estas são as opções:"}</p>
      <div className="opcoes votacao" role="radiogroup" aria-label={v.pergunta}>
        {v.opcoes.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={meu === o.id}
            className={`opcao grande ${meu === o.id ? "escolhida" : ""}`}
            disabled={!aberta}
            onClick={() => {
              if (!v.rodada) return;
              Acoes.votar(m, v.rodada, o.id);
              tocar("ok");
              vibrar(20);
              avisar({ texto: `Voto em ${o.nome}.`, tipo: "ok" });
            }}
          >
            <span className="opcao-marca">{meu === o.id ? <Check size={18} strokeWidth={3} /> : null}</span>
            <span className="opcao-textos">
              <b>{o.nome}</b>
              {o.det && <small>{o.det}</small>}
            </span>
          </button>
        ))}
      </div>
      {aberta && meu && <p className="dica centro">Voto registrado. O resultado aparece quando a votação fechar.</p>}
    </>
  );
}

// ------------------------------------------------------------------ organizador

function OrganizarVotacao() {
  const m = useMotor();
  const avisar = useAvisar();
  const v = useVotacao();
  const palco = usePalco();
  const membros = useMembros();
  const ao = useContagemAoVivo(v);
  const [editar, setEditar] = useState(v.opcoes.length === 0);
  const [encerrar, setEncerrar] = useState(false);
  const noTelao = palco.m === "voto";
  const ganhou = v.estado === "fechada" && v.resultado ? vencedores(v.resultado.contagem) : [];

  if (editar) return <EditorOpcoes v={v} aoTerminar={() => setEditar(false)} />;

  return (
    <>
      <section className="cartao">
        <div className="secao-topo">
          <span className={`estado ${v.estado === "aberta" ? "aberto" : v.estado === "fechada" ? "ok" : ""}`}>
            {v.estado === "aberta" ? "Votação aberta" : v.estado === "fechada" ? "Votação encerrada" : "Ainda não abriu"}
          </span>
          <button className={`botao pequeno ${noTelao ? "contorno" : "primario"}`} disabled={noTelao} onClick={() => Acoes.mostrarNoTelao(m, "voto")}>
            <MonitorPlay size={16} /> {noTelao ? "No telão" : "Telão"}
          </button>
        </div>

        {v.estado === "fechada" && v.resultado ? (
          <BarrasVoto opcoes={v.opcoes} contagem={v.resultado.contagem} total={v.resultado.total} destaque={ganhou} />
        ) : (
          <>
            <BarrasVoto opcoes={v.opcoes} contagem={ao.contagem} total={ao.total} />
            {v.estado === "aberta" && (
              <p className="dica pequena">
                {ao.total} de {membros.length} votaram
                {ao.faltam.length > 0 && ao.faltam.length <= 15 ? ` · faltam: ${ao.faltam.map((x) => primeiroNome(x.nome)).join(", ")}` : ""}
              </p>
            )}
          </>
        )}

        <div className="controles">
          {v.estado === "aberta" ? (
            <button className="botao primario largo" onClick={() => setEncerrar(true)}>
              <Lock size={18} /> Encerrar e mostrar o resultado
            </button>
          ) : (
            <button
              className="botao primario largo"
              disabled={v.opcoes.length < 2}
              onClick={() => {
                Acoes.abrirVotacao(m, v.estado === "fechada" || !v.rodada);
                Acoes.mostrarNoTelao(m, "voto");
                tocar("nivel");
                avisar({ texto: "Votação aberta!", tipo: "ok" });
              }}
            >
              <Vote size={18} /> {v.estado === "fechada" ? "Votar de novo (zera os votos)" : "Abrir a votação"}
            </button>
          )}
          {ganhou.length > 1 && (
            <button
              className="botao contorno largo"
              onClick={() => {
                Acoes.salvarVotacao(
                  m,
                  v.pergunta,
                  v.opcoes.filter((o) => ganhou.includes(o.id)),
                );
                Acoes.abrirVotacao(m, true);
                Acoes.mostrarNoTelao(m, "voto");
                avisar({ texto: "Desempate aberto com as opções empatadas.", tipo: "ok" });
              }}
            >
              <Scale size={18} /> Desempatar (votar só entre os empatados)
            </button>
          )}
          <button className="botao fantasma pequeno" onClick={() => setEditar(true)}>
            Editar pergunta e opções
          </button>
        </div>
      </section>

      <Confirmar
        aberto={encerrar}
        titulo="Encerrar a votação?"
        texto={
          <p>
            {ao.total} de {membros.length} votaram. O resultado aparece para todo mundo.
          </p>
        }
        confirmar="Encerrar"
        aoConfirmar={() => {
          setEncerrar(false);
          Acoes.encerrarVotacao(m);
          tocar("conquista");
          confete({ quantidade: 110 });
        }}
        aoCancelar={() => setEncerrar(false)}
      />
    </>
  );
}

function EditorOpcoes({ v, aoTerminar }: { v: Votacao; aoTerminar: () => void }) {
  const m = useMotor();
  const avisar = useAvisar();
  const [pergunta, setPergunta] = useState(v.pergunta);
  const [opcoes, setOpcoes] = useState<Array<{ id?: string; nome: string; det: string }>>(
    v.opcoes.length ? v.opcoes : [
      { nome: "", det: "" },
      { nome: "", det: "" },
    ],
  );
  const validas = opcoes.filter((o) => o.nome.trim());
  return (
    <form
      className="cartao"
      onSubmit={(e) => {
        e.preventDefault();
        if (validas.length < 2) return avisar({ texto: "Coloque pelo menos 2 opções.", tipo: "erro" });
        Acoes.salvarVotacao(m, pergunta, validas);
        avisar({ texto: "Opções salvas.", tipo: "ok" });
        aoTerminar();
      }}
    >
      <label className="campo">
        <span>Pergunta</span>
        <input value={pergunta} onChange={(e) => setPergunta(e.target.value)} maxLength={120} />
      </label>
      {v.estado === "aberta" && <p className="dica pequena">A votação está aberta: tirar uma opção apaga os votos dela.</p>}
      <ol className="editor-voto">
        {opcoes.map((o, i) => (
          <li key={o.id ?? `n${i}`}>
            <input
              value={o.nome}
              maxLength={60}
              placeholder={`Opção ${i + 1} (ex.: churrascaria, sítio, restaurante)`}
              aria-label={`Opção ${i + 1}`}
              onChange={(e) => setOpcoes(opcoes.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))}
            />
            <input
              value={o.det}
              maxLength={120}
              placeholder="Detalhe (preço, distância…)"
              aria-label={`Detalhe da opção ${i + 1}`}
              onChange={(e) => setOpcoes(opcoes.map((x, j) => (j === i ? { ...x, det: e.target.value } : x)))}
            />
            {opcoes.length > 2 && (
              <button type="button" className="botao-icone" aria-label={`Tirar opção ${i + 1}`} onClick={() => setOpcoes(opcoes.filter((_, j) => j !== i))}>
                <Trash2 size={18} />
              </button>
            )}
          </li>
        ))}
      </ol>
      {opcoes.length < 12 && (
        <button type="button" className="botao fantasma pequeno" onClick={() => setOpcoes([...opcoes, { nome: "", det: "" }])}>
          <Plus size={16} /> Mais uma opção
        </button>
      )}
      <div className="linha-botoes">
        {v.opcoes.length > 0 && (
          <button type="button" className="botao fantasma" onClick={aoTerminar}>
            Cancelar
          </button>
        )}
        <button className="botao primario">
          <Check size={18} /> Salvar opções
        </button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ telão

export function TelaoVotacao({ organizador }: { organizador: boolean }) {
  const v = useVotacao();
  const ao = useContagemAoVivo(v);
  const membros = useMembros();
  const ganhou = v.estado === "fechada" && v.resultado ? vencedores(v.resultado.contagem) : [];
  useEffect(() => {
    if (ganhou.length) {
      tocar("conquista");
      confete({ quantidade: 160 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ganhou.join(",")]);
  if (!v.opcoes.length)
    return (
      <div className="telao-cena">
        <p className="telao-sobre">Confraternização</p>
        <h1 className="telao-titulo">{v.pergunta}</h1>
      </div>
    );
  if (v.estado === "fechada" && v.resultado) {
    const nomes = ganhou.map((id) => v.opcoes.find((o) => o.id === id)?.nome).filter(Boolean);
    return (
      <div className="telao-cena">
        <p className="telao-sobre">{v.pergunta}</p>
        <h1 className="telao-titulo vencedor">{nomes.length > 1 ? `Empate: ${nomes.join(" e ")}` : (nomes[0] ?? "Ninguém votou")}</h1>
        <BarrasVoto opcoes={v.opcoes} contagem={v.resultado.contagem} total={v.resultado.total} destaque={ganhou} grande />
      </div>
    );
  }
  return (
    <div className="telao-cena">
      <p className="telao-sobre">Confraternização</p>
      <h1 className="telao-titulo">{v.pergunta}</h1>
      {organizador ? (
        <BarrasVoto opcoes={v.opcoes} contagem={ao.contagem} total={ao.total} grande />
      ) : (
        <ul className="telao-opcoes">
          {v.opcoes.map((o) => (
            <li key={o.id}>{o.nome}</li>
          ))}
        </ul>
      )}
      <p className="telao-texto">
        {v.estado === "aberta"
          ? organizador
            ? `${ao.total} de ${membros.length} já votaram. Vote pelo celular!`
            : "Vote pelo celular!"
          : "A votação vai abrir já, já."}
      </p>
    </div>
  );
}
