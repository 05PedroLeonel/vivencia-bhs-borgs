// Fotos são reduzidas no próprio celular antes de sair (as mensagens da sala têm limite de tamanho).

/**
 * Foto de perfil: 256 px e até ~20 mil caracteres. Cada celular recebe a foto de todo mundo, então com
 * 200 pessoas isso faz diferença (dá ~10 MB por celular em vez de ~20 MB); no telão quase não se nota.
 */
export const OPCOES_FOTO = { lado: 256, quadrado: true, maxChars: 20_000 } as const;

/** Reduz uma foto até caber no limite (data URL JPEG). */
export async function comprimirImagem(
  arquivo: File,
  { lado, quadrado = false, maxChars }: { lado: number; quadrado?: boolean; maxChars: number },
): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("Não consegui abrir essa imagem"));
      i.src = url;
    });
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (!sw || !sh) throw new Error("Imagem vazia");
    if (quadrado) {
      const m = Math.min(sw, sh);
      sx = (sw - m) / 2;
      sy = (sh - m) / 2;
      sw = sh = m;
    }
    let escala = Math.min(1, lado / Math.max(sw, sh));
    let qualidade = 0.82;
    for (let tentativa = 0; tentativa < 12; tentativa++) {
      const w = Math.max(16, Math.round(sw * escala));
      const h = Math.max(16, Math.round(sh * escala));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Sem canvas");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      const dados = c.toDataURL("image/jpeg", qualidade);
      if (dados.length <= maxChars) return dados;
      if (qualidade > 0.5) qualidade -= 0.1;
      else escala *= 0.8;
    }
    throw new Error("A imagem ficou grande demais");
  } finally {
    URL.revokeObjectURL(url);
  }
}
