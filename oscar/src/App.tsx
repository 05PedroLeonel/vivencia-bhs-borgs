// Inicialização: abre a sala (equipe) pelo link ou pela última sala lembrada neste celular,
// ou mostra o início para entrar numa sala fechada (nome + senha) ou criar uma.
// Com "&telao=1" no link, abre só o telão (para o projetor): assiste e não grava nada no navegador.
import { celulaPadrao, irParaInicio, relays } from "./ui/navegacao";
import { Hourglass, LoaderCircle } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import * as A from "./lib/armazenamento";
import { abrirToken, tokenDoEndereco } from "./lib/celula";
import { Motor } from "./lib/motor";
import { detalheDaSala, esquecerSala, lembrarSala } from "./lib/sala";
import { Painel } from "./lider/Painel";
import { Entrada, Titulo } from "./telas/Entrada";
import { Inicio } from "./telas/Inicio";
import { Jogo } from "./telas/Jogo";
import { Telao } from "./telas/Telao";
import { ProvedorAvisos } from "./ui/comum";
import { ProvedorMotor, useMotor, useNomeCelula, useVersao } from "./ui/contexto";
import { Faixas, Marca } from "./ui/marca";
import { AvisoVersao } from "./ui/versao";

const TELAO = /[#&]telao=1(&|$)/.test(window.location.hash);

type Estado =
  { fase: "carregando" } | { fase: "inicio" } | { fase: "erro"; msg: string } | { fase: "pronto"; motor: Motor };

export function App() {
  const [estado, setEstado] = useState<Estado>({ fase: "carregando" });

  useEffect(() => {
    let cancelado = false;
    let motor: Motor | null = null;
    void (async () => {
      const token =
        tokenDoEndereco(window.location.hash) ?? (TELAO ? null : A.ler<string>("celula")) ?? celulaPadrao()?.token ?? null;
      if (!token) {
        setEstado({ fase: "inicio" });
        return;
      }
      try {
        const celula = await abrirToken(token);
        if (!TELAO) A.gravar("celula", celula.token);
        if (!tokenDoEndereco(window.location.hash))
          history.replaceState(
            history.state,
            "",
            `${window.location.pathname}${window.location.search}#c=${celula.token}`,
          );
        motor = await Motor.abrir(celula, relays(), { espectador: TELAO });
        if (cancelado) {
          motor.fechar();
          return;
        }
        motor.conectar();
        void motor.buscarGenese(document.baseURI);
        setEstado({ fase: "pronto", motor });
      } catch {
        setEstado({ fase: "erro", msg: "Esse link de sala não é válido. Peça o link de novo ao seu organizador." });
      }
    })();
    return () => {
      cancelado = true;
      motor?.fechar();
    };
  }, []);

  useEffect(() => {
    const aoMudarHash = () => {
      const t = tokenDoEndereco(window.location.hash);
      const telao = /[#&]telao=1(&|$)/.test(window.location.hash);
      if ((t && t !== A.ler<string>("celula") && !telao) || telao !== TELAO) window.location.reload();
    };
    window.addEventListener("hashchange", aoMudarHash);
    return () => window.removeEventListener("hashchange", aoMudarHash);
  }, []);

  let corpo: ReactNode;
  if (estado.fase === "pronto")
    corpo = (
      <ProvedorMotor value={estado.motor}>
        <Raiz />
      </ProvedorMotor>
    );
  else if (estado.fase === "inicio") corpo = <Inicio aoCriar={(motor) => setEstado({ fase: "pronto", motor })} />;
  else if (estado.fase === "erro")
    corpo = (
      <div className="entrada">
        <Faixas />
        <header className="entrada-topo">
          <Marca />
        </header>
        <main className="entrada-conteudo">
          <Titulo />
          <div className="cartao entrada-cartao">
            <p className="erro">{estado.msg}</p>
            <button className="botao contorno largo" onClick={irParaInicio}>
              Ir para o início
            </button>
          </div>
        </main>
      </div>
    );
  else
    corpo = (
      <div className="carregando-tela">
        <LoaderCircle className="girar" size={36} />
      </div>
    );

  return <ProvedorAvisos>{corpo}</ProvedorAvisos>;
}

function Raiz() {
  return (
    <>
      {TELAO ? <Telao /> : <RaizSala />}
      <AvisoVersao />
    </>
  );
}

function RaizSala() {
  const m = useMotor();
  useVersao();
  const nome = useNomeCelula();
  const sala = m.sala();
  const pronta = m.temConfiguracao();
  const detalhe = detalheDaSala(sala ?? {});

  const expiraEm = m.expiraEm();
  const vencida = m.expirada();

  // Guarda a sala na lista deste celular (só no modo "lembrar neste celular").
  useEffect(() => {
    if (pronta && !vencida)
      lembrarSala({
        id: m.celula.id,
        token: m.celula.token,
        nome: sala?.celula || nome,
        detalhe,
        ...(expiraEm ? { expiraEm } : {}),
      });
  }, [m, pronta, nome, sala?.celula, detalhe, expiraEm, vencida]);

  if (vencida) return <SalaVencida />;
  if (m.papel === "lider" && m.lider) return <Painel />;
  if (m.papel === "jogador" && m.eu) return <Jogo />;
  return <Entrada />;
}

/** Sala temporária que já venceu: some deste celular e dos relays. */
function SalaVencida() {
  const m = useMotor();
  useEffect(() => {
    esquecerSala(m.celula.id);
    const t = setTimeout(() => m.apagarDosRelays(), 2500);
    return () => clearTimeout(t);
  }, [m]);
  return (
    <div className="entrada">
      <Faixas />
      <header className="entrada-topo">
        <Marca />
      </header>
      <main className="entrada-conteudo">
        <Titulo />
        <div className="cartao entrada-cartao centro">
          <Hourglass size={36} />
          <h2>Esta sala era temporária e já venceu</h2>
          <p className="dica">Salas criadas com a senha geral duram 3 dias. Peça ao organizador para criar uma nova.</p>
          <button className="botao primario largo" onClick={irParaInicio}>
            Ir para o início
          </button>
        </div>
      </main>
    </div>
  );
}
