// Card do vencedor para o story (1080 × 1920): foto na moldura de arco, categoria e nome.
// Desenhado num canvas neste aparelho; nada sai daqui sem a pessoa compartilhar ou baixar.

const MARINHO = "#0c0c0c";
const MARINHO_2 = "#151515";
const GELO = "#e6e6e6";
const SERIF = '"Space Grotesk Variable", "Space Grotesk", system-ui, sans-serif';
const SANS = '"DM Sans Variable", "DM Sans", system-ui, sans-serif';

export interface DadosCard {
  categoria: string;
  nome: string;
  foto: string | null;
  cor: string;
  celula: string;
  quando: number;
  /** lugar na categoria (1º, 2º, 3º...): vira uma medalha na moldura */
  lugar?: number | null;
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => erro(new Error("imagem"));
    i.src = src;
  });
}

/** Quebra o texto em linhas que cabem na largura (no máximo "max" linhas, a última com reticências). */
function linhas(c: CanvasRenderingContext2D, texto: string, largura: number, max: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (c.measureText(teste).width <= largura || !atual) atual = teste;
    else {
      out.push(atual);
      atual = p;
    }
  }
  if (atual) out.push(atual);
  if (out.length > max) {
    const resto = out.slice(max - 1).join(" ");
    let ultima = resto;
    while (ultima.length > 1 && c.measureText(`${ultima}…`).width > largura) ultima = ultima.slice(0, -1);
    return [...out.slice(0, max - 1), `${ultima.trimEnd()}…`];
  }
  return out;
}

function arco(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, raioBase: number) {
  const r = w / 2;
  c.beginPath();
  c.moveTo(x, y + r);
  c.arc(x + r, y + r, r, Math.PI, 0);
  c.lineTo(x + w, y + h - raioBase);
  c.quadraticCurveTo(x + w, y + h, x + w - raioBase, y + h);
  c.lineTo(x + raioBase, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - raioBase);
  c.closePath();
}

function estrela(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  c.beginPath();
  c.moveTo(cx, cy - r);
  c.quadraticCurveTo(cx + r * 0.12, cy - r * 0.12, cx + r, cy);
  c.quadraticCurveTo(cx + r * 0.12, cy + r * 0.12, cx, cy + r);
  c.quadraticCurveTo(cx - r * 0.12, cy + r * 0.12, cx - r, cy);
  c.quadraticCurveTo(cx - r * 0.12, cy - r * 0.12, cx, cy - r);
  c.fill();
}

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return ((p[0][0] ?? "") + (p.length > 1 ? (p[p.length - 1][0] ?? "") : (p[0][1] ?? ""))).toUpperCase();
}

const fmtData = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export async function gerarCard(d: DadosCard): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  try {
    await Promise.all([
      document.fonts.load(`600 90px ${SERIF}`),
      document.fonts.load(`italic 500 60px ${SERIF}`),
      document.fonts.load(`500 40px ${SANS}`),
    ]);
  } catch {
    /* sem as fontes, usa as do sistema */
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Sem canvas");

  // Fundo marinho com dois holofotes brancos vindo dos cantos de cima.
  const fundo = c.createLinearGradient(0, 0, 0, H);
  fundo.addColorStop(0, MARINHO);
  fundo.addColorStop(1, MARINHO_2);
  c.fillStyle = fundo;
  c.fillRect(0, 0, W, H);
  for (const lado of [-1, 1]) {
    c.save();
    c.translate(W / 2 + lado * 620, -120);
    c.rotate(lado * -0.42);
    const feixe = c.createLinearGradient(0, 0, 0, 1700);
    feixe.addColorStop(0, "rgba(255,255,255,0.22)");
    feixe.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = feixe;
    c.beginPath();
    c.moveTo(-40, 0);
    c.lineTo(40, 0);
    c.lineTo(300, 1700);
    c.lineTo(-300, 1700);
    c.closePath();
    c.fill();
    c.restore();
  }
  const halo = c.createRadialGradient(W / 2, 1010, 60, W / 2, 1010, 640);
  halo.addColorStop(0, "rgba(255,255,255,0.16)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 300, W, 1400);

  // Topo: estrela e "Oscar da <equipe>".
  c.fillStyle = "#fff";
  estrela(c, W / 2, 150, 26);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = `500 44px ${SERIF}`;
  c.fillText(`Oscar da ${d.celula}`, W / 2, 250);

  // Categoria.
  c.font = `600 76px ${SERIF}`;
  const cat = linhas(c, d.categoria, W - 160, 3);
  let y = 390;
  for (const l of cat) {
    c.fillText(l, W / 2, y);
    y += 88;
  }

  // Retrato na moldura de arco.
  const fw = 600;
  const fh = 760;
  const fx = (W - fw) / 2;
  const fy = Math.max(y + 20, 610);
  c.save();
  arco(c, fx, fy, fw, fh, 26);
  c.clip();
  if (d.foto) {
    try {
      const img = await carregarImagem(d.foto);
      const escala = Math.max(fw / img.naturalWidth, fh / img.naturalHeight);
      const iw = img.naturalWidth * escala;
      const ih = img.naturalHeight * escala;
      c.drawImage(img, fx + (fw - iw) / 2, fy + (fh - ih) / 2, iw, ih);
    } catch {
      c.fillStyle = d.cor;
      c.fillRect(fx, fy, fw, fh);
    }
  } else {
    c.fillStyle = d.cor;
    c.fillRect(fx, fy, fw, fh);
    c.fillStyle = MARINHO;
    c.font = `600 230px ${SERIF}`;
    c.textBaseline = "middle";
    c.fillText(iniciais(d.nome), W / 2, fy + fh / 2 + 20);
    c.textBaseline = "alphabetic";
  }
  c.restore();
  c.strokeStyle = "#fff";
  c.lineWidth = 5;
  arco(c, fx, fy, fw, fh, 26);
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = "rgba(255,255,255,0.55)";
  arco(c, fx - 22, fy - 22, fw + 44, fh + 44, 40);
  c.stroke();

  // Medalha do lugar, presa na base da moldura.
  const lugar = d.lugar && d.lugar > 0 ? d.lugar : null;
  if (lugar) {
    const mx = W / 2;
    const my = fy + fh;
    const mr = 86;
    c.beginPath();
    c.arc(mx, my, mr + 12, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fill();
    c.beginPath();
    c.arc(mx, my, mr + 6, 0, Math.PI * 2);
    c.fillStyle = MARINHO;
    c.fill();
    c.beginPath();
    c.arc(mx, my, mr, 0, Math.PI * 2);
    c.fillStyle = "#fff";
    c.fill();
    c.fillStyle = MARINHO;
    c.textAlign = "center";
    c.font = `600 74px ${SERIF}`;
    c.fillText(`${lugar}º`, mx, my + 8);
    c.font = `italic 500 28px ${SERIF}`;
    c.fillText("lugar", mx, my + 46);
  }

  // Nome e data.
  c.fillStyle = "#fff";
  c.font = `600 92px ${SERIF}`;
  let yn = fy + fh + (lugar ? 196 : 140);
  for (const l of linhas(c, d.nome, W - 140, 2)) {
    c.fillText(l, W / 2, yn);
    yn += 100;
  }
  c.fillStyle = GELO;
  c.font = `400 40px ${SANS}`;
  c.fillText(`Votação da equipe, ${fmtData.format(new Date(d.quando))}`, W / 2, Math.min(yn + 10, H - 120));

  return await new Promise<Blob>((ok, erro) =>
    canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Não consegui gerar a imagem"))), "image/png"),
  );
}

/** Compartilha (no celular, abre o menu para o story) ou baixa o card. */
export async function salvarCard(blob: Blob, arquivo: string): Promise<"compartilhado" | "baixado" | "cancelado"> {
  const file = new File([blob], arquivo, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "Oscar da equipe" });
      return "compartilhado";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelado";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = arquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "baixado";
}

/** Nome de arquivo sem acentos nem espaços. */
export function nomeArquivo(...partes: string[]): string {
  const base = partes
    .join("-")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return `${base || "oscar"}.png`;
}
