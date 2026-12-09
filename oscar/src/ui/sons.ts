// Sons da cerimônia, gerados na hora (sem arquivos): rufar de tambores, prato, fanfarra, aplausos,
// tique da contagem, sino do fim do discurso e o "vuuush" das categorias.
// O navegador só toca som depois de um clique: o telão pede esse clique antes de começar.

let ctx: AudioContext | null = null;
let mestre: GainNode | null = null;
const cache = new Map<string, AudioBuffer>();

function contexto(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 4;
      mestre = ctx.createGain();
      mestre.gain.value = 0.9;
      mestre.connect(comp).connect(ctx.destination);
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Libera o som (chame dentro de um clique). */
export async function liberarSom(): Promise<boolean> {
  const a = contexto();
  if (!a) return false;
  try {
    if (a.state !== "running") await a.resume();
  } catch {
    return false;
  }
  // Um silêncio curtinho "acorda" o áudio no Safari.
  const b = a.createBuffer(1, 1, a.sampleRate);
  const s = a.createBufferSource();
  s.buffer = b;
  s.connect(a.destination);
  s.start();
  return a.state === "running";
}

export const somLiberado = (): boolean => !!ctx && ctx.state === "running";

function tocarBuffer(nome: string, gerar: (sr: number) => AudioBuffer, volume = 1, atraso = 0) {
  const a = contexto();
  if (!a || !mestre || a.state !== "running") return;
  let b = cache.get(nome);
  if (!b) {
    b = gerar(a.sampleRate);
    cache.set(nome, b);
  }
  const s = a.createBufferSource();
  s.buffer = b;
  const g = a.createGain();
  g.gain.value = volume;
  s.connect(g).connect(mestre);
  s.start(a.currentTime + atraso);
}

function novoBuffer(sr: number, seg: number, canais = 2): AudioBuffer {
  const a = contexto()!;
  return a.createBuffer(canais, Math.ceil(sr * seg), sr);
}

const aleatorio = () => Math.random() * 2 - 1;

/** Rufar de caixa: batidas rápidas que crescem (seg segundos). */
function gerarRufar(seg: number) {
  return (sr: number) => {
    const b = novoBuffer(sr, seg + 0.3);
    const L = b.getChannelData(0);
    const R = b.getChannelData(1);
    let t = 0;
    let mao = 0;
    while (t < seg) {
      const progresso = t / seg;
      const amp = (0.18 + 0.82 * progresso ** 1.6) * (mao % 2 ? 0.92 : 1) * (0.9 + Math.random() * 0.2);
      const i0 = Math.floor(t * sr);
      const dur = Math.floor(0.09 * sr);
      let hp = 0;
      let ant = 0;
      for (let i = 0; i < dur && i0 + i < L.length; i++) {
        const x = aleatorio();
        hp = 0.85 * (hp + x - ant); // tira os graves do chiado (som de esteira)
        ant = x;
        const env = Math.exp(-i / (0.022 * sr));
        const corpo = Math.sin((2 * Math.PI * 185 * i) / sr) * Math.exp(-i / (0.012 * sr)) * 0.5;
        const v = (hp * 0.75 + corpo) * env * amp * 0.5;
        L[i0 + i] += v * (mao % 2 ? 0.85 : 1);
        R[i0 + i] += v * (mao % 2 ? 1 : 0.85);
      }
      mao++;
      t += 1 / (24 + 6 * progresso) + (Math.random() - 0.5) * 0.004;
    }
    return b;
  };
}

/** Prato de ataque com um "bumbo" grave. */
function gerarPrato(sr: number) {
  const seg = 2.6;
  const b = novoBuffer(sr, seg);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let hp = 0;
    let ant = 0;
    for (let i = 0; i < d.length; i++) {
      const x = aleatorio();
      hp = 0.6 * (hp + x - ant);
      ant = x;
      const t = i / sr;
      const env = Math.exp(-t / 0.7) * (t < 0.004 ? t / 0.004 : 1);
      const bumbo = Math.sin(2 * Math.PI * (70 - 30 * Math.min(1, t / 0.3)) * t) * Math.exp(-t / 0.18);
      d[i] = hp * env * 0.45 + bumbo * 0.55;
    }
  }
  return b;
}

/** Aplausos: várias pessoas batendo palmas, cada uma no seu ritmo, crescendo e sumindo. */
function gerarAplausos(seg: number) {
  return (sr: number) => {
    const b = novoBuffer(sr, seg);
    const L = b.getChannelData(0);
    const R = b.getChannelData(1);
    const pessoas = 22;
    for (let p = 0; p < pessoas; p++) {
      const pan = Math.random();
      const ritmo = 3.6 + Math.random() * 2;
      const brilho = 0.35 + Math.random() * 0.5;
      let t = Math.random() * 0.35;
      while (t < seg) {
        const subida = Math.min(1, t / 0.4);
        const descida = Math.min(1, (seg - t) / 1.6);
        const amp = subida * descida * (0.5 + Math.random() * 0.5) * 0.22;
        const i0 = Math.floor(t * sr);
        const dur = Math.floor(0.03 * sr);
        let hp = 0;
        let ant = 0;
        for (let i = 0; i < dur && i0 + i < L.length; i++) {
          const x = aleatorio();
          hp = brilho * (hp + x - ant);
          ant = x;
          const env = Math.exp(-i / (0.006 * sr));
          const v = hp * env * amp;
          L[i0 + i] += v * (1 - pan * 0.7);
          R[i0 + i] += v * (0.3 + pan * 0.7);
        }
        t += 1 / ritmo + (Math.random() - 0.5) * 0.05;
      }
    }
    return b;
  };
}

/** Chiado que sobe (entrada de categoria). */
function gerarVuuush(sr: number) {
  const seg = 0.9;
  const b = novoBuffer(sr, seg);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const corte = 0.02 + 0.5 * (t / seg) ** 2;
      lp += corte * (aleatorio() - lp);
      const env = Math.sin(Math.PI * Math.min(1, t / seg)) ** 1.5;
      d[i] = lp * env * 0.9;
    }
  }
  return b;
}

function nota(freq: number, inicio: number, dur: number, tipo: OscillatorType, vol: number, filtro?: number) {
  const a = contexto();
  if (!a || !mestre || a.state !== "running") return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  const t0 = a.currentTime + inicio;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
  g.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (filtro) {
    const f = a.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(filtro * 0.4, t0);
    f.frequency.exponentialRampToValueAtTime(filtro, t0 + 0.06);
    f.frequency.exponentialRampToValueAtTime(filtro * 0.6, t0 + dur);
    o.connect(f).connect(g);
  } else o.connect(g);
  g.connect(mestre);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Metais: três serras levemente desafinadas por nota. */
function metal(freq: number, inicio: number, dur: number, vol = 0.05) {
  for (const d of [-6, 0, 7]) nota(freq * 2 ** (d / 1200), inicio, dur, "sawtooth", vol, 2600);
}

function tympano(inicio: number, vol = 0.5) {
  const a = contexto();
  if (!a || !mestre || a.state !== "running") return;
  const o = a.createOscillator();
  const g = a.createGain();
  const t0 = a.currentTime + inicio;
  o.frequency.setValueAtTime(110, t0);
  o.frequency.exponentialRampToValueAtTime(70, t0 + 0.5);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
  o.connect(g).connect(mestre);
  o.start(t0);
  o.stop(t0 + 1);
}

// --------------------------------------------------------------------------- sons públicos

export function rufar(seg = 3): void {
  tocarBuffer(`rufar${seg}`, gerarRufar(seg), 0.9);
}

export function prato(): void {
  tocarBuffer("prato", gerarPrato, 0.9);
}

/** Fanfarra da vitória (composição própria): arpejo subindo e acorde final. */
export function fanfarra(): void {
  const G4 = 392;
  const C5 = 523.25;
  const E5 = 659.25;
  const G5 = 783.99;
  const C6 = 1046.5;
  metal(G4, 0, 0.18);
  metal(C5, 0.17, 0.18);
  metal(E5, 0.34, 0.18);
  metal(G5, 0.51, 0.55);
  tympano(0.51);
  metal(E5, 1.08, 0.16);
  metal(G5, 1.24, 0.16);
  for (const f of [C5, E5, G5, C6]) metal(f, 1.42, 1.9, 0.04);
  tympano(1.42, 0.6);
  tympano(1.7, 0.35);
}

export function aplausos(seg = 6, volume = 1): void {
  tocarBuffer(`aplausos${seg}`, gerarAplausos(seg), volume);
}

/** Obturador de câmera: dois estalos curtinhos (o espelho sobe e desce). */
function gerarClique(sr: number) {
  const b = novoBuffer(sr, 0.12);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let hp = 0;
    let ant = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const x = aleatorio();
      hp = 0.7 * (hp + x - ant);
      ant = x;
      const a = Math.exp(-t / 0.0025) * 0.9;
      const b2 = t > 0.055 ? Math.exp(-(t - 0.055) / 0.004) * 0.55 : 0;
      d[i] = hp * (a + b2);
    }
  }
  return b;
}

/** Paparazzi: vários cliques de câmera espalhados numa janela de tempo. */
export function cliques(quantidade = 8, janela = 1.2, volume = 0.45): void {
  for (let i = 0; i < quantidade; i++)
    tocarBuffer("clique", gerarClique, volume * (0.55 + Math.random() * 0.45), Math.random() * janela);
}

export function vuuush(): void {
  tocarBuffer("vuuush", gerarVuuush, 0.5);
}

/** Tique dos últimos segundos. */
export function tique(final = false): void {
  nota(final ? 1320 : 990, 0, 0.07, "sine", 0.18);
}

/** Brilho curto (cada indicado que aparece). */
export function brilho(): void {
  nota(1568, 0, 0.35, "triangle", 0.06);
  nota(2349, 0.05, 0.4, "sine", 0.03);
}

/** Sino do fim do discurso (duas batidas). */
export function sino(): void {
  for (const [i, t] of [0, 0.55].entries()) {
    nota(880, t, 1.6, "sine", 0.22 - i * 0.05);
    nota(1760 * 1.003, t, 1.1, "sine", 0.08);
    nota(2640 * 0.998, t, 0.7, "sine", 0.04);
  }
}
