// Links da sala (participantes e telão) e o QR Code que aparece no telão e nos ajustes.
import qrcode from "qrcode-generator";
import { useMemo } from "react";

const LOCAL = ["localhost", "127.0.0.1"].includes(window.location.hostname);

function linkCom(hash: string): string {
  const u = new URL(window.location.href);
  u.hash = hash;
  // Em localhost os parâmetros de teste (relay local, perfil) continuam no link.
  if (!LOCAL) u.search = "";
  return u.toString();
}

/** Link para entrar na sala pelo celular. */
export const linkDaCelula = (token: string): string => linkCom(`c=${token}`);

/** Link do telão: abre a sala direto na tela do projetor (sem entrar como participante). */
export const linkDoTelao = (token: string): string => linkCom(`c=${token}&telao=1`);

export function QrCode({ texto, rotulo = "QR Code do link da sala" }: { texto: string; rotulo?: string }) {
  const caminho = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(texto);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { d, n: n + 8 };
  }, [texto]);
  return (
    <svg className="qrcode" viewBox={`0 0 ${caminho.n} ${caminho.n}`} role="img" aria-label={rotulo}>
      <rect width={caminho.n} height={caminho.n} fill="#fff" />
      <path d={caminho.d} fill="#06132e" />
    </svg>
  );
}
