// Identidade visual: o preto e o verde da BHS, com dois holofotes sobre o palco.
// Também o selo "Ao vivo" da conexão com os relays.
import { Wifi, WifiOff } from "lucide-react";
import { useMotor, useVersao } from "./contexto";

/** Fundo decorativo: dois feixes de luz vindos de cima (atrás do conteúdo, sem interação). */
export function Faixas({ compacto }: { compacto?: boolean }) {
  return (
    <div className={`holofotes ${compacto ? "compacto" : ""}`} aria-hidden="true">
      <span className="feixe esquerda" />
      <span className="feixe direita" />
    </div>
  );
}

export function Marca({ pequena }: { pequena?: boolean }) {
  return (
    <span className={`marca ${pequena ? "pequena" : ""}`} aria-label="Oscar da equipe">
      <span className="marca-ponto" aria-hidden="true" />
      oscar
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
        title={ok ? `Ao vivo (${conectados} de ${total} relays)` : "Conectando…"}
      />
    );
  return (
    <span className={`status-conexao ${ok ? "ok" : "off"}`} title={`${conectados} de ${total} relays conectados`}>
      {ok ? <Wifi size={14} /> : <WifiOff size={14} />}
      {ok ? "Ao vivo" : "Conectando…"}
    </span>
  );
}
