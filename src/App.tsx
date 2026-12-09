// Inicialização: abre a equipe pelo link (#c=...) ou a equipe padrão. Com "&telao=1" no link,
// abre só o telão (para o computador ligado no projetor ou na chamada).
import { LoaderCircle } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import * as A from "./lib/armazenamento";
import { abrirToken, tokenDoEndereco } from "./lib/celula";
import { Motor } from "./lib/motor";
import { Entrada } from "./telas/Entrada";
import { Shell } from "./telas/Shell";
import { Telao } from "./telas/Telao";
import { ProvedorAvisos } from "./ui/comum";
import { ProvedorMotor, useMotor, useVersao } from "./ui/contexto";
import { Marca } from "./ui/marca";
import { celulaPadrao, relays } from "./ui/navegacao";

const TELAO = /[#&]telao=1(&|$)/.test(window.location.hash);

type Estado = { fase: "carregando" } | { fase: "erro"; msg: string } | { fase: "pronto"; motor: Motor };

export function App() {
  const [estado, setEstado] = useState<Estado>({ fase: "carregando" });

  useEffect(() => {
    let cancelado = false;
    let motor: Motor | null = null;
    void (async () => {
      const token = tokenDoEndereco(window.location.hash) ?? A.ler<string>("celula") ?? celulaPadrao()?.token ?? null;
      if (!token) {
        setEstado({ fase: "erro", msg: "Este site ainda não tem uma equipe configurada." });
        return;
      }
      try {
        const celula = await abrirToken(token);
        if (!TELAO) A.gravar("celula", celula.token);
        motor = await Motor.abrir(celula, relays());
        if (cancelado) {
          motor.fechar();
          return;
        }
        motor.conectar();
        void motor.buscarGenese(document.baseURI);
        setEstado({ fase: "pronto", motor });
      } catch {
        setEstado({ fase: "erro", msg: "Esse link não é válido. Peça o link de novo para quem organiza." });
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
    corpo = <ProvedorMotor value={estado.motor}>{TELAO ? <Telao /> : <Raiz />}</ProvedorMotor>;
  else if (estado.fase === "erro")
    corpo = (
      <div className="tela-centro">
        <Marca />
        <p className="erro">{estado.msg}</p>
      </div>
    );
  else
    corpo = (
      <div className="tela-centro">
        <LoaderCircle className="girar" size={36} />
      </div>
    );

  return <ProvedorAvisos>{corpo}</ProvedorAvisos>;
}

function Raiz() {
  const m = useMotor();
  useVersao();
  if (m.papel === "lider" && m.lider) return <Shell />;
  if (m.papel === "jogador" && m.eu) return <Shell />;
  return <Entrada />;
}
