// Senha de organizador com limite de tentativas (5 por minuto neste aparelho).
// Usada no "Sou organizador" de dentro da sala (tela de entrada, barra do membro e perfil),
// no "Sou organizador" da página inicial e no "Criar sala".
// O estado fica no hook (no componente de fora), porque o modal se remonta quando treme.
import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import * as A from "../lib/armazenamento";
import { tocar, vibrar } from "./efeitos";

const MAX_TENTATIVAS = 5;
const JANELA = 60_000;

/** "pessoal" = é uma senha pessoal de organizador, mas aqui vale outra (a senha de organizador da sala). */
export type ResultadoSenha = "ok" | "senha" | "sem-config" | "geral" | "pessoal";

function tentativasRecentes(): number[] {
  return (A.ler<number[]>("tentativas") ?? []).filter((t) => typeof t === "number" && t > Date.now() - JANELA);
}

export interface EstadoSenha {
  senha: string;
  setSenha: (s: string) => void;
  erro: string;
  carregando: boolean;
  espera: number;
  tremer: number;
  enviar: () => Promise<void>;
  limpar: () => void;
}

export function useSenhaLider({
  conferir,
  aoAcertar,
  semConfig = "A equipe ainda está carregando. Confira a internet e tente de novo em alguns segundos.",
  geral = "Essa é a senha geral de organizador: ela só cria salas temporárias (em Criar sala, na página inicial). Para abrir este painel, use a sua senha pessoal.",
  pessoal = "Essa é a sua senha pessoal de organizador, mas aqui ela não serve. Use a senha de organizador desta sala.",
}: {
  conferir: (senha: string) => Promise<ResultadoSenha>;
  aoAcertar?: (senha: string) => void;
  semConfig?: string;
  /** mensagem quando a senha é a geral e ela não serve para esta ação */
  geral?: string;
  /** mensagem quando a senha é pessoal de organizador, mas aqui vale a senha de organizador da sala */
  pessoal?: string;
}): EstadoSenha {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [espera, setEspera] = useState(0);
  const [tremer, setTremer] = useState(0);

  useEffect(() => {
    if (!espera) return;
    const i = setInterval(() => {
      const lista = tentativasRecentes();
      const resta = lista.length >= MAX_TENTATIVAS ? Math.ceil((lista[0] + JANELA - Date.now()) / 1000) : 0;
      setEspera(Math.max(0, resta));
      if (resta <= 0) setErro("");
    }, 1000);
    return () => clearInterval(i);
  }, [espera]);

  const limpar = useCallback(() => {
    setSenha("");
    setErro("");
  }, []);

  const enviar = async () => {
    const lista = tentativasRecentes();
    if (lista.length >= MAX_TENTATIVAS) {
      setEspera(Math.ceil((lista[0] + JANELA - Date.now()) / 1000));
      setErro("Muitas tentativas. Espere um minutinho e tente de novo.");
      setTremer((x) => x + 1);
      return;
    }
    setCarregando(true);
    setErro("");
    let r: ResultadoSenha;
    try {
      r = await conferir(senha);
    } catch {
      r = "sem-config";
    }
    setCarregando(false);
    if (r === "ok") {
      tocar("ok");
      A.apagar("tentativas");
      aoAcertar?.(senha);
      return;
    }
    if (r === "sem-config") {
      setErro(semConfig);
      return;
    }
    // Senha certa, mas de outro tipo: explica qual usar (não conta como tentativa errada).
    if (r === "geral" || r === "pessoal") {
      setErro(r === "geral" ? geral : pessoal);
      setSenha("");
      return;
    }
    const novas = [...lista, Date.now()];
    A.gravar("tentativas", novas);
    setTremer((x) => x + 1);
    tocar("erro");
    vibrar([60, 40, 60]);
    const restantes = MAX_TENTATIVAS - novas.length;
    if (restantes <= 0) {
      setEspera(60);
      setErro("Senha não confere. Muitas tentativas: espere um minuto para tentar de novo.");
    } else
      setErro(`Essa senha não confere (${restantes} ${restantes === 1 ? "tentativa" : "tentativas"} neste minuto).`);
    setSenha("");
  };

  return { senha, setSenha, erro, carregando, espera, tremer, enviar, limpar };
}

export function CamposSenhaLider({
  s,
  botao,
  rotulo = "Senha",
  textoConferindo = "Abrindo…",
  bloqueado = false,
  avisoBloqueado,
  foco = true,
}: {
  s: EstadoSenha;
  botao: ReactNode;
  rotulo?: string;
  textoConferindo?: string;
  bloqueado?: boolean;
  avisoBloqueado?: string;
  /** foca o campo ao aparecer (nos modais; não no meio de uma página) */
  foco?: boolean;
}) {
  return (
    <form
      className="form-senha"
      onSubmit={(e) => {
        e.preventDefault();
        if (s.senha && !s.carregando && !s.espera && !bloqueado) void s.enviar();
      }}
    >
      <label className="campo">
        <span>{rotulo}</span>
        <input
          type="password"
          value={s.senha}
          onChange={(e) => s.setSenha(e.target.value)}
          autoComplete="current-password"
          autoCapitalize="none"
          autoFocus={foco}
          disabled={s.carregando || s.espera > 0}
        />
      </label>
      {s.erro && (
        <p className="erro" role="alert">
          {s.erro}
          {s.espera > 0 && ` (${s.espera}s)`}
        </p>
      )}
      {bloqueado && avisoBloqueado && <p className="dica">{avisoBloqueado}</p>}
      <button className="botao primario largo" disabled={!s.senha || s.carregando || s.espera > 0 || bloqueado}>
        {s.carregando ? (
          <>
            <LoaderCircle className="girar" size={20} /> {textoConferindo}
          </>
        ) : (
          botao
        )}
      </button>
    </form>
  );
}
