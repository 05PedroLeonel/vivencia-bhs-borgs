// Identidade: preto, branco e o verde da BHS. A marca é o nome escrito, com um ponto verde.
import { Wifi, WifiOff } from "lucide-react";
import { useMotor, useVersao } from "./contexto";

export function Marca({ pequena }: { pequena?: boolean }) {
  return (
    <span className={`marca ${pequena ? "pequena" : ""}`} aria-label="Vivência BHS Borgs">
      <span className="marca-ponto" aria-hidden="true" />
      <span className="marca-nome">vivência</span>
      <span className="marca-equipe">BHS Borgs</span>
    </span>
  );
}

export function StatusConexao({ compacto }: { compacto?: boolean }) {
  const m = useMotor();
  useVersao();
  const { conectados, total } = m.conexao;
  const ok = conectados > 0;
  if (compacto)
    return (
      <span
        className={`status-conexao compacto ${ok ? "ok" : "off"}`}
        role="img"
        aria-label={ok ? "Ao vivo" : "Conectando"}
        title={ok ? `Ao vivo (${conectados} de ${total} servidores)` : "Conectando…"}
      />
    );
  return (
    <span className={`status-conexao ${ok ? "ok" : "off"}`} title={`${conectados} de ${total} servidores conectados`}>
      {ok ? <Wifi size={14} /> : <WifiOff size={14} />}
      {ok ? "Ao vivo" : "Conectando…"}
    </span>
  );
}
