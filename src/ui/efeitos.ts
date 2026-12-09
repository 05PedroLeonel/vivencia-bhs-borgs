// Microinterações: sons curtos (gerados na hora, sem arquivos), vibração e confete.
import * as A from "../lib/armazenamento";

export interface Prefs {
  som: boolean;
  tutorial: boolean;
}

export function prefs(): Prefs {
  return { som: true, tutorial: false, ...(A.ler<Partial<Prefs>>("prefs") ?? {}) };
}

export function salvarPrefs(p: Partial<Prefs>): void {
  A.gravar("prefs", { ...prefs(), ...p });
}

export const movimentoReduzido = (): boolean =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function nota(freq: number, inicio: number, dur: number, tipo: OscillatorType = "sine", vol = 0.12) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  const t0 = a.currentTime + inicio;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export type Som = "toque" | "passo" | "ok" | "xp" | "conquista" | "nivel" | "erro";

export function tocar(s: Som): void {
  if (!prefs().som) return;
  switch (s) {
    case "toque":
      nota(660, 0, 0.06, "triangle", 0.04);
      break;
    case "passo":
      nota(500 + Math.random() * 80, 0, 0.05, "triangle", 0.03);
      break;
    case "ok":
      nota(660, 0, 0.12, "sine", 0.1);
      nota(990, 0.09, 0.18, "sine", 0.1);
      break;
    case "xp":
      nota(880, 0, 0.08, "triangle", 0.06);
      nota(1320, 0.06, 0.14, "triangle", 0.05);
      break;
    case "conquista":
      [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.09, 0.28, "triangle", 0.08));
      break;
    case "nivel":
      [392, 523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.085, 0.4, "triangle", 0.08));
      break;
    case "erro":
      nota(240, 0, 0.16, "sawtooth", 0.04);
      nota(190, 0.12, 0.2, "sawtooth", 0.04);
      break;
  }
}

export function vibrar(padrao: number | number[]): void {
  try {
    navigator.vibrate?.(padrao);
  } catch {
    /* sem vibração */
  }
}

export function confete(opcoes: { cores?: string[]; quantidade?: number; origemY?: number } = {}): void {
  if (movimentoReduzido() || typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.className = "confete";
  canvas.setAttribute("aria-hidden", "true");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  document.body.appendChild(canvas);
  const c = canvas.getContext("2d");
  if (!c) {
    canvas.remove();
    return;
  }
  c.scale(dpr, dpr);
  const cores = opcoes.cores ?? ["#00E067", "#7DFFB6", "#FFFFFF", "#B3B3B3", "#00B552"];
  const n = opcoes.quantidade ?? 150;
  const ps = Array.from({ length: n }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.35,
    y: H * (opcoes.origemY ?? 0.45),
    vx: (Math.random() - 0.5) * 15,
    vy: -Math.random() * 15 - 6,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 9,
    cor: cores[Math.floor(Math.random() * cores.length)],
    redondo: Math.random() < 0.3,
  }));
  const duracao = 2800;
  const inicio = performance.now();
  const passo = (agora: number) => {
    const t = agora - inicio;
    c.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.36;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      c.globalAlpha = Math.max(0, 1 - t / duracao);
      c.fillStyle = p.cor;
      if (p.redondo) {
        c.beginPath();
        c.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        c.fill();
      } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.restore();
    }
    if (t < duracao) requestAnimationFrame(passo);
    else canvas.remove();
  };
  requestAnimationFrame(passo);
}
