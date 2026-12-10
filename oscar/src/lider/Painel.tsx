// Painel do organizador: ao vivo (controle da cerimônia), categorias, participantes, resultados e ajustes.
import { Award, LayoutList, LogOut, Radio, Settings, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as A from "../lib/armazenamento";
import * as Acoes from "../lib/acoes";
import { rodadaAberta } from "../lib/oscar";
import { Confirmar, useAvisar } from "../ui/comum";
import { useEstado, useMotor, useParticipantes, useSala, useVersao, useVersaoDocs } from "../ui/contexto";
import { tocar, vibrar } from "../ui/efeitos";
import { Marca, StatusConexao } from "../ui/marca";
import { Ajustes } from "./Ajustes";
import { AoVivo } from "./AoVivo";
import { Categorias } from "./Categorias";
import { Participantes } from "./Participantes";
import { Resultados } from "./Resultados";

export type Aba = "vivo" | "categorias" | "participantes" | "resultados" | "ajustes";

const ABAS: Array<{ id: Aba; rotulo: string; icone: ReactNode }> = [
  { id: "vivo", rotulo: "Ao vivo", icone: <Radio size={18} /> },
  { id: "categorias", rotulo: "Categorias", icone: <LayoutList size={18} /> },
  { id: "participantes", rotulo: "Pessoas", icone: <Users size={18} /> },
  { id: "resultados", rotulo: "Resultados", icone: <Award size={18} /> },
  { id: "ajustes", rotulo: "Ajustes", icone: <Settings size={18} /> },
];

/**
 * O aparelho que abriu a rodada publica quantas pessoas já votaram (só o número) e fecha a rodada
 * quando o tempo acaba ou quando todo mundo votou. Os outros aparelhos de organizador fecham se ele sumir.
 */
function useConduzirRodada() {
  const m = useMotor();
  const v = useVersaoDocs();
  const e = useEstado();
  const aberta = rodadaAberta(e);
  const meu = aberta && e.por === m.dispositivo;
  const rodada = e.rodada;

  useEffect(() => {
    if (!meu) return;
    const t = setTimeout(() => {
      Acoes.publicarVotantes(m);
      Acoes.confirmarRecebidos(m);
    }, 600);
    return () => clearTimeout(t);
  }, [m, v, meu]);

  // Todo mundo já votou: fecha 2 segundos depois.
  useEffect(() => {
    if (!meu || !rodada) return;
    const total = Acoes.totalVotantes(m);
    if (!total || Acoes.votantesAgora(m) < total) return;
    const t = setTimeout(() => Acoes.encerrarRodada(m, rodada), 2000);
    return () => clearTimeout(t);
  }, [m, v, meu, rodada]);

  useEffect(() => {
    if (!aberta || !e.fim || !rodada) return;
    // Folga depois do fim: quem confirmou no último segundo ainda chega.
    const limite = e.fim + (meu ? 2500 : 8000);
    const t = setInterval(() => {
      if (Date.now() < limite) return;
      clearInterval(t);
      Acoes.encerrarRodada(m, rodada);
    }, 400);
    return () => clearInterval(t);
  }, [m, aberta, meu, e.fim, rodada]);
}

export function Painel() {
  const m = useMotor();
  useVersao();
  const pessoas = useParticipantes();
  const { nome: nomeCelula, detalhe } = useSala();
  const avisar = useAvisar();
  const salva = A.ler<Aba>("abaLider");
  const [aba, setAba] = useState<Aba>(ABAS.some((a) => a.id === salva) ? (salva as Aba) : "vivo");
  const [sair, setSair] = useState(false);
  const membros = pessoas.filter((p) => !p.extra);
  const online = membros.filter((x) => m.estaOnline(x.id)).length;
  const avisados = useRef(new Set<string>());
  useConduzirRodada();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Avisa quando alguém chega à passarela (só quem acabou de entrar).
  useEffect(
    () =>
      m.aoEvento((e) => {
        if (e.tipo === "erro") avisar({ texto: e.mensagem, tipo: "erro" });
        if (e.tipo !== "doc" || !e.remoto || !e.c.pid || e.c.tipo !== "perfil" || !e.novas.includes("p")) return;
        const p = m.perfilBase(e.c.pid);
        if (!p || p.criadoEm < Date.now() - 120_000 || avisados.current.has(e.c.pid)) return;
        avisados.current.add(e.c.pid);
        tocar("toque");
        vibrar(30);
        avisar({ texto: `${p.nome} chegou à passarela.`, tipo: "ok" });
      }),
    [m, avisar],
  );

  const trocarAba = (a: Aba) => {
    tocar("toque");
    A.gravar("abaLider", a);
    setAba(a);
    window.scrollTo({ top: 0 });
  };

  let corpo: ReactNode;
  if (aba === "vivo") corpo = <AoVivo irPara={trocarAba} />;
  else if (aba === "categorias") corpo = <Categorias />;
  else if (aba === "participantes") corpo = <Participantes />;
  else if (aba === "resultados") corpo = <Resultados />;
  else corpo = <Ajustes pedirSaida={() => setSair(true)} />;

  return (
    <div className="painel">
      <header className="painel-topo">
        <Marca pequena />
        <div className="painel-marca">
          <strong>{nomeCelula}</strong>
          <span>
            {pessoas.length} {pessoas.length === 1 ? "pessoa" : "pessoas"}, {online} online
            {detalhe ? `, ${detalhe}` : ""}
          </span>
        </div>
        <StatusConexao />
        <button className="botao fantasma pequeno" onClick={() => setSair(true)} aria-label="Sair do modo organizador">
          <LogOut size={16} /> <span className="some-celular">Sair</span>
        </button>
      </header>
      <nav className="abas" role="tablist" aria-label="Abas do painel">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            className={aba === a.id ? "ativa" : ""}
            onClick={() => trocarAba(a.id)}
          >
            {a.icone}
            <span>{a.rotulo}</span>
          </button>
        ))}
      </nav>
      <main className="painel-corpo">{corpo}</main>
      <Confirmar
        aberto={sair}
        titulo="Sair do modo organizador?"
        texto={
          <p>
            Este aparelho deixa de ter acesso ao painel
            {m.eu ? " e volta para a tela de participante" : ""}. Para entrar de novo, toque em{" "}
            <strong>Sou organizador</strong> e digite uma senha de organizador.
          </p>
        }
        confirmar="Sair"
        aoConfirmar={() => {
          setSair(false);
          A.apagar("abaLider");
          void m.sairDoModoLider();
        }}
        aoCancelar={() => setSair(false)}
      />
    </div>
  );
}
